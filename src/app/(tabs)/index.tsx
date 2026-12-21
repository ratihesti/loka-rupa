import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { database } from '@/config/firebaseConfig';
import { MaxContentWidth } from '@/constants/theme';
import { getMuralIdsWithPhotos } from '@/utils/muralPhotos';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useFocusEffect, useRouter } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

type Mural = {
    id: string;
    name: string;
    category: string;
    condition: string;
    address: string;
    imageUrl: string;
    createdAt: string;
};

type ConditionStat = {
    value: string;
    label: string;
    count: number;
};

const asText = (value: unknown) =>
    typeof value === 'string' ? value : '';

const normalize = (value: string) => value.trim().toLowerCase();

function getConditionStats(murals: Mural[]): ConditionStat[] {
    const counts = new Map<string, ConditionStat>();
    murals.forEach(mural => {
        const label = mural.condition.trim();
        const value = normalize(label);
        if (!value) {
            return;
        }
        const current = counts.get(value);
        if (current) {
            current.count += 1;
        } else {
            counts.set(value, { value, label, count: 1 });
        }
    });
    return Array.from(counts.values());
}

function QuickAccessButton({
    icon,
    label,
    onPress,
}: {
    icon: string;
    label: string;
    onPress: () => void;
}) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={label}
            onPress={onPress}
            style={styles.quickAction}
        >
            <FontAwesome6 name={icon} size={19} iconStyle="solid" color="#1768ac" />
            <Text style={styles.quickActionLabel}>{label}</Text>
        </TouchableOpacity>
    );
}

export default function HomeScreen() {
    const router = useRouter();
    const [murals, setMurals] = useState<Mural[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [retryCount, setRetryCount] = useState(0);
    const [focusRefresh, setFocusRefresh] = useState(0);
    const [featuredMuralId, setFeaturedMuralId] = useState<string | null>(null);
    const [featuredLoading, setFeaturedLoading] = useState(false);
    const [featuredError, setFeaturedError] = useState('');

    useFocusEffect(
        useCallback(() => {
            setFocusRefresh(version => version + 1);
        }, [])
    );

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        const unsubscribe = onValue(
            ref(database, 'murals/'),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const nextMurals = data
                    ? Object.entries(data).flatMap(([id, value]): Mural[] => {
                        if (!value || typeof value !== 'object') {
                            return [];
                        }
                        const mural = value as Record<string, unknown>;
                        return [{
                            id,
                            name: asText(mural.name),
                            category: asText(mural.category),
                            condition: asText(mural.condition),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                            createdAt: asText(mural.createdAt),
                        }];
                    })
                    : [];
                setMurals(nextMurals);
                setLoadError('');
                setLoading(false);
            },
            error => {
                console.error('Gagal mengambil data mural untuk Beranda:', error);
                setLoadError('Data mural gagal dimuat. Periksa koneksi atau akses Firebase.');
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [retryCount]);

    const sortedMurals = useMemo(
        () => [...murals].sort((first, second) => {
            const firstTime = Date.parse(first.createdAt) || 0;
            const secondTime = Date.parse(second.createdAt) || 0;
            return secondTime - firstTime || first.id.localeCompare(second.id);
        }),
        [murals]
    );
    const recentMurals = useMemo(() => sortedMurals.slice(0, 4), [sortedMurals]);
    const categoryCount = useMemo(
        () => new Set(murals.map(mural => normalize(mural.category)).filter(Boolean)).size,
        [murals]
    );
    const conditionStats = useMemo(() => getConditionStats(murals), [murals]);
    const featuredMural = sortedMurals.find(mural => mural.id === featuredMuralId) || null;

    useEffect(() => {
        if (loading) {
            return;
        }

        let isActive = true;
        const findFeaturedMural = async () => {
            setFeaturedLoading(true);
            setFeaturedError('');
            let selected: Mural | null = null;
            try {
                const muralIdsWithPhotos = await getMuralIdsWithPhotos();
                selected = sortedMurals.find(mural =>
                    mural.imageUrl.trim() || muralIdsWithPhotos.has(mural.id)
                ) || null;
            } catch (error) {
                console.error('Gagal mencari mural dengan foto cover:', error);
                if (isActive) {
                    setFeaturedError('Foto cover belum dapat diperiksa. Periksa koneksi atau akses Firebase.');
                }
                selected = sortedMurals.find(mural => mural.imageUrl.trim()) || null;
            }

            if (isActive) {
                setFeaturedMuralId(selected?.id || null);
                setFeaturedLoading(false);
            }
        };

        void findFeaturedMural();
        return () => {
            isActive = false;
        };
    }, [focusRefresh, loading, sortedMurals]);

    const openMuralDetail = (id: string) => {
        router.push({
            pathname: '/muraldetail',
            params: { id },
        });
    };

    const metricValue = (value: number) =>
        (loading || loadError) && murals.length === 0 ? '—' : `${value}`;

    return (
        <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
            <ScrollView
                contentContainerStyle={styles.content}
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.hero}>
                    <View style={styles.brandRow}>
                        <View style={styles.brandMark}>
                            <FontAwesome6 name="palette" size={21} iconStyle="solid" color="#fff" />
                        </View>
                        <Text style={styles.brandName}>LOKA RUPA</Text>
                    </View>
                    <Text style={styles.heroTitle}>Jelajahi cerita mural.</Text>
                    <Text style={styles.heroSubtitle}>
                        Inventarisasi dan peta mural dari berbagai wilayah Indonesia.
                    </Text>
                </View>

                {loadError ? (
                    <View style={styles.errorBanner}>
                        <Text style={styles.errorText}>{loadError}</Text>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => setRetryCount(count => count + 1)}
                            style={styles.retryButton}
                        >
                            <Text style={styles.retryText}>Coba lagi</Text>
                        </TouchableOpacity>
                    </View>
                ) : null}

                <View style={styles.quickAccess}>
                    <QuickAccessButton
                        icon="plus"
                        label="Input"
                        onPress={() => router.push('/(tabs)/forminputlocation')}
                    />
                    <QuickAccessButton
                        icon="list"
                        label="Daftar"
                        onPress={() => router.push('/(tabs)/lokasi')}
                    />
                    <QuickAccessButton
                        icon="map-location-dot"
                        label="Peta"
                        onPress={() => router.push('/(tabs)/gmap')}
                    />
                </View>

                <Text style={styles.sectionTitle}>Ringkasan mural</Text>
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <View style={styles.statIcon}>
                            <FontAwesome6 name="images" size={16} iconStyle="solid" color="#1768ac" />
                        </View>
                        <Text style={styles.statValue}>{metricValue(murals.length)}</Text>
                        <Text style={styles.statLabel}>Total mural</Text>
                    </View>
                    <View style={styles.statCard}>
                        <View style={styles.statIcon}>
                            <FontAwesome6 name="layer-group" size={16} iconStyle="solid" color="#1768ac" />
                        </View>
                        <Text style={styles.statValue}>{metricValue(categoryCount)}</Text>
                        <Text style={styles.statLabel}>Kategori unik</Text>
                    </View>
                </View>

                <View style={styles.sectionHeading}>
                    <Text style={styles.sectionTitle}>Kondisi</Text>
                    <Text style={styles.sectionHint}>Jumlah mural</Text>
                </View>
                {loading && murals.length === 0 ? (
                    <View style={styles.inlineLoading}>
                        <ActivityIndicator size="small" color="#1768ac" />
                    </View>
                ) : loadError && murals.length === 0 ? (
                    <View style={styles.smallEmpty}>
                        <Text style={styles.emptyText}>Data kondisi belum dapat dimuat.</Text>
                    </View>
                ) : conditionStats.length > 0 ? (
                    <View style={styles.conditionList}>
                        {conditionStats.map(condition => (
                            <View key={condition.value} style={styles.conditionChip}>
                                <Text style={styles.conditionLabel}>{condition.label}</Text>
                                <Text style={styles.conditionCount}>{condition.count}</Text>
                            </View>
                        ))}
                    </View>
                ) : (
                    <View style={styles.smallEmpty}>
                        <Text style={styles.emptyText}>Belum ada data kondisi mural.</Text>
                    </View>
                )}

                <View style={styles.sectionHeading}>
                    <Text style={styles.sectionTitle}>Mural terbaru</Text>
                    <TouchableOpacity
                        accessibilityRole="button"
                        onPress={() => router.push('/(tabs)/lokasi')}
                    >
                        <Text style={styles.seeAll}>Lihat semua</Text>
                    </TouchableOpacity>
                </View>
                {loading && murals.length === 0 ? (
                    <View style={styles.loadingCard}>
                        <ActivityIndicator color="#1768ac" />
                        <Text style={styles.emptyText}>Memuat data mural...</Text>
                    </View>
                ) : loadError && murals.length === 0 ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyText}>Data mural belum dapat dimuat.</Text>
                    </View>
                ) : recentMurals.length > 0 ? (
                    <View style={styles.recentList}>
                        {recentMurals.map(mural => (
                            <TouchableOpacity
                                key={`${mural.id}-${focusRefresh}`}
                                accessibilityRole="button"
                                accessibilityLabel={`Buka detail mural ${mural.name || 'tanpa nama'}`}
                                onPress={() => openMuralDetail(mural.id)}
                                style={styles.recentCard}
                            >
                                <MuralCoverThumbnail
                                    muralId={mural.id}
                                    imageUrl={mural.imageUrl}
                                    style={styles.recentThumbnail}
                                />
                                <View style={styles.recentInfo}>
                                    <Text style={styles.recentName} numberOfLines={1}>
                                        {mural.name || 'Tanpa nama'}
                                    </Text>
                                    {mural.category ? (
                                        <Text style={styles.recentMeta} numberOfLines={1}>
                                            {mural.category}
                                        </Text>
                                    ) : null}
                                    {mural.address ? (
                                        <Text style={styles.recentAddress} numberOfLines={1}>
                                            {mural.address}
                                        </Text>
                                    ) : null}
                                </View>
                            </TouchableOpacity>
                        ))}
                    </View>
                ) : (
                    <View style={styles.emptyCard}>
                        <FontAwesome6 name="images" size={22} iconStyle="solid" color="#8ba1b7" />
                        <Text style={styles.emptyTitle}>Belum ada mural</Text>
                        <Text style={styles.emptyText}>
                            Mural yang sudah diinput akan tampil di sini.
                        </Text>
                    </View>
                )}

                <Text style={styles.sectionTitle}>Mural pilihan</Text>
                {featuredError ? (
                    <View style={styles.smallEmpty}>
                        <Text style={styles.emptyText}>{featuredError}</Text>
                    </View>
                ) : null}
                {featuredLoading ? (
                    <View style={styles.loadingCard}>
                        <ActivityIndicator color="#1768ac" />
                        <Text style={styles.emptyText}>Mencari mural dengan foto cover...</Text>
                    </View>
                ) : loadError && murals.length === 0 ? (
                    <View style={styles.emptyCard}>
                        <Text style={styles.emptyText}>Foto pilihan belum dapat dimuat.</Text>
                    </View>
                ) : featuredMural ? (
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel={`Buka mural pilihan ${featuredMural.name || 'tanpa nama'}`}
                        onPress={() => openMuralDetail(featuredMural.id)}
                        style={styles.featuredCard}
                    >
                        <MuralCoverThumbnail
                            key={`${featuredMural.id}-${focusRefresh}`}
                            muralId={featuredMural.id}
                            imageUrl={featuredMural.imageUrl}
                            style={styles.featuredCover}
                        />
                        <View style={styles.featuredInfo}>
                            <Text style={styles.featuredName} numberOfLines={1}>
                                {featuredMural.name || 'Tanpa nama'}
                            </Text>
                            {featuredMural.category ? (
                                <Text style={styles.recentMeta}>{featuredMural.category}</Text>
                            ) : null}
                            {featuredMural.address ? (
                                <Text style={styles.recentAddress} numberOfLines={1}>
                                    {featuredMural.address}
                                </Text>
                            ) : null}
                        </View>
                    </TouchableOpacity>
                ) : featuredError ? null : (
                    <View style={styles.emptyCard}>
                        <FontAwesome6 name="paintbrush" size={21} iconStyle="solid" color="#8ba1b7" />
                        <Text style={styles.emptyTitle}>Belum ada foto cover</Text>
                        <Text style={styles.emptyText}>
                            Mural dengan foto galeri atau foto lama akan tampil di sini.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: '#e3e8ee',
    },
    content: {
        width: '100%',
        maxWidth: MaxContentWidth,
        alignSelf: 'center',
        paddingHorizontal: 16,
        paddingTop: 14,
        paddingBottom: 28,
    },
    hero: {
        padding: 18,
        borderRadius: 16,
        backgroundColor: '#1768ac',
    },
    brandRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
    },
    brandMark: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 11,
        backgroundColor: 'rgba(255,255,255,0.2)',
    },
    brandName: {
        color: '#fff',
        fontSize: 13,
        fontWeight: '700',
        letterSpacing: 1.2,
    },
    heroTitle: {
        marginTop: 15,
        color: '#fff',
        fontSize: 25,
        fontWeight: '700',
    },
    heroSubtitle: {
        marginTop: 5,
        color: '#eaf3fb',
        fontSize: 14,
        lineHeight: 20,
    },
    errorBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
        marginTop: 12,
        padding: 12,
        borderRadius: 10,
        backgroundColor: '#fff1f0',
    },
    errorText: {
        flex: 1,
        color: '#9f2d27',
        fontSize: 13,
    },
    retryButton: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 7,
        backgroundColor: '#fff',
    },
    retryText: {
        color: '#1768ac',
        fontSize: 13,
        fontWeight: '600',
    },
    quickAccess: {
        flexDirection: 'row',
        gap: 9,
        marginTop: 12,
    },
    quickAction: {
        flex: 1,
        minHeight: 72,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
        paddingVertical: 9,
        borderRadius: 12,
        backgroundColor: '#fff',
    },
    quickActionLabel: {
        color: '#263445',
        fontSize: 13,
        fontWeight: '600',
    },
    sectionTitle: {
        marginTop: 19,
        marginBottom: 9,
        color: '#263445',
        fontSize: 18,
        fontWeight: '700',
    },
    statsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    statCard: {
        flex: 1,
        minHeight: 105,
        padding: 13,
        borderRadius: 12,
        backgroundColor: '#fff',
    },
    statIcon: {
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 9,
        backgroundColor: '#e8f2fb',
    },
    statValue: {
        marginTop: 6,
        color: '#143b69',
        fontSize: 23,
        fontWeight: '700',
    },
    statLabel: {
        color: '#64748b',
        fontSize: 12,
    },
    sectionHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    sectionHint: {
        marginTop: 10,
        color: '#64748b',
        fontSize: 12,
    },
    conditionList: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    conditionChip: {
        minHeight: 34,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 10,
        borderRadius: 17,
        backgroundColor: '#fff',
    },
    conditionLabel: {
        color: '#405267',
        fontSize: 12,
    },
    conditionCount: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '700',
    },
    inlineLoading: {
        minHeight: 34,
        justifyContent: 'center',
    },
    smallEmpty: {
        paddingVertical: 8,
    },
    seeAll: {
        marginTop: 10,
        color: '#1768ac',
        fontSize: 13,
        fontWeight: '600',
    },
    recentList: {
        gap: 8,
    },
    recentCard: {
        minHeight: 84,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 9,
        borderRadius: 12,
        backgroundColor: '#fff',
    },
    recentThumbnail: {
        width: 66,
        height: 66,
        marginRight: 11,
        borderRadius: 8,
    },
    recentInfo: {
        flex: 1,
        justifyContent: 'center',
        gap: 3,
    },
    recentName: {
        color: '#1f2937',
        fontSize: 15,
        fontWeight: '700',
    },
    recentMeta: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '600',
    },
    recentAddress: {
        color: '#64748b',
        fontSize: 12,
    },
    emptyCard: {
        minHeight: 120,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 18,
        borderRadius: 12,
        backgroundColor: '#fff',
    },
    emptyTitle: {
        marginTop: 8,
        color: '#405267',
        fontSize: 15,
        fontWeight: '700',
    },
    emptyText: {
        marginTop: 4,
        color: '#718096',
        fontSize: 13,
        textAlign: 'center',
    },
    loadingCard: {
        minHeight: 90,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        padding: 16,
        borderRadius: 12,
        backgroundColor: '#fff',
    },
    featuredCard: {
        overflow: 'hidden',
        borderRadius: 14,
        backgroundColor: '#fff',
    },
    featuredCover: {
        width: '100%',
        height: 190,
        borderRadius: 0,
    },
    featuredInfo: {
        paddingHorizontal: 14,
        paddingVertical: 12,
        gap: 4,
    },
    featuredName: {
        color: '#1f2937',
        fontSize: 17,
        fontWeight: '700',
    },
});
