import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '@/components/ui/app-button';
import { Palette } from '@/constants/theme';

export function AuthRequired({
    returnTo,
    title = 'Masuk untuk melanjutkan',
    description = 'Gunakan akun Loka Rupa untuk mengelola data mural dan bookmark.',
}: {
    returnTo: string;
    title?: string;
    description?: string;
}) {
    const router = useRouter();

    return (
        <View style={styles.container}>
            <FontAwesome6 name="user-lock" size={30} iconStyle="solid" color={Palette.pink} />
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.description}>{description}</Text>
            <AppButton
                title="Masuk atau daftar"
                onPress={() => router.push({ pathname: '/login', params: { next: returnTo } })}
                style={styles.button}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
    },
    title: {
        marginTop: 16,
        color: Palette.charcoal,
        fontSize: 20,
        fontWeight: '700',
        textAlign: 'center',
    },
    description: {
        marginTop: 8,
        color: Palette.textMuted,
        fontSize: 15,
        lineHeight: 22,
        textAlign: 'center',
    },
    button: {
        marginTop: 20,
        minWidth: 180,
    },
});
