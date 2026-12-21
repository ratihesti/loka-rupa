import { AuthRequired } from '@/components/auth-required';
import { MuralBookmarkButton } from '@/components/mural-bookmark-button';
import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { useAuth } from '@/contexts/auth-context';
import { useBookmarks } from '@/contexts/bookmark-context';
import { Fonts, Palette } from '@/constants/theme';
import { database } from '@/config/firebaseConfig';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Stack, useRouter } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type SavedMural = {
    id: string;
    name: string;
    artist: string;
    condition: string;
    address: string;
    imageUrl: string;
    createdAt: string | number;
};

const asText = (value: unknown) => typeof value === 'string' ? value : '';

export default function BookmarksScreen() {
    const router = useRouter();
    const { user, initializing: authInitializing } = useAuth();
    const {
        muralIds,
        savedAtById,
        loading: bookmarksLoading,
        error: bookmarkError,
        savedAtError,
    } = useBookmarks();
    const [murals, setMurals] = useState<SavedMural[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');

    useEffect(() => {
        if (authInitializing) {
            return;
        }
        if (!user) {
            setMurals([]);
            setLoading(false);
            return;
        }

        setLoading(true);
        setLoadError('');
        const unsubscribe = onValue(
            ref(database, 'murals/'),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const nextMurals = data
                    ? Object.entries(data).flatMap(([id, value]): SavedMural[] => {
                        if (!value || typeof value !== 'object') {
                            return [];
                        }
                        const mural = value as Record<string, unknown>;
                        return [{
                            id,
                            name: asText(mural.name),
                            artist: asText(mural.artist),
                            condition: asText(mural.condition),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                            createdAt: typeof mural.createdAt === 'number'
                                ? mural.createdAt
                                : asText(mural.createdAt),
                        }];
                    })
                    : [];
                setMurals(nextMurals);
                setLoading(false);
                setLoadError('');
            },
            error => {
                console.error('Gagal memuat daftar mural bookmark:', error);
                setLoadError('Daftar mural bookmark gagal dimuat. Periksa koneksi atau akses Firebase.');
                setLoading(false);
            }
        );
        return unsubscribe;
    }, [authInitializing, user?.uid]);

    const savedMurals = useMemo(() => {
        const getTimestamp = (value: string | number) =>
            typeof value === 'number' ? value : Date.parse(value) || 0;
        return murals
            .filter(mural => muralIds.has(mural.id))
            .sort((first, second) =>
                (savedAtById[second.id] ?? getTimestamp(second.createdAt))
                - (savedAtById[first.id] ?? getTimestamp(first.createdAt))
            );
    }, [muralIds, murals, savedAtById]);

    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <Stack.Screen options={{ title: 'Bookmark' }} />
            {authInitializing ? (
                <View style={styles.state}>
                    <ActivityIndicator color={Palette.charcoal} />
                </View>
            ) : !user ? (
                <AuthRequired
                    returnTo="/bookmarks"
                    title="Simpan mural favorit"
                    description="Masuk ke akun untuk melihat dan mengelola bookmark Anda."
                />
            ) : (
                <>
                    <View style={styles.header}>
                        <Text style={styles.title}>Bookmark</Text>
                        <Text style={styles.subtitle}>Mural yang Anda simpan</Text>
                    </View>
                    {bookmarksLoading || loading ? (
                        <View style={styles.state}>
                            <ActivityIndicator color={Palette.charcoal} />
                            <Text style={styles.stateText}>Memuat bookmark...</Text>
                        </View>
                    ) : bookmarkError || loadError ? (
                        <View style={styles.state}>
                            <Text style={styles.error}>{bookmarkError || loadError}</Text>
                        </View>
                    ) : savedMurals.length === 0 ? (
                        <View style={styles.state}>
                            <FontAwesome6 name="bookmark" size={28} iconStyle="regular" color={Palette.pink} />
                            <Text style={styles.emptyTitle}>
                                {muralIds.size > 0 ? 'Mural tidak tersedia' : 'Belum ada mural tersimpan'}
                            </Text>
                            <Text style={styles.stateText}>
                                {muralIds.size > 0
                                    ? 'Mural yang pernah disimpan mungkin sudah dihapus.'
                                    : 'Simpan mural dari daftar atau halaman detail untuk menemukannya lagi.'}
                            </Text>
                        </View>
                    ) : (
                        <FlatList
                            contentContainerStyle={styles.list}
                            data={savedMurals}
                            keyExtractor={mural => mural.id}
                            renderItem={({ item }) => (
                                <View style={styles.card}>
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        accessibilityLabel={`Buka detail mural ${item.name || 'tanpa nama'}`}
                                        onPress={() => router.push({
                                            pathname: '/muraldetail',
                                            params: { id: item.id },
                                        })}
                                        style={styles.cardContent}
                                    >
                                        <MuralCoverThumbnail
                                            muralId={item.id}
                                            imageUrl={item.imageUrl}
                                            style={styles.thumbnail}
                                        />
                                        <View style={styles.info}>
                                            <Text numberOfLines={1} style={styles.name}>
                                                {item.name || 'Tanpa nama'}
                                            </Text>
                                            {item.artist ? (
                                                <Text numberOfLines={1} style={styles.meta}>{item.artist}</Text>
                                            ) : null}
                                            {item.condition ? (
                                                <Text numberOfLines={1} style={styles.meta}>{item.condition}</Text>
                                            ) : null}
                                            {item.address ? (
                                                <Text numberOfLines={2} style={styles.address}>{item.address}</Text>
                                            ) : null}
                                        </View>
                                    </TouchableOpacity>
                                    <MuralBookmarkButton
                                        muralId={item.id}
                                        returnTo="/bookmarks"
                                    />
                                </View>
                            )}
                        />
                    )}
                    {savedAtError ? <Text style={styles.note}>{savedAtError}</Text> : null}
                </>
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
        paddingHorizontal: 18,
        paddingTop: 12,
        paddingBottom: 10,
    },
    title: {
        color: Palette.charcoal,
        fontFamily: Fonts?.serif,
        fontSize: 26,
        fontWeight: '700',
    },
    subtitle: {
        marginTop: 4,
        color: Palette.textMuted,
        fontSize: 14,
    },
    list: {
        paddingHorizontal: 16,
        paddingBottom: 24,
    },
    card: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 100,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    cardContent: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        minWidth: 0,
    },
    thumbnail: {
        width: 84,
        height: 92,
        borderRadius: 3,
    },
    info: {
        flex: 1,
        minWidth: 0,
        marginLeft: 12,
    },
    name: {
        color: Palette.charcoal,
        fontSize: 15,
        fontWeight: '700',
    },
    meta: {
        marginTop: 3,
        color: Palette.textMuted,
        fontSize: 12,
    },
    address: {
        marginTop: 3,
        color: Palette.textMuted,
        fontSize: 12,
    },
    state: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 26,
    },
    stateText: {
        marginTop: 9,
        color: Palette.textMuted,
        fontSize: 14,
        lineHeight: 21,
        textAlign: 'center',
    },
    emptyTitle: {
        marginTop: 14,
        color: Palette.charcoal,
        fontSize: 18,
        fontWeight: '700',
    },
    error: {
        color: Palette.danger,
        fontSize: 14,
        lineHeight: 21,
        textAlign: 'center',
    },
    note: {
        paddingHorizontal: 18,
        paddingBottom: 12,
        color: Palette.textMuted,
        fontSize: 12,
        lineHeight: 18,
        textAlign: 'center',
    },
});
