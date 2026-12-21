import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { AccountActions } from '@/components/account-actions';
import { database } from '@/config/firebaseConfig';
import { useAuth } from '@/contexts/auth-context';
import { useBookmarks } from '@/contexts/bookmark-context';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { getMuralIdsWithPhotos } from '@/utils/muralPhotos';
import { normalizeProvinceName, reverseGeocodeProvince } from '@/utils/cityGeocoding';
import { parseCoordinateString } from '@/utils/geo';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useFocusEffect, useRouter } from 'expo-router';
import { onValue, ref, update } from 'firebase/database';
import * as Location from 'expo-location';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Platform,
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
    condition: string;
    address: string;
    imageUrl: string;
    createdAt: string;
    coordinates: string;
    province: string;
    provinceGeocodingStatus: string;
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

export default function HomeScreen() {
    const router = useRouter();
    const { user, initializing: authInitializing } = useAuth();
    const { muralIds, loading: bookmarksLoading } = useBookmarks();
    const [murals, setMurals] = useState<Mural[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [retryCount, setRetryCount] = useState(0);
    const [focusRefresh, setFocusRefresh] = useState(0);
    const [isHomeFocused, setIsHomeFocused] = useState(false);
    const [featuredMuralId, setFeaturedMuralId] = useState<string | null>(null);
    const [featuredLoading, setFeaturedLoading] = useState(false);
    const [featuredError, setFeaturedError] = useState('');
    const processedProvinceIds = useRef(new Set<string>());

    useFocusEffect(
        useCallback(() => {
            setIsHomeFocused(true);
            setFocusRefresh(version => version + 1);
            return () => setIsHomeFocused(false);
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
                            condition: asText(mural.condition),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                            createdAt: asText(mural.createdAt),
                            coordinates: asText(mural.coordinates),
                            province: normalizeProvinceName(mural.province),
                            provinceGeocodingStatus: asText(mural.provinceGeocodingStatus),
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

    useEffect(() => {
        if (
            loading
            || loadError
            || !isHomeFocused
            || Platform.OS === 'web'
        ) {
            return;
        }

        let isActive = true;
        const backfillProvinceMetadata = async () => {
            try {
                const permission = await Location.getForegroundPermissionsAsync();
                if (!isActive || !permission.granted) {
                    return;
                }

                const pending = murals.filter(mural =>
                    !mural.province
                    && mural.provinceGeocodingStatus !== 'unavailable'
                    && !processedProvinceIds.current.has(mural.id)
                    && parseCoordinateString(mural.coordinates)
                );

                for (let index = 0; index < pending.length; index += 1) {
                    if (!isActive) {
                        return;
                    }
                    const mural = pending[index];
                    processedProvinceIds.current.add(mural.id);
                    try {
                        const coordinates = parseCoordinateString(mural.coordinates);
                        if (!coordinates) {
                            continue;
                        }
                        const province = await reverseGeocodeProvince(coordinates);
                        if (!isActive) {
                            return;
                        }
                        await update(ref(database, `murals/${mural.id}`), province
                            ? { ...province, provinceGeocodingStatus: 'resolved' }
                            : { provinceGeocodingStatus: 'unavailable' });
                    } catch (error) {
                        console.warn(`Gagal memperoleh provinsi mural ${mural.id}:`, error);
                    } finally {
                        if (isActive && index < pending.length - 1) {
                            await new Promise(resolve => setTimeout(resolve, 1100));
                        }
                    }
                }
            } catch (error) {
                console.warn('Gagal memeriksa izin untuk melengkapi metadata provinsi:', error);
            }
        };

        void backfillProvinceMetadata();
        return () => {
            isActive = false;
        };
    }, [focusRefresh, isHomeFocused, loadError, loading]);

    const sortedMurals = useMemo(
        () => [...murals].sort((first, second) => {
            const firstTime = Date.parse(first.createdAt) || 0;
            const secondTime = Date.parse(second.createdAt) || 0;
            return secondTime - firstTime || first.id.localeCompare(second.id);
        }),
        [murals]
    );
    const recentMurals = useMemo(() => sortedMurals.slice(0, 4), [sortedMurals]);
    const conditionStats = useMemo(() => getConditionStats(murals), [murals]);
    const provinceStats = useMemo(() => {
        const provinces = new Map<string, { name: string; count: number }>();
        murals.forEach(mural => {
            if (!mural.province) {
                return;
            }
            const provinceKey = normalizeProvinceName(mural.province);
            const province = provinces.get(provinceKey);
            if (province) {
                province.count += 1;
            } else {
                provinces.set(provinceKey, {
                    name: provinceKey,
                    count: 1,
                });
            }
        });
        return Array.from(provinces.values()).sort((first, second) =>
            second.count - first.count || first.name.localeCompare(second.name)
        );
    }, [murals]);
    const savedMuralCount = useMemo(
        () => murals.filter(mural => muralIds.has(mural.id)).length,
        [muralIds, murals]
    );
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
                            <FontAwesome6 name="palette" size={21} iconStyle="solid" color={Palette.charcoal} />
                        </View>
                        <Text style={styles.brandName}>LOKA RUPA</Text>
                        <AccountActions />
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

                <Text style={styles.sectionTitle}>Mural pilihan</Text>
                {featuredError ? (
                    <View style={styles.smallEmpty}>
                        <Text style={styles.emptyText}>{featuredError}</Text>
                    </View>
                ) : null}
                {featuredLoading ? (
                    <View style={styles.loadingCard}>
                        <ActivityIndicator color={Palette.charcoal} />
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
                            {featuredMural.condition ? (
                                <Text style={styles.recentMeta}>{featuredMural.condition}</Text>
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
                        <FontAwesome6 name="paintbrush" size={21} iconStyle="solid" color={Palette.textMuted} />
                        <Text style={styles.emptyTitle}>Belum ada foto cover</Text>
                        <Text style={styles.emptyText}>
                            Mural dengan foto galeri atau foto lama akan tampil di sini.
                        </Text>
                    </View>
                )}

                <Text style={styles.sectionTitle}>Ringkasan mural</Text>
                <View style={styles.statsRow}>
                    <View style={styles.statCard}>
                        <View style={styles.statIcon}>
                            <FontAwesome6 name="images" size={16} iconStyle="solid" color={Palette.charcoal} />
                        </View>
                        <Text style={styles.statValue}>{metricValue(murals.length)}</Text>
                        <Text style={styles.statLabel}>Total mural</Text>
                    </View>
                    <View style={styles.statCard}>
                        <View style={styles.statIcon}>
                            <FontAwesome6 name="bookmark" size={16} iconStyle="solid" color={Palette.pink} />
                        </View>
                        <Text style={styles.statValue}>
                            {user && !authInitializing && !bookmarksLoading
                                ? metricValue(savedMuralCount)
                                : '—'}
                        </Text>
                        <Text style={styles.statLabel}>Bookmark saya</Text>
                    </View>
                </View>

                <View style={styles.sectionHeading}>
                    <Text style={styles.sectionTitle}>Kondisi</Text>
                    <Text style={styles.sectionHint}>Jumlah mural</Text>
                </View>
                {loading && murals.length === 0 ? (
                    <View style={styles.inlineLoading}>
                        <ActivityIndicator size="small" color={Palette.charcoal} />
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
                    <Text style={styles.sectionTitle}>Jelajahi berdasarkan provinsi</Text>
                    <Text style={styles.sectionHint}>Jumlah mural</Text>
                </View>
                {provinceStats.length > 0 ? (
                    <View style={styles.cityList}>
                        {provinceStats.map(province => (
                            <TouchableOpacity
                                key={province.name}
                                accessibilityRole="button"
                                accessibilityLabel={`Lihat ${province.count} mural di ${province.name}`}
                                onPress={() => router.push({
                                    pathname: '/(tabs)/lokasi',
                                    params: {
                                        province: province.name,
                                    },
                                })}
                                style={styles.cityRow}
                            >
                                <View style={styles.cityInfo}>
                                    <Text style={styles.cityName}>{province.name}</Text>
                                </View>
                                <Text style={styles.cityCount}>{province.count}</Text>
                                <FontAwesome6
                                    name="chevron-right"
                                    size={13}
                                    iconStyle="solid"
                                    color={Palette.textMuted}
                                />
                            </TouchableOpacity>
                        ))}
                    </View>
                ) : (
                    <View style={styles.smallEmpty}>
                        <Text style={styles.emptyText}>
                            Provinsi akan muncul setelah koordinat mural dapat diproses dengan izin lokasi.
                        </Text>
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
                        <ActivityIndicator color={Palette.charcoal} />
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
                                    {mural.condition ? (
                                        <Text style={styles.recentMeta} numberOfLines={1}>
                                            {mural.condition}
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
                        <FontAwesome6 name="images" size={22} iconStyle="solid" color={Palette.textMuted} />
                        <Text style={styles.emptyTitle}>Belum ada mural</Text>
                        <Text style={styles.emptyText}>
                            Mural yang sudah diinput akan tampil di sini.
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
        backgroundColor: Palette.offWhite,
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
        paddingVertical: 8,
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
        backgroundColor: Palette.softYellow,
    },
    brandName: {
        color: Palette.charcoal,
        fontSize: 13,
        fontWeight: '700',
        letterSpacing: 1.2,
    },
    heroTitle: {
        marginTop: 20,
        color: Palette.charcoal,
        fontFamily: Fonts?.serif,
        fontSize: 29,
        fontWeight: '700',
    },
    heroSubtitle: {
        marginTop: 5,
        color: Palette.textMuted,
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
        backgroundColor: Palette.pinkSoft,
    },
    errorText: {
        flex: 1,
        color: Palette.danger,
        fontSize: 13,
    },
    retryButton: {
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: 7,
        backgroundColor: Palette.surface,
    },
    retryText: {
        color: Palette.pink,
        fontSize: 13,
        fontWeight: '600',
    },
    sectionTitle: {
        marginTop: 19,
        marginBottom: 9,
        color: Palette.charcoal,
        fontSize: 18,
        fontWeight: '700',
    },
    statsRow: {
        flexDirection: 'row',
        gap: 10,
    },
    statCard: {
        flex: 1,
        minHeight: 82,
        paddingVertical: 8,
    },
    statIcon: {
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 9,
        backgroundColor: 'transparent',
    },
    statValue: {
        marginTop: 6,
        color: Palette.charcoal,
        fontSize: 23,
        fontWeight: '700',
    },
    statLabel: {
        color: Palette.textMuted,
        fontSize: 12,
    },
    sectionHeading: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    sectionHint: {
        marginTop: 10,
        color: Palette.textMuted,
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
        backgroundColor: Palette.surface,
    },
    conditionLabel: {
        color: Palette.charcoal,
        fontSize: 12,
    },
    conditionCount: {
        color: Palette.charcoal,
        fontSize: 12,
        fontWeight: '700',
    },
    cityList: {
        borderTopWidth: 1,
        borderTopColor: Palette.border,
    },
    cityRow: {
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        borderBottomWidth: 1,
        borderBottomColor: Palette.border,
    },
    cityInfo: {
        flex: 1,
        gap: 2,
    },
    cityName: {
        color: Palette.charcoal,
        fontSize: 14,
        fontWeight: '600',
    },
    cityCount: {
        minWidth: 28,
        color: Palette.charcoal,
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'right',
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
        color: Palette.pink,
        fontSize: 13,
        fontWeight: '600',
    },
    recentList: {
        gap: 8,
    },
    recentCard: {
        minHeight: 92,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    recentThumbnail: {
        width: 88,
        height: 88,
        marginRight: 11,
        borderRadius: 3,
    },
    recentInfo: {
        flex: 1,
        justifyContent: 'center',
        gap: 3,
    },
    recentName: {
        color: Palette.charcoal,
        fontSize: 15,
        fontWeight: '700',
    },
    recentMeta: {
        color: Palette.charcoal,
        fontSize: 12,
        fontWeight: '600',
    },
    recentAddress: {
        color: Palette.textMuted,
        fontSize: 12,
    },
    emptyCard: {
        minHeight: 72,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 16,
    },
    emptyTitle: {
        marginTop: 8,
        color: Palette.charcoal,
        fontSize: 15,
        fontWeight: '700',
    },
    emptyText: {
        marginTop: 4,
        color: Palette.textMuted,
        fontSize: 13,
        textAlign: 'center',
    },
    loadingCard: {
        minHeight: 64,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 12,
    },
    featuredCard: {
        overflow: 'hidden',
        borderRadius: 4,
    },
    featuredCover: {
        width: '100%',
        height: 238,
        borderRadius: 0,
    },
    featuredInfo: {
        paddingHorizontal: 2,
        paddingVertical: 11,
        gap: 4,
    },
    featuredName: {
        color: Palette.charcoal,
        fontSize: 17,
        fontWeight: '700',
    },
});
