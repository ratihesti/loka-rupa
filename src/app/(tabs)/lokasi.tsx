
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator, Alert, RefreshControl, SectionList,
    ScrollView, StyleSheet, TextInput, TouchableOpacity, View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { database as db } from '@/config/firebaseConfig';
import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { useForegroundLocation } from '@/hooks/use-foreground-location';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { onValue, ref, update } from 'firebase/database';
import { useRouter } from 'expo-router';
import {
    calculateDistanceMeters,
    formatDistance,
    parseCoordinateString,
    type GeoPoint,
} from '@/utils/geo';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';

type Mural = {
    id: string;
    name: string;
    artist: string;
    category: string;
    condition: string;
    address: string;
    imageUrl: string;
    coordinates: GeoPoint | null;
};

type MuralSection = {
    data: MuralWithDistance[];
};
type MuralWithDistance = Mural & { distanceMeters: number | null };

const normalizeFilterValue = (value: string) => value.trim().toLowerCase();

function getFilterOptions(murals: Mural[], field: 'category' | 'condition') {
    const options = new Map<string, string>();
    murals.forEach(mural => {
        const value = mural[field].trim();
        const normalized = normalizeFilterValue(value);
        if (normalized && !options.has(normalized)) {
            options.set(normalized, value);
        }
    });
    return Array.from(options.entries()).map(([value, label]) => ({ value, label }));
}

export default function LokasiScreen() {
    const [murals, setMurals] = useState<Mural[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [searchText, setSearchText] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedCondition, setSelectedCondition] = useState<string | null>(null);
    const [selectedRadius, setSelectedRadius] = useState<number | null>(null);
    const [sortNearest, setSortNearest] = useState(true);
    const router = useRouter();
    const {
        location: userLocation,
        loading: locationLoading,
        error: locationError,
        requestLocation,
    } = useForegroundLocation();

    useEffect(() => {
        const muralsRef = ref(db, 'murals/');
        const unsubscribe = onValue(
            muralsRef,
            (snapshot) => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const murals = data
                    ? Object.entries(data).map(([id, value]): Mural => {
                        const mural = value && typeof value === 'object'
                            ? value as Record<string, unknown>
                            : {};
                        const asText = (field: unknown) =>
                            typeof field === 'string' ? field : '';

                        return {
                            id,
                            name: asText(mural.name),
                            artist: asText(mural.artist),
                            category: asText(mural.category),
                            condition: asText(mural.condition),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                            coordinates: parseCoordinateString(mural.coordinates),
                        };
                    })
                    : [];

                setMurals(murals);
                setLoadError('');
                setLoading(false);
            },
            (error) => {
                console.error('Gagal mengambil data mural:', error);
                setLoadError('Gagal memuat daftar mural. Periksa koneksi atau akses Firebase.');
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, []);

    const onRefresh = useCallback(() => {
        setRefreshing(true);
        setTimeout(() => setRefreshing(false), 1000);
    }, []);

    const categoryOptions = useMemo(
        () => getFilterOptions(murals, 'category'),
        [murals]
    );
    const conditionOptions = useMemo(
        () => getFilterOptions(murals, 'condition'),
        [murals]
    );
    const muralsWithDistances = useMemo(
        (): MuralWithDistance[] => murals.map(mural => ({
            ...mural,
            distanceMeters: userLocation && mural.coordinates
                ? calculateDistanceMeters(userLocation, mural.coordinates)
                : null,
        })),
        [murals, userLocation]
    );
    const filteredMurals = useMemo(() => {
        const query = normalizeFilterValue(searchText);
        const results = muralsWithDistances.filter(mural =>
            mural.name.toLowerCase().includes(query)
            && (!selectedCategory || normalizeFilterValue(mural.category) === selectedCategory)
            && (!selectedCondition || normalizeFilterValue(mural.condition) === selectedCondition)
            && (
                selectedRadius === null ||
                (
                    mural.distanceMeters !== null &&
                    mural.distanceMeters <= selectedRadius * 1000
                )
            )
        );
        if (sortNearest && userLocation) {
            results.sort((first, second) => {
                if (first.distanceMeters === null) {
                    return second.distanceMeters === null ? 0 : 1;
                }
                if (second.distanceMeters === null) {
                    return -1;
                }
                return first.distanceMeters - second.distanceMeters;
            });
        }
        return results;
    }, [
        muralsWithDistances,
        searchText,
        selectedCategory,
        selectedCondition,
        selectedRadius,
        sortNearest,
        userLocation,
    ]);
    const sections: MuralSection[] = filteredMurals.length > 0
        ? [{ data: filteredMurals }]
        : [];
    const hasActiveFilters = Boolean(
        searchText.trim() || selectedCategory || selectedCondition || selectedRadius !== null
    );

    const handleRequestLocation = async () => {
        const point = await requestLocation();
        if (point) {
            setSortNearest(true);
        }
    };

    const handleDelete = (id: string) => {
        Alert.alert('Hapus Mural', 'Apakah Anda yakin ingin menghapus mural ini?', [
            { text: 'Batal', style: 'cancel' },
            {
                text: 'Hapus',
                style: 'destructive',
                onPress: async () => {
                    try {
                        await update(ref(db), {
                            [`murals/${id}`]: null,
                            [`photos/${id}`]: null,
                            [`photoData/${id}`]: null,
                            [`photoCovers/${id}`]: null,
                        });
                    } catch (error) {
                        console.error('Gagal menghapus mural:', error);
                        Alert.alert('Error', 'Gagal menghapus data mural.');
                    }
                }
            }
        ]);
    };

    const handleEdit = (id: string) => {
        router.push({
            pathname: '/formeditlocation',
            params: { id },
        });
    };

    const handleDetail = (id: string) => {
        router.push({
            pathname: '/muraldetail',
            params: { id },
        });
    };

    if (loading) {
        return (
            <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
                <ThemedView style={styles.loadingContainer}>
                    <ActivityIndicator size="large" />
                </ThemedView>
            </SafeAreaView>
        );
    }

    if (loadError) {
        return (
            <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
                <ThemedView style={styles.emptyContainer}>
                    <ThemedText>{loadError}</ThemedText>
                </ThemedView>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
            <ThemedText style={styles.pageTitle}>Daftar Mural</ThemedText>
            <View style={styles.filterPanel}>
                <View style={styles.searchField}>
                    <FontAwesome6
                        name="magnifying-glass"
                        size={15}
                        iconStyle="solid"
                        color="#64748b"
                    />
                    <TextInput
                        accessibilityLabel="Cari nama mural"
                        style={styles.searchInput}
                        placeholder="Cari nama mural"
                        placeholderTextColor="#8491a3"
                        value={searchText}
                        onChangeText={setSearchText}
                        autoCapitalize="none"
                        returnKeyType="search"
                    />
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Hapus semua filter"
                        accessibilityState={{ disabled: !hasActiveFilters }}
                        disabled={!hasActiveFilters}
                        onPress={() => {
                            setSearchText('');
                            setSelectedCategory(null);
                            setSelectedCondition(null);
                            setSelectedRadius(null);
                        }}
                        style={[
                            styles.resetButton,
                            !hasActiveFilters && styles.resetButtonDisabled,
                        ]}
                    >
                        <FontAwesome6
                            name="rotate-left"
                            size={15}
                            iconStyle="solid"
                            color={hasActiveFilters ? '#0275d8' : '#9aa5b1'}
                        />
                    </TouchableOpacity>
                </View>

                <View style={styles.filterRow}>
                    <View style={styles.filterGroup}>
                        <ThemedText style={styles.filterLabel}>Kategori</ThemedText>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipRow}
                        >
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityState={{ selected: selectedCategory === null }}
                                onPress={() => setSelectedCategory(null)}
                                style={[
                                    styles.filterChip,
                                    selectedCategory === null && styles.filterChipSelected,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.filterChipText,
                                        selectedCategory === null && styles.filterChipTextSelected,
                                    ]}
                                >
                                    Semua
                                </ThemedText>
                            </TouchableOpacity>
                            {categoryOptions.map(option => {
                                const selected = selectedCategory === option.value;
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected }}
                                        onPress={() => setSelectedCategory(option.value)}
                                        style={[
                                            styles.filterChip,
                                            selected && styles.filterChipSelected,
                                        ]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.filterChipText,
                                                selected && styles.filterChipTextSelected,
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {option.label}
                                        </ThemedText>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                    <View style={styles.filterGroup}>
                        <ThemedText style={styles.filterLabel}>Kondisi</ThemedText>
                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.chipRow}
                        >
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityState={{ selected: selectedCondition === null }}
                                onPress={() => setSelectedCondition(null)}
                                style={[
                                    styles.filterChip,
                                    selectedCondition === null && styles.filterChipSelected,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.filterChipText,
                                        selectedCondition === null && styles.filterChipTextSelected,
                                    ]}
                                >
                                    Semua
                                </ThemedText>
                            </TouchableOpacity>
                            {conditionOptions.map(option => {
                                const selected = selectedCondition === option.value;
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected }}
                                        onPress={() => setSelectedCondition(option.value)}
                                        style={[
                                            styles.filterChip,
                                            selected && styles.filterChipSelected,
                                        ]}
                                    >
                                        <ThemedText
                                            style={[
                                                styles.filterChipText,
                                                selected && styles.filterChipTextSelected,
                                            ]}
                                            numberOfLines={1}
                                        >
                                            {option.label}
                                        </ThemedText>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>

                <View style={styles.proximityActions}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Perbarui lokasi untuk jarak mural"
                        disabled={locationLoading}
                        onPress={() => void handleRequestLocation()}
                        style={styles.locationButton}
                    >
                        {locationLoading ? (
                            <ActivityIndicator size="small" color="#1768ac" />
                        ) : (
                            <FontAwesome6
                                name="location-crosshairs"
                                size={14}
                                iconStyle="solid"
                                color="#1768ac"
                            />
                        )}
                        <ThemedText style={styles.locationButtonText}>
                            {userLocation ? 'Perbarui lokasi' : 'Gunakan lokasi'}
                        </ThemedText>
                    </TouchableOpacity>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityState={{ selected: sortNearest }}
                        disabled={!userLocation}
                        onPress={() => setSortNearest(value => !value)}
                        style={[
                            styles.sortButton,
                            sortNearest && styles.sortButtonSelected,
                            !userLocation && styles.disabledControl,
                        ]}
                    >
                        <FontAwesome6
                            name="sort"
                            size={14}
                            iconStyle="solid"
                            color={sortNearest && userLocation ? '#fff' : '#526579'}
                        />
                        <ThemedText
                            style={[
                                styles.sortButtonText,
                                sortNearest && userLocation && styles.sortButtonTextSelected,
                            ]}
                        >
                            Terdekat
                        </ThemedText>
                    </TouchableOpacity>
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.radiusRow}
                >
                    {[null, 1, 5, 10].map(radius => {
                        const selected = selectedRadius === radius;
                        const disabled = radius !== null && !userLocation;
                        return (
                            <TouchableOpacity
                                key={radius === null ? 'all' : radius}
                                accessibilityRole="button"
                                accessibilityState={{ selected, disabled }}
                                disabled={disabled}
                                onPress={() => setSelectedRadius(radius)}
                                style={[
                                    styles.radiusChip,
                                    selected && styles.radiusChipSelected,
                                    disabled && styles.disabledControl,
                                ]}
                            >
                                <ThemedText
                                    style={[
                                        styles.radiusChipText,
                                        selected && styles.radiusChipTextSelected,
                                    ]}
                                >
                                    {radius === null ? 'Semua jarak' : `${radius} km`}
                                </ThemedText>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>

                {!userLocation ? (
                    <ThemedText style={styles.locationNotice}>
                        {locationError || 'Jarak, urutan terdekat, dan filter radius memerlukan lokasi GPS.'}
                    </ThemedText>
                ) : null}

                <View style={styles.filterActions}>
                    <ThemedText style={styles.resultCount}>
                        {filteredMurals.length} mural
                        {sortNearest && userLocation ? ' · Terdekat' : ''}
                    </ThemedText>
                </View>
            </View>

            {murals.length === 0 ? (
                <ThemedView style={styles.emptyContainer}>
                    <ThemedText>Belum ada data mural tersimpan.</ThemedText>
                </ThemedView>
            ) : sections.length > 0 ? (
                <SectionList
                    sections={sections}
                    keyExtractor={item => item.id}
                    renderItem={({ item }) => (
                        <View style={styles.viewItem}>
                            <View style={styles.item}>
                                <MuralCoverThumbnail
                                    muralId={item.id}
                                    imageUrl={item.imageUrl}
                                    style={styles.thumbnail}
                                />
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel={`Lihat detail mural ${item.name}`}
                                    onPress={() => handleDetail(item.id)}
                                    style={styles.itemContent}
                                >
                                    <ThemedText style={styles.itemName}>
                                        {item.name}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Seniman: {item.artist || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Kategori: {item.category || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Kondisi: {item.condition || '-'}
                                    </ThemedText>
                                    <ThemedText style={styles.itemData}>
                                        Alamat: {item.address || '-'}
                                    </ThemedText>
                                    {item.distanceMeters !== null ? (
                                        <ThemedText style={styles.itemDistance}>
                                            Jarak: {formatDistance(item.distanceMeters)}
                                        </ThemedText>
                                    ) : null}
                                    <ThemedText style={styles.detailLink}>
                                        Lihat detail
                                    </ThemedText>
                                </TouchableOpacity>

                                <View style={styles.viewButton}>
                                    <TouchableOpacity
                                        onPress={() => handleDelete(item.id)}
                                        style={styles.deleteButton}
                                    >
                                        <FontAwesome6
                                            name="trash"
                                            size={24}
                                            iconStyle="solid"
                                            color="#f00"
                                        />
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        onPress={() => handleEdit(item.id)}
                                        style={styles.deleteButton}
                                    >
                                        <FontAwesome6
                                            name="pencil"
                                            size={24}
                                            iconStyle="solid"
                                            color="#ffa500ff"
                                        />
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </View>
                    )}
                    refreshControl={
                        <RefreshControl
                            refreshing={refreshing}
                            onRefresh={onRefresh}
                        />
                    }
                />
            ) : (
                <ThemedView style={styles.emptyContainer}>
                    <ThemedText>
                        Tidak ada mural yang cocok dengan pencarian atau filter.
                    </ThemedText>
                </ThemedView>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgb(227, 232, 238)'
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pageTitle: {
        marginHorizontal: 15,
        marginTop: 12,
        marginBottom: 8,
        fontSize: 24,
        fontWeight: '700',
        color: '#263445',
    },
    filterPanel: {
        paddingHorizontal: 15,
        paddingBottom: 8,
    },
    searchField: {
        height: 46,
        flexDirection: 'row',
        alignItems: 'center',
        paddingLeft: 13,
        paddingRight: 5,
        borderWidth: 1,
        borderColor: '#b8c5d6',
        borderRadius: 9,
        backgroundColor: '#fff',
    },
    searchInput: {
        flex: 1,
        height: '100%',
        paddingHorizontal: 10,
        paddingVertical: 0,
        borderWidth: 0,
        backgroundColor: 'transparent',
        color: '#111827',
        fontSize: 15,
    },
    resetButton: {
        width: 34,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 17,
        backgroundColor: '#eef5fc',
    },
    resetButtonDisabled: {
        backgroundColor: 'transparent',
    },
    filterRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 8,
    },
    filterGroup: {
        flex: 1,
        minWidth: 0,
    },
    filterLabel: {
        marginBottom: 4,
        fontSize: 12,
        fontWeight: '600',
        color: '#465568',
    },
    chipRow: {
        alignItems: 'center',
    },
    filterChip: {
        minHeight: 30,
        justifyContent: 'center',
        paddingHorizontal: 9,
        marginRight: 5,
        borderWidth: 1,
        borderColor: '#aebbd0',
        borderRadius: 15,
        backgroundColor: '#fff',
    },
    filterChipSelected: {
        borderColor: '#0275d8',
        backgroundColor: '#0275d8',
    },
    filterChipText: {
        fontSize: 12,
        color: '#263445',
    },
    filterChipTextSelected: {
        color: '#fff',
        fontWeight: '600',
    },
    proximityActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 9,
    },
    locationButton: {
        minHeight: 34,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: '#c9dced',
        borderRadius: 9,
        backgroundColor: '#f5f9fd',
        gap: 6,
    },
    locationButtonText: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '600',
    },
    sortButton: {
        minHeight: 34,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: '#cbd5e1',
        borderRadius: 9,
        backgroundColor: '#fff',
        gap: 6,
    },
    sortButtonSelected: {
        borderColor: '#1768ac',
        backgroundColor: '#1768ac',
    },
    sortButtonText: {
        color: '#526579',
        fontSize: 12,
        fontWeight: '600',
    },
    sortButtonTextSelected: {
        color: '#fff',
    },
    radiusRow: {
        alignItems: 'center',
        gap: 6,
        paddingTop: 8,
    },
    radiusChip: {
        minHeight: 30,
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: '#aebbd0',
        borderRadius: 15,
        backgroundColor: '#fff',
    },
    radiusChipSelected: {
        borderColor: '#0275d8',
        backgroundColor: '#0275d8',
    },
    radiusChipText: {
        color: '#263445',
        fontSize: 12,
    },
    radiusChipTextSelected: {
        color: '#fff',
        fontWeight: '600',
    },
    disabledControl: {
        opacity: 0.45,
    },
    locationNotice: {
        marginTop: 6,
        color: '#68778a',
        fontSize: 11,
        lineHeight: 15,
    },
    filterActions: {
        minHeight: 18,
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 4,
    },
    resultCount: {
        color: '#374151',
        fontSize: 12,
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: 'rgb(227, 232, 238)'
    },
    viewItem: {
        width: '100%'
    },
    item: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: 'rgb(177, 200, 248)',
        padding: 15,
        marginVertical: 8,
        marginHorizontal: 15,
        borderRadius: 12
    },
    itemContent: {
        flex: 1,
        marginRight: 10
    },
    thumbnail: {
        width: 76,
        height: 76,
        marginRight: 12,
    },
    itemName: {
        fontSize: 18,
        fontWeight: 'bold',
        color: '#000'
    },
    itemData: {
        fontSize: 14,
        color: '#000'
    },
    itemDistance: {
        marginTop: 2,
        fontSize: 13,
        fontWeight: '700',
        color: '#1768ac',
    },
    detailLink: {
        marginTop: 5,
        fontSize: 13,
        fontWeight: '600',
        color: '#0275d8',
    },
    deleteButton: {
        width: 45,
        height: 45,
        justifyContent: 'center',
        alignItems: 'center',
        borderRadius: 8
    },
    viewButton: {
        flexDirection: 'row',
        alignItems: 'center'
    }
});
