import { AppButton } from '@/components/ui/app-button';
import { AuthRequired } from '@/components/auth-required';
import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { Palette } from '@/constants/theme';
import { database } from '@/config/firebaseConfig';
import { useAuth } from '@/contexts/auth-context';
import { useBookmarks } from '@/contexts/bookmark-context';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Image } from 'expo-image';
import { Stack, useRouter } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type ProfileMural = {
    id: string;
    name: string;
    address: string;
    imageUrl: string;
    createdAt: string | number;
    createdBy: string;
};

type ProfileData = {
    uid: string;
    murals: ProfileMural[];
    error: string;
};

const asText = (value: unknown) => typeof value === 'string' ? value : '';

function getTimestamp(value: string | number) {
    if (typeof value === 'number') {
        return Number.isFinite(value) ? value : 0;
    }
    return Date.parse(value) || 0;
}

function getInitials(name: string) {
    return name
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(part => part.charAt(0).toUpperCase())
        .join('');
}

export default function ProfileScreen() {
    const router = useRouter();
    const { user, initializing: authInitializing, signOut } = useAuth();
    const {
        muralIds,
        savedAtById,
        loading: bookmarksLoading,
        error: bookmarkError,
        savedAtError,
    } = useBookmarks();
    const [profileData, setProfileData] = useState<ProfileData | null>(null);
    const [signingOut, setSigningOut] = useState(false);
    const uid = user?.uid;

    useEffect(() => {
        if (authInitializing || !uid) {
            return;
        }

        const unsubscribe = onValue(
            ref(database, 'murals/'),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const nextMurals = data
                    ? Object.entries(data).flatMap(([id, value]): ProfileMural[] => {
                        if (!value || typeof value !== 'object') {
                            return [];
                        }
                        const mural = value as Record<string, unknown>;
                        const createdAt = typeof mural.createdAt === 'number'
                            ? mural.createdAt
                            : asText(mural.createdAt);
                        return [{
                            id,
                            name: asText(mural.name),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                            createdAt,
                            createdBy: asText(mural.createdBy),
                        }];
                    })
                    : [];
                setProfileData({ uid, murals: nextMurals, error: '' });
            },
            error => {
                console.error('Gagal memuat data mural untuk Profil:', error);
                setProfileData({
                    uid,
                    murals: [],
                    error: 'Data statistik belum dapat dimuat. Periksa koneksi atau akses Firebase.',
                });
            }
        );
        return unsubscribe;
    }, [authInitializing, uid]);

    const currentProfileData = profileData?.uid === uid ? profileData : null;
    const murals = currentProfileData?.murals || [];
    const loading = Boolean(uid) && !currentProfileData;
    const loadError = currentProfileData?.error || '';
    const uploadedCount = useMemo(
        () => user ? murals.filter(mural => mural.createdBy === user.uid).length : 0,
        [murals, user]
    );
    const savedMurals = useMemo(
        () => murals
            .filter(mural => muralIds.has(mural.id))
            .sort((first, second) =>
                (savedAtById[second.id] ?? getTimestamp(second.createdAt))
                - (savedAtById[first.id] ?? getTimestamp(first.createdAt))
            ),
        [muralIds, murals, savedAtById]
    );
    const initials = getInitials(user?.displayName || '') || user?.email?.charAt(0).toUpperCase() || '?';

    const confirmSignOut = () => {
        Alert.alert(
            'Keluar dari akun?',
            'Anda dapat masuk kembali kapan saja untuk mengelola mural dan bookmark.',
            [
                { text: 'Batal', style: 'cancel' },
                {
                    text: 'Keluar',
                    style: 'destructive',
                    onPress: () => void handleSignOut(),
                },
            ]
        );
    };

    const handleSignOut = async () => {
        setSigningOut(true);
        try {
            await signOut();
            router.replace('/(tabs)');
        } catch (error) {
            console.error('Gagal keluar dari akun:', error);
            Alert.alert('Gagal keluar', 'Akun belum berhasil dikeluarkan. Coba lagi.');
        } finally {
            setSigningOut(false);
        }
    };

    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <Stack.Screen options={{ title: 'Profil' }} />
            <View style={styles.header}>
                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Kembali"
                    onPress={() => router.back()}
                    style={styles.backButton}
                >
                    <FontAwesome6 name="arrow-left" size={16} iconStyle="solid" color={Palette.charcoal} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Profil</Text>
                <View style={styles.headerSpacer} />
            </View>

            {authInitializing ? (
                <View style={styles.state}>
                    <ActivityIndicator color={Palette.charcoal} />
                </View>
            ) : !user ? (
                <AuthRequired
                    returnTo="/profile"
                    title="Profil Anda"
                    description="Masuk atau buat akun untuk melihat mural yang Anda unggah dan bookmark."
                />
            ) : (
                <ScrollView
                    contentContainerStyle={styles.content}
                    showsVerticalScrollIndicator={false}
                >
                    <View style={styles.account}>
                        {user.photoURL ? (
                            <Image
                                source={{ uri: user.photoURL }}
                                contentFit="cover"
                                style={styles.avatar}
                            />
                        ) : (
                            <View style={styles.avatarFallback}>
                                <Text style={styles.avatarText}>{initials}</Text>
                            </View>
                        )}
                        <Text style={styles.name}>{user.displayName || 'Pengguna Loka Rupa'}</Text>
                        <Text style={styles.email}>{user.email || 'Email tidak tersedia'}</Text>
                    </View>

                    <View style={styles.stats}>
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>
                                {loading || loadError ? '—' : uploadedCount}
                            </Text>
                            <Text style={styles.statLabel}>Mural diunggah</Text>
                        </View>
                        <View style={styles.statDivider} />
                        <View style={styles.stat}>
                            <Text style={styles.statValue}>
                                {bookmarksLoading || bookmarkError || loading || loadError
                                    ? '—'
                                    : savedMurals.length}
                            </Text>
                            <Text style={styles.statLabel}>Bookmark</Text>
                        </View>
                    </View>

                    {loadError ? (
                        <View style={styles.inlineError}>
                            <Text style={styles.errorText}>{loadError}</Text>
                        </View>
                    ) : null}

                    <View style={styles.sectionHeading}>
                        <View>
                            <Text style={styles.sectionTitle}>Bookmark terbaru</Text>
                            <Text style={styles.sectionSubtitle}>Mural yang Anda simpan</Text>
                        </View>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => router.push('/bookmarks')}
                            style={styles.viewAll}
                        >
                            <Text style={styles.viewAllText}>Lihat semua</Text>
                            <FontAwesome6 name="arrow-right" size={12} iconStyle="solid" color={Palette.charcoal} />
                        </TouchableOpacity>
                    </View>

                    {bookmarksLoading || loading ? (
                        <View style={styles.bookmarkState}>
                            <ActivityIndicator color={Palette.charcoal} />
                        </View>
                    ) : bookmarkError || loadError ? (
                        <View style={styles.bookmarkState}>
                            <Text style={styles.errorText}>{bookmarkError || loadError}</Text>
                        </View>
                    ) : savedMurals.length === 0 ? (
                        <View style={styles.emptyState}>
                            <FontAwesome6 name="bookmark" size={22} iconStyle="regular" color={Palette.pink} />
                            <Text style={styles.emptyTitle}>Koleksi Anda dimulai di sini</Text>
                            <Text style={styles.emptyText}>
                                Tandai mural yang ingin Anda kunjungi atau lihat kembali.
                            </Text>
                            <TouchableOpacity
                                accessibilityRole="button"
                                onPress={() => router.push('/lokasi')}
                                style={styles.browseButton}
                            >
                                <Text style={styles.browseText}>Jelajahi mural</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View style={styles.bookmarkList}>
                            {savedMurals.slice(0, 3).map(mural => (
                                <TouchableOpacity
                                    key={mural.id}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Buka mural ${mural.name || 'tanpa nama'}`}
                                    onPress={() => router.push({
                                        pathname: '/muraldetail',
                                        params: { id: mural.id },
                                    })}
                                    style={styles.bookmarkItem}
                                >
                                    <MuralCoverThumbnail
                                        muralId={mural.id}
                                        imageUrl={mural.imageUrl}
                                        style={styles.thumbnail}
                                    />
                                    <View style={styles.bookmarkInfo}>
                                        <Text numberOfLines={1} style={styles.bookmarkName}>
                                            {mural.name || 'Tanpa nama'}
                                        </Text>
                                        {mural.address ? (
                                            <Text numberOfLines={1} style={styles.address}>
                                                {mural.address}
                                            </Text>
                                        ) : null}
                                    </View>
                                    <FontAwesome6 name="chevron-right" size={12} iconStyle="solid" color={Palette.textMuted} />
                                </TouchableOpacity>
                            ))}
                        </View>
                    )}
                    {savedAtError ? <Text style={styles.note}>{savedAtError}</Text> : null}

                    <AppButton
                        title="Buka semua bookmark"
                        variant="secondary"
                        icon="bookmark"
                        onPress={() => router.push('/bookmarks')}
                        style={styles.allBookmarksButton}
                    />
                    <AppButton
                        title="Keluar dari akun"
                        variant="quiet"
                        icon="right-from-bracket"
                        onPress={confirmSignOut}
                        loading={signingOut}
                        style={styles.signOutButton}
                    />
                </ScrollView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: Palette.offWhite,
    },
    header: {
        minHeight: 52,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 18,
    },
    backButton: {
        width: 38,
        height: 38,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 19,
    },
    headerTitle: {
        color: Palette.charcoal,
        fontSize: 17,
        fontWeight: '700',
    },
    headerSpacer: {
        width: 38,
    },
    content: {
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 32,
    },
    account: {
        alignItems: 'center',
        paddingVertical: 16,
    },
    avatar: {
        width: 82,
        height: 82,
        borderRadius: 41,
        backgroundColor: Palette.offWhite,
    },
    avatarFallback: {
        width: 82,
        height: 82,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 41,
        backgroundColor: Palette.charcoal,
    },
    avatarText: {
        color: Palette.offWhite,
        fontSize: 26,
        fontWeight: '800',
    },
    name: {
        marginTop: 14,
        color: Palette.charcoal,
        fontSize: 21,
        fontWeight: '700',
    },
    email: {
        marginTop: 4,
        color: Palette.textMuted,
        fontSize: 14,
    },
    stats: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 14,
        paddingVertical: 18,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: Palette.border,
    },
    stat: {
        flex: 1,
        alignItems: 'center',
    },
    statValue: {
        color: Palette.charcoal,
        fontSize: 22,
        fontWeight: '800',
    },
    statLabel: {
        marginTop: 3,
        color: Palette.textMuted,
        fontSize: 12,
    },
    statDivider: {
        width: 1,
        height: 34,
        backgroundColor: Palette.border,
    },
    inlineError: {
        marginTop: 12,
        padding: 12,
        borderRadius: 10,
        backgroundColor: Palette.pinkSoft,
    },
    errorText: {
        color: Palette.danger,
        fontSize: 13,
        lineHeight: 19,
        textAlign: 'center',
    },
    sectionHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 28,
        marginBottom: 12,
    },
    sectionTitle: {
        color: Palette.charcoal,
        fontSize: 18,
        fontWeight: '700',
    },
    sectionSubtitle: {
        marginTop: 3,
        color: Palette.textMuted,
        fontSize: 13,
    },
    viewAll: {
        minHeight: 40,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 7,
    },
    viewAllText: {
        color: Palette.charcoal,
        fontSize: 13,
        fontWeight: '700',
    },
    bookmarkState: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: 100,
        padding: 16,
    },
    emptyState: {
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 18,
    },
    emptyTitle: {
        marginTop: 12,
        color: Palette.charcoal,
        fontSize: 16,
        fontWeight: '700',
        textAlign: 'center',
    },
    emptyText: {
        marginTop: 6,
        color: Palette.textMuted,
        fontSize: 13,
        lineHeight: 19,
        textAlign: 'center',
    },
    browseButton: {
        marginTop: 14,
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 10,
        backgroundColor: Palette.pinkSoft,
    },
    browseText: {
        color: Palette.charcoal,
        fontSize: 13,
        fontWeight: '700',
    },
    bookmarkList: {
        gap: 10,
    },
    bookmarkItem: {
        minHeight: 84,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    thumbnail: {
        width: 68,
        height: 68,
        borderRadius: 3,
    },
    bookmarkInfo: {
        flex: 1,
        minWidth: 0,
        marginHorizontal: 12,
    },
    bookmarkName: {
        color: Palette.charcoal,
        fontSize: 14,
        fontWeight: '700',
    },
    address: {
        marginTop: 4,
        color: Palette.textMuted,
        fontSize: 12,
    },
    note: {
        marginTop: 8,
        color: Palette.textMuted,
        fontSize: 12,
        lineHeight: 18,
    },
    allBookmarksButton: {
        marginTop: 20,
    },
    signOutButton: {
        marginTop: 10,
    },
    state: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
