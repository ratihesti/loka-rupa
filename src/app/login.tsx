import { useAuth } from '@/contexts/auth-context';
import { AppButton } from '@/components/ui/app-button';
import { Fonts, Palette } from '@/constants/theme';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Href, Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type AuthMode = 'login' | 'register';

function getAuthErrorMessage(error: unknown) {
    const code = typeof error === 'object' && error !== null && 'code' in error
        ? error.code
        : '';
    switch (code) {
        case 'auth/email-already-in-use':
            return 'Email ini sudah terdaftar. Silakan masuk.';
        case 'auth/invalid-email':
            return 'Format email belum benar.';
        case 'auth/weak-password':
            return 'Kata sandi terlalu mudah. Gunakan minimal 6 karakter.';
        case 'auth/invalid-credential':
        case 'auth/user-not-found':
        case 'auth/wrong-password':
            return 'Email atau kata sandi tidak sesuai.';
        case 'auth/too-many-requests':
            return 'Terlalu banyak percobaan. Coba lagi beberapa saat.';
        case 'auth/network-request-failed':
            return 'Koneksi internet bermasalah. Periksa jaringan lalu coba lagi.';
        default:
            return 'Autentikasi gagal. Silakan coba kembali.';
    }
}

function getReturnRoute(next: string | string[] | undefined): Href {
    const candidate = Array.isArray(next) ? next[0] : next;
    if (
        candidate === '/bookmarks' ||
        candidate === '/profile' ||
        candidate === '/(tabs)/forminputlocation' ||
        candidate === '/(tabs)/lokasi' ||
        candidate === '/(tabs)/gmap' ||
        (candidate && /^\/(formeditlocation|muraldetail)\?id=[A-Za-z0-9_-]+$/.test(candidate))
    ) {
        return candidate as Href;
    }
    return '/(tabs)';
}

export default function LoginScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ next?: string | string[] }>();
    const { signIn, signUp, initializing, error: authError } = useAuth();
    const [mode, setMode] = useState<AuthMode>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [formError, setFormError] = useState('');

    const submit = async () => {
        const normalizedEmail = email.trim().toLowerCase();
        if (mode === 'register' && !name.trim()) {
            setFormError('Nama pengguna wajib diisi.');
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
            setFormError('Masukkan alamat email yang valid.');
            return;
        }
        if (!password || (mode === 'register' && password.length < 6)) {
            setFormError(
                mode === 'register'
                    ? 'Kata sandi harus memiliki minimal 6 karakter.'
                    : 'Kata sandi wajib diisi.'
            );
            return;
        }

        setFormError('');
        setSubmitting(true);
        try {
            if (mode === 'register') {
                await signUp(name.trim(), normalizedEmail, password);
            } else {
                await signIn(normalizedEmail, password);
            }
            router.replace(getReturnRoute(params.next));
        } catch (error) {
            console.error('Autentikasi gagal:', error);
            setFormError(getAuthErrorMessage(error));
        } finally {
            setSubmitting(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <Stack.Screen options={{ title: mode === 'login' ? 'Masuk' : 'Daftar' }} />
            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView
                    contentContainerStyle={styles.content}
                    keyboardShouldPersistTaps="handled"
                >
                    <View style={styles.brandMark}>
                        <FontAwesome6 name="palette" size={24} iconStyle="solid" color={Palette.charcoal} />
                    </View>
                    <Text style={styles.brand}>LOKA RUPA</Text>
                    <Text style={styles.title}>
                        {mode === 'login' ? 'Selamat datang kembali' : 'Buat akun Loka Rupa'}
                    </Text>
                    <Text style={styles.subtitle}>
                        {mode === 'login'
                            ? 'Masuk untuk mengelola mural dan koleksi bookmark Anda.'
                            : 'Daftar untuk mulai berkontribusi dan menyimpan mural.'}
                    </Text>

                    {mode === 'register' ? (
                        <TextInput
                            accessibilityLabel="Nama pengguna"
                            autoCapitalize="words"
                            onChangeText={setName}
                            placeholder="Nama pengguna"
                            style={styles.input}
                            value={name}
                        />
                    ) : null}
                    <TextInput
                        accessibilityLabel="Email"
                        autoCapitalize="none"
                        keyboardType="email-address"
                        onChangeText={setEmail}
                        placeholder="Email"
                        style={styles.input}
                        textContentType="emailAddress"
                        value={email}
                    />
                    <TextInput
                        accessibilityLabel="Kata sandi"
                        autoCapitalize="none"
                        onChangeText={setPassword}
                        onSubmitEditing={() => void submit()}
                        placeholder="Kata sandi"
                        returnKeyType="done"
                        secureTextEntry
                        style={styles.input}
                        textContentType={mode === 'register' ? 'newPassword' : 'password'}
                        value={password}
                    />

                    {authError || formError ? (
                        <Text accessibilityRole="alert" style={styles.error}>
                            {formError || authError}
                        </Text>
                    ) : null}

                    <AppButton
                        title={mode === 'login' ? 'Masuk' : 'Buat akun'}
                        onPress={() => void submit()}
                        disabled={initializing}
                        loading={submitting || initializing}
                        style={styles.submitButton}
                    />

                    <TouchableOpacity
                        accessibilityRole="button"
                        disabled={submitting}
                        onPress={() => {
                            setMode(current => current === 'login' ? 'register' : 'login');
                            setFormError('');
                        }}
                        style={styles.modeButton}
                    >
                        <Text style={styles.modeText}>
                            {mode === 'login'
                                ? 'Belum punya akun? Daftar'
                                : 'Sudah punya akun? Masuk'}
                        </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => router.replace('/(tabs)')}
                        style={styles.guestButton}
                    >
                        <Text style={styles.guestText}>Lanjut menjelajah tanpa akun</Text>
                    </TouchableOpacity>
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: Palette.offWhite,
    },
    flex: {
        flex: 1,
    },
    content: {
        flexGrow: 1,
        justifyContent: 'center',
        paddingHorizontal: 24,
        paddingVertical: 28,
    },
    brandMark: {
        width: 52,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 16,
        backgroundColor: Palette.softYellow,
    },
    brand: {
        marginTop: 12,
        color: Palette.charcoal,
        fontSize: 12,
        fontWeight: '800',
        letterSpacing: 1.4,
    },
    title: {
        marginTop: 20,
        color: Palette.charcoal,
        fontFamily: Fonts?.serif,
        fontSize: 28,
        fontWeight: '700',
    },
    subtitle: {
        marginTop: 8,
        marginBottom: 22,
        color: Palette.textMuted,
        fontSize: 15,
        lineHeight: 22,
    },
    input: {
        minHeight: 50,
        marginBottom: 12,
        paddingHorizontal: 14,
        borderWidth: 1,
        borderColor: Palette.border,
        borderRadius: 12,
        backgroundColor: Palette.surface,
        color: Palette.charcoal,
        fontSize: 15,
    },
    error: {
        marginBottom: 12,
        color: Palette.danger,
        fontSize: 14,
        lineHeight: 20,
    },
    submitButton: {
        minHeight: 50,
        marginTop: 4,
    },
    modeButton: {
        alignItems: 'center',
        paddingVertical: 16,
    },
    modeText: {
        color: Palette.charcoal,
        fontSize: 14,
        fontWeight: '600',
    },
    guestButton: {
        alignItems: 'center',
        paddingVertical: 8,
    },
    guestText: {
        color: Palette.textMuted,
        fontSize: 14,
    },
});
