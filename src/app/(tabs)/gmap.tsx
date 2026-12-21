import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { database } from '@/config/firebaseConfig';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type MapMarker = {
    id: string;
    name: string;
    artist: string;
    category: string;
    condition: string;
    address: string;
    imageUrl: string;
    latitude: number;
    longitude: number;
};

type FilterMenu = 'category' | 'condition' | null;
type FilterOption = { value: string; label: string };

const asText = (value: unknown) =>
    typeof value === 'string' ? value : '';

const normalize = (value: string) => value.trim().toLowerCase();

const parseCoordinates = (value: unknown) => {
    if (typeof value !== 'string') {
        return null;
    }

    const parts = value.split(',');
    if (parts.length !== 2 || parts.some(part => !part.trim())) {
        return null;
    }

    const latitude = Number(parts[0]);
    const longitude = Number(parts[1]);
    if (
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        return null;
    }

    return { latitude, longitude };
};

function getFilterOptions(
    markers: MapMarker[],
    field: 'category' | 'condition'
): FilterOption[] {
    const options = new Map<string, string>();
    markers.forEach(marker => {
        const label = marker[field].trim();
        const value = normalize(label);
        if (value && !options.has(value)) {
            options.set(value, label);
        }
    });
    return Array.from(options, ([value, label]) => ({ value, label }));
}

function FilterButton({
    label,
    active,
    expanded,
    onPress,
}: {
    label: string;
    active: boolean;
    expanded: boolean;
    onPress: () => void;
}) {
    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={onPress}
            style={[styles.filterButton, active && styles.filterButtonActive]}
        >
            <Text numberOfLines={1} style={[styles.filterButtonText, active && styles.filterButtonTextActive]}>
                {label}
            </Text>
            <FontAwesome6
                name={expanded ? 'chevron-up' : 'chevron-down'}
                size={11}
                iconStyle="solid"
                color={active ? '#1768ac' : '#64748b'}
            />
        </TouchableOpacity>
    );
}

export default function MapScreen() {
    const insets = useSafeAreaInsets();
    const mapRef = useRef<MapView | null>(null);
    const initialFitDone = useRef(false);
    const [markers, setMarkers] = useState<MapMarker[]>([]);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState('');
    const [retryCount, setRetryCount] = useState(0);
    const [mapReady, setMapReady] = useState(false);
    const [searchText, setSearchText] = useState('');
    const [searchFocused, setSearchFocused] = useState(false);
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
    const [selectedCondition, setSelectedCondition] = useState<string | null>(null);
    const [filterMenu, setFilterMenu] = useState<FilterMenu>(null);
    const [selectedMuralId, setSelectedMuralId] = useState<string | null>(null);
    const [locationLoading, setLocationLoading] = useState(false);

    useEffect(() => {
        setLoading(true);
        setLoadError('');
        const unsubscribe = onValue(
            ref(database, 'murals/'),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const parsedMarkers = data
                    ? Object.entries(data).flatMap(([id, value]): MapMarker[] => {
                        if (!value || typeof value !== 'object') {
                            return [];
                        }

                        const mural = value as Record<string, unknown>;
                        const coordinates = parseCoordinates(mural.coordinates);
                        if (!coordinates) {
                            return [];
                        }

                        return [{
                            id,
                            name: asText(mural.name) || 'Mural tanpa nama',
                            artist: asText(mural.artist),
                            category: asText(mural.category),
                            condition: asText(mural.condition),
                            address: asText(mural.address),
                            imageUrl: asText(mural.imageUrl),
                            ...coordinates,
                        }];
                    })
                    : [];

                setMarkers(parsedMarkers);
                setLoadError('');
                setLoading(false);
            },
            error => {
                console.error('Gagal mengambil data mural untuk peta:', error);
                setLoadError('Data mural gagal dimuat. Periksa koneksi atau akses Firebase.');
                setLoading(false);
            }
        );

        return () => unsubscribe();
    }, [retryCount]);

    const categoryOptions = useMemo(
        () => getFilterOptions(markers, 'category'),
        [markers]
    );
    const conditionOptions = useMemo(
        () => getFilterOptions(markers, 'condition'),
        [markers]
    );
    const filteredMarkers = useMemo(
        () => markers.filter(marker =>
            (!selectedCategory || normalize(marker.category) === selectedCategory) &&
            (!selectedCondition || normalize(marker.condition) === selectedCondition)
        ),
        [markers, selectedCategory, selectedCondition]
    );
    const searchQuery = normalize(searchText);
    const matchingMarkers = useMemo(
        () => filteredMarkers.filter(marker => normalize(marker.name).includes(searchQuery)),
        [filteredMarkers, searchQuery]
    );
    const visibleMarkers = searchQuery ? matchingMarkers : filteredMarkers;
    const selectedMarker = visibleMarkers.find(marker => marker.id === selectedMuralId) || null;
    const searchResults = searchQuery ? matchingMarkers.slice(0, 6) : [];
    const hasActiveFilters = Boolean(searchQuery || selectedCategory || selectedCondition);
    const activeOptions = filterMenu === 'category' ? categoryOptions : conditionOptions;
    const activeOptionValue = filterMenu === 'category'
        ? selectedCategory
        : selectedCondition;

    const fitMapToMarkers = useCallback((targetMarkers: MapMarker[]) => {
        if (!mapRef.current || targetMarkers.length === 0) {
            return;
        }

        if (targetMarkers.length === 1) {
            const [marker] = targetMarkers;
            mapRef.current.animateToRegion({
                latitude: marker.latitude,
                longitude: marker.longitude,
                latitudeDelta: 0.02,
                longitudeDelta: 0.02,
            }, 500);
            return;
        }

        mapRef.current.fitToCoordinates(
            targetMarkers.map(({ latitude, longitude }) => ({ latitude, longitude })),
            {
                edgePadding: { top: 190, right: 40, bottom: 170, left: 40 },
                animated: true,
            }
        );
    }, []);

    useEffect(() => {
        if (
            !mapReady ||
            loading ||
            loadError ||
            markers.length === 0 ||
            initialFitDone.current
        ) {
            return;
        }
        fitMapToMarkers(markers);
        initialFitDone.current = true;
    }, [fitMapToMarkers, loadError, loading, mapReady, markers]);

    useEffect(() => {
        if (
            selectedMuralId &&
            !visibleMarkers.some(marker => marker.id === selectedMuralId)
        ) {
            setSelectedMuralId(null);
        }
    }, [selectedMuralId, visibleMarkers]);

    const focusMarker = (marker: MapMarker) => {
        setSelectedMuralId(marker.id);
        setSearchFocused(false);
        setFilterMenu(null);
        Keyboard.dismiss();
        mapRef.current?.animateToRegion({
            latitude: marker.latitude,
            longitude: marker.longitude,
            latitudeDelta: 0.012,
            longitudeDelta: 0.012,
        }, 500);
    };

    const resetFilters = () => {
        setSearchText('');
        setSearchFocused(false);
        setSelectedCategory(null);
        setSelectedCondition(null);
        setFilterMenu(null);
        setSelectedMuralId(null);
        Keyboard.dismiss();
        fitMapToMarkers(markers);
    };

    const fitVisibleMarkers = () => {
        setSelectedMuralId(null);
        setSearchFocused(false);
        setFilterMenu(null);
        Keyboard.dismiss();
        fitMapToMarkers(visibleMarkers);
    };

    const handleLocateUser = async () => {
        try {
            setLocationLoading(true);
            const servicesEnabled = await Location.hasServicesEnabledAsync();
            if (!servicesEnabled) {
                if (Platform.OS === 'android') {
                    try {
                        await Location.enableNetworkProviderAsync();
                    } catch {
                        Alert.alert('Lokasi Nonaktif', 'Silakan aktifkan layanan lokasi perangkat.');
                        return;
                    }
                } else {
                    Alert.alert('Lokasi Nonaktif', 'Silakan aktifkan layanan lokasi perangkat.');
                    return;
                }
            }

            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(
                    'Izin Lokasi Ditolak',
                    'Izinkan akses lokasi saat aplikasi digunakan untuk menuju posisi Anda.'
                );
                return;
            }

            let currentLocation: Location.LocationObject | null = null;
            try {
                currentLocation = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                });
            } catch (error) {
                console.warn('Mencoba menggunakan lokasi terakhir:', error);
                currentLocation = await Location.getLastKnownPositionAsync({});
            }

            if (!currentLocation) {
                Alert.alert('Lokasi Tidak Tersedia', 'Pastikan GPS aktif lalu coba kembali.');
                return;
            }

            setSelectedMuralId(null);
            mapRef.current?.animateToRegion({
                latitude: currentLocation.coords.latitude,
                longitude: currentLocation.coords.longitude,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
            }, 500);
        } catch (error) {
            console.error('Gagal mendapatkan lokasi pengguna:', error);
            Alert.alert(
                'Gagal Mendapatkan Lokasi',
                error instanceof Error ? error.message : 'Silakan coba kembali.'
            );
        } finally {
            setLocationLoading(false);
        }
    };

    const selectFilterOption = (value: string | null) => {
        if (filterMenu === 'category') {
            setSelectedCategory(value);
        } else if (filterMenu === 'condition') {
            setSelectedCondition(value);
        }
        setFilterMenu(null);
    };

    const openMuralDetail = (muralId: string) => {
        router.push({
            pathname: '/muraldetail',
            params: { id: muralId },
        });
    };

    return (
        <View style={styles.container}>
            <MapView
                ref={mapRef}
                style={StyleSheet.absoluteFill}
                initialRegion={{
                    latitude: -7.7956,
                    longitude: 110.3695,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.01,
                }}
                onMapReady={() => setMapReady(true)}
                onPress={() => {
                    setSearchFocused(false);
                    setFilterMenu(null);
                    Keyboard.dismiss();
                }}
                zoomControlEnabled
                toolbarEnabled={false}
                showsMyLocationButton={false}
            >
                {visibleMarkers.map(marker => (
                    <Marker
                        key={marker.id}
                        coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
                        pinColor={marker.id === selectedMuralId ? '#ef6b3b' : '#1768ac'}
                        tracksViewChanges={false}
                        onPress={() => focusMarker(marker)}
                    />
                ))}
            </MapView>

            <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
                <View
                    style={[styles.topPanel, { top: insets.top + 10 }]}
                    pointerEvents="box-none"
                >
                    <View style={styles.heading}>
                        <View style={styles.headingIcon}>
                            <FontAwesome6 name="map-location-dot" size={17} iconStyle="solid" color="#fff" />
                        </View>
                        <View style={styles.headingText}>
                            <Text style={styles.headingTitle}>Peta Mural</Text>
                            <Text style={styles.headingSubtitle}>Jelajahi mural di sekitar Indonesia</Text>
                        </View>
                        <Text style={styles.markerCount}>{visibleMarkers.length}</Text>
                    </View>

                    <View style={styles.searchBox}>
                        <FontAwesome6 name="magnifying-glass" size={15} iconStyle="solid" color="#64748b" />
                        <TextInput
                            accessibilityLabel="Cari nama mural di peta"
                            value={searchText}
                            onChangeText={setSearchText}
                            onFocus={() => setSearchFocused(true)}
                            onSubmitEditing={() => {
                                if (searchResults[0]) {
                                    focusMarker(searchResults[0]);
                                }
                            }}
                            placeholder="Cari nama mural"
                            placeholderTextColor="#8491a3"
                            autoCapitalize="none"
                            returnKeyType="search"
                            style={styles.searchInput}
                        />
                        {searchText ? (
                            <TouchableOpacity
                                accessibilityRole="button"
                                accessibilityLabel="Hapus pencarian"
                                onPress={() => {
                                    setSearchText('');
                                    setSearchFocused(false);
                                    Keyboard.dismiss();
                                }}
                                style={styles.searchClear}
                            >
                                <FontAwesome6 name="xmark" size={14} iconStyle="solid" color="#64748b" />
                            </TouchableOpacity>
                        ) : null}
                    </View>

                    <View style={styles.filterRow}>
                        <FilterButton
                            label={selectedCategory
                                ? categoryOptions.find(option => option.value === selectedCategory)?.label || 'Kategori'
                                : 'Kategori'}
                            active={Boolean(selectedCategory)}
                            expanded={filterMenu === 'category'}
                            onPress={() => {
                                setSearchFocused(false);
                                setFilterMenu(current => current === 'category' ? null : 'category');
                            }}
                        />
                        <FilterButton
                            label={selectedCondition
                                ? conditionOptions.find(option => option.value === selectedCondition)?.label || 'Kondisi'
                                : 'Kondisi'}
                            active={Boolean(selectedCondition)}
                            expanded={filterMenu === 'condition'}
                            onPress={() => {
                                setSearchFocused(false);
                                setFilterMenu(current => current === 'condition' ? null : 'condition');
                            }}
                        />
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Reset pencarian dan filter"
                            disabled={!hasActiveFilters}
                            onPress={resetFilters}
                            style={[styles.resetButton, !hasActiveFilters && styles.disabledControl]}
                        >
                            <FontAwesome6 name="arrow-rotate-left" size={14} iconStyle="solid" color="#526579" />
                        </TouchableOpacity>
                    </View>

                    {filterMenu ? (
                        <ScrollView
                            horizontal
                            keyboardShouldPersistTaps="handled"
                            showsHorizontalScrollIndicator={false}
                            contentContainerStyle={styles.optionList}
                        >
                            <TouchableOpacity
                                accessibilityRole="button"
                                onPress={() => selectFilterOption(null)}
                                style={[
                                    styles.optionChip,
                                    !activeOptionValue && styles.optionChipActive,
                                ]}
                            >
                                <Text style={[
                                    styles.optionText,
                                    !activeOptionValue && styles.optionTextActive,
                                ]}>
                                    Semua {filterMenu === 'category' ? 'kategori' : 'kondisi'}
                                </Text>
                            </TouchableOpacity>
                            {activeOptions.map(option => (
                                <TouchableOpacity
                                    key={option.value}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: activeOptionValue === option.value }}
                                    onPress={() => selectFilterOption(option.value)}
                                    style={[
                                        styles.optionChip,
                                        activeOptionValue === option.value && styles.optionChipActive,
                                    ]}
                                >
                                    <Text
                                        numberOfLines={1}
                                        style={[
                                            styles.optionText,
                                            activeOptionValue === option.value && styles.optionTextActive,
                                        ]}
                                    >
                                        {option.label}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </ScrollView>
                    ) : null}

                    {searchFocused && searchQuery ? (
                        <View style={styles.searchResults}>
                            {searchResults.length > 0 ? searchResults.map(marker => (
                                <TouchableOpacity
                                    key={marker.id}
                                    accessibilityRole="button"
                                    onPress={() => focusMarker(marker)}
                                    style={styles.searchResult}
                                >
                                    <View style={styles.searchResultIcon}>
                                        <FontAwesome6 name="location-dot" size={13} iconStyle="solid" color="#1768ac" />
                                    </View>
                                    <View style={styles.searchResultText}>
                                        <Text numberOfLines={1} style={styles.searchResultName}>{marker.name}</Text>
                                        <Text numberOfLines={1} style={styles.searchResultMeta}>
                                            {[marker.category, marker.address].filter(Boolean).join(' · ') || 'Mural'}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            )) : (
                                <Text style={styles.searchEmpty}>Mural tidak ditemukan.</Text>
                            )}
                        </View>
                    ) : null}
                </View>

                {loading ? (
                    <View style={[styles.statusBanner, { top: insets.top + 178 }]}>
                        <ActivityIndicator size="small" color="#1768ac" />
                        <Text style={styles.statusText}>Memuat mural...</Text>
                    </View>
                ) : loadError ? (
                    <View style={[styles.errorBanner, { top: insets.top + 178 }]}>
                        <Text style={styles.errorText}>{loadError}</Text>
                        <TouchableOpacity
                            accessibilityRole="button"
                            onPress={() => setRetryCount(count => count + 1)}
                            style={styles.retryButton}
                        >
                            <Text style={styles.retryText}>Coba lagi</Text>
                        </TouchableOpacity>
                    </View>
                ) : visibleMarkers.length === 0 ? (
                    <View style={styles.emptyState}>
                        <FontAwesome6 name="map-location-dot" size={20} iconStyle="solid" color="#1768ac" />
                        <Text style={styles.emptyTitle}>
                            {markers.length === 0
                                ? 'Belum ada mural berkoordinat valid'
                                : 'Tidak ada mural yang cocok'}
                        </Text>
                        <Text style={styles.emptyText}>
                            {markers.length === 0
                                ? 'Mural dengan koordinat valid akan muncul di peta.'
                                : 'Ubah pencarian atau filter untuk melihat mural lain.'}
                        </Text>
                    </View>
                ) : null}

                <View style={[
                    styles.mapActions,
                    { bottom: selectedMarker ? 158 : 20 + insets.bottom },
                ]}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Kembali ke lokasi saya"
                        disabled={locationLoading}
                        onPress={() => void handleLocateUser()}
                        style={styles.mapActionButton}
                    >
                        {locationLoading ? (
                            <ActivityIndicator size="small" color="#1768ac" />
                        ) : (
                            <FontAwesome6 name="location-crosshairs" size={19} iconStyle="solid" color="#1768ac" />
                        )}
                    </TouchableOpacity>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Tampilkan semua marker yang sedang difilter"
                        disabled={visibleMarkers.length === 0}
                        onPress={fitVisibleMarkers}
                        style={[
                            styles.mapActionButton,
                            visibleMarkers.length === 0 && styles.disabledControl,
                        ]}
                    >
                        <FontAwesome6 name="expand" size={17} iconStyle="solid" color="#1768ac" />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Tambah mural"
                    onPress={() => router.push('/(tabs)/forminputlocation')}
                    style={[
                        styles.addButton,
                        { bottom: selectedMarker ? 158 : 20 + insets.bottom },
                    ]}
                >
                    <FontAwesome6 name="plus" size={20} iconStyle="solid" color="#fff" />
                </TouchableOpacity>

                {selectedMarker ? (
                    <View style={[styles.markerCard, { bottom: 12 + insets.bottom }]}>
                        <MuralCoverThumbnail
                            muralId={selectedMarker.id}
                            imageUrl={selectedMarker.imageUrl}
                            style={styles.markerThumbnail}
                        />
                        <View style={styles.markerInfo}>
                            <Text numberOfLines={1} style={styles.markerName}>{selectedMarker.name}</Text>
                            <Text numberOfLines={1} style={styles.markerMeta}>
                                {[selectedMarker.category, selectedMarker.condition].filter(Boolean).join(' · ') || 'Kategori/kondisi belum tersedia'}
                            </Text>
                            {selectedMarker.address ? (
                                <Text numberOfLines={1} style={styles.markerAddress}>
                                    {selectedMarker.address}
                                </Text>
                            ) : null}
                            {selectedMarker.artist ? (
                                <Text numberOfLines={1} style={styles.markerArtist}>
                                    Seniman: {selectedMarker.artist}
                                </Text>
                            ) : null}
                            <TouchableOpacity
                                accessibilityRole="button"
                                onPress={() => openMuralDetail(selectedMarker.id)}
                                style={styles.detailButton}
                            >
                                <Text style={styles.detailButtonText}>Lihat detail</Text>
                                <FontAwesome6 name="arrow-up-right-from-square" size={11} iconStyle="solid" color="#1768ac" />
                            </TouchableOpacity>
                        </View>
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Tutup informasi mural"
                            onPress={() => setSelectedMuralId(null)}
                            style={styles.closeCardButton}
                        >
                            <FontAwesome6 name="xmark" size={13} iconStyle="solid" color="#526579" />
                        </TouchableOpacity>
                    </View>
                ) : null}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#e3e8ee',
    },
    topPanel: {
        position: 'absolute',
        left: 12,
        right: 12,
        padding: 12,
        borderRadius: 16,
        backgroundColor: 'rgba(255,255,255,0.97)',
        elevation: 5,
        shadowColor: '#102a43',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.14,
        shadowRadius: 8,
    },
    heading: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
    },
    headingIcon: {
        width: 34,
        height: 34,
        marginRight: 9,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 10,
        backgroundColor: '#1768ac',
    },
    headingText: {
        flex: 1,
    },
    headingTitle: {
        color: '#1e293b',
        fontSize: 16,
        fontWeight: '700',
    },
    headingSubtitle: {
        marginTop: 1,
        color: '#718096',
        fontSize: 11,
    },
    markerCount: {
        minWidth: 29,
        paddingHorizontal: 8,
        paddingVertical: 5,
        overflow: 'hidden',
        borderRadius: 10,
        backgroundColor: '#e8f2fb',
        color: '#1768ac',
        textAlign: 'center',
        fontSize: 12,
        fontWeight: '700',
    },
    searchBox: {
        height: 44,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 11,
        borderWidth: 1,
        borderColor: '#e1e7ee',
        borderRadius: 11,
        backgroundColor: '#f8fafc',
        gap: 8,
    },
    searchInput: {
        flex: 1,
        height: '100%',
        paddingVertical: 0,
        color: '#263445',
        fontSize: 14,
    },
    searchClear: {
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    filterRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 9,
    },
    filterButton: {
        flex: 1,
        minWidth: 0,
        height: 34,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 10,
        borderWidth: 1,
        borderColor: '#e1e7ee',
        borderRadius: 9,
        backgroundColor: '#fff',
        gap: 6,
    },
    filterButtonActive: {
        borderColor: '#a9cbea',
        backgroundColor: '#f0f7fd',
    },
    filterButtonText: {
        flex: 1,
        color: '#526579',
        fontSize: 12,
        fontWeight: '600',
    },
    filterButtonTextActive: {
        color: '#1768ac',
    },
    resetButton: {
        width: 36,
        height: 34,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: '#e1e7ee',
        borderRadius: 9,
        backgroundColor: '#fff',
    },
    disabledControl: {
        opacity: 0.45,
    },
    optionList: {
        alignItems: 'center',
        gap: 7,
        paddingTop: 9,
    },
    optionChip: {
        maxWidth: 190,
        paddingHorizontal: 11,
        paddingVertical: 7,
        borderWidth: 1,
        borderColor: '#e1e7ee',
        borderRadius: 16,
        backgroundColor: '#fff',
    },
    optionChipActive: {
        borderColor: '#1768ac',
        backgroundColor: '#e8f2fb',
    },
    optionText: {
        color: '#526579',
        fontSize: 12,
        fontWeight: '500',
    },
    optionTextActive: {
        color: '#1768ac',
        fontWeight: '700',
    },
    searchResults: {
        maxHeight: 220,
        marginTop: 8,
        borderTopWidth: 1,
        borderTopColor: '#edf1f5',
    },
    searchResult: {
        minHeight: 48,
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 7,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#edf1f5',
        gap: 9,
    },
    searchResultIcon: {
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 9,
        backgroundColor: '#e8f2fb',
    },
    searchResultText: {
        flex: 1,
    },
    searchResultName: {
        color: '#263445',
        fontSize: 13,
        fontWeight: '600',
    },
    searchResultMeta: {
        marginTop: 2,
        color: '#718096',
        fontSize: 11,
    },
    searchEmpty: {
        paddingVertical: 12,
        color: '#718096',
        textAlign: 'center',
        fontSize: 12,
    },
    statusBanner: {
        position: 'absolute',
        left: 16,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 9,
        borderRadius: 10,
        backgroundColor: '#fff',
        gap: 8,
        elevation: 3,
    },
    statusText: {
        color: '#526579',
        fontSize: 12,
    },
    errorBanner: {
        position: 'absolute',
        left: 12,
        right: 12,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        borderRadius: 11,
        backgroundColor: '#fff1f0',
        gap: 8,
        elevation: 3,
    },
    errorText: {
        flex: 1,
        color: '#9f2d27',
        fontSize: 12,
    },
    retryButton: {
        paddingHorizontal: 9,
        paddingVertical: 6,
        borderRadius: 7,
        backgroundColor: '#fff',
    },
    retryText: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '700',
    },
    emptyState: {
        position: 'absolute',
        top: '48%',
        left: 26,
        right: 26,
        alignItems: 'center',
        padding: 18,
        borderRadius: 14,
        backgroundColor: 'rgba(255,255,255,0.96)',
        elevation: 3,
    },
    emptyTitle: {
        marginTop: 7,
        color: '#263445',
        textAlign: 'center',
        fontSize: 14,
        fontWeight: '700',
    },
    emptyText: {
        marginTop: 4,
        color: '#718096',
        textAlign: 'center',
        fontSize: 12,
        lineHeight: 17,
    },
    mapActions: {
        position: 'absolute',
        right: 14,
        gap: 9,
    },
    mapActionButton: {
        width: 46,
        height: 46,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 14,
        backgroundColor: '#fff',
        elevation: 5,
        shadowColor: '#102a43',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.16,
        shadowRadius: 5,
    },
    addButton: {
        position: 'absolute',
        left: 16,
        width: 52,
        height: 52,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 18,
        backgroundColor: '#1768ac',
        elevation: 6,
        shadowColor: '#102a43',
        shadowOffset: { width: 0, height: 3 },
        shadowOpacity: 0.2,
        shadowRadius: 5,
    },
    markerCard: {
        position: 'absolute',
        left: 12,
        right: 12,
        minHeight: 126,
        flexDirection: 'row',
        alignItems: 'center',
        padding: 11,
        paddingRight: 30,
        borderRadius: 16,
        backgroundColor: '#fff',
        elevation: 7,
        shadowColor: '#102a43',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.18,
        shadowRadius: 8,
    },
    markerThumbnail: {
        width: 82,
        height: 96,
        borderRadius: 11,
        flexShrink: 0,
    },
    markerInfo: {
        flex: 1,
        minWidth: 0,
        justifyContent: 'center',
        paddingLeft: 11,
    },
    markerName: {
        color: '#1e293b',
        fontSize: 15,
        fontWeight: '700',
    },
    markerMeta: {
        marginTop: 4,
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '600',
    },
    markerAddress: {
        marginTop: 4,
        color: '#64748b',
        fontSize: 11,
    },
    markerArtist: {
        marginTop: 3,
        color: '#64748b',
        fontSize: 11,
    },
    detailButton: {
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 5,
        gap: 5,
    },
    detailButtonText: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '700',
    },
    closeCardButton: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 26,
        height: 26,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 13,
        backgroundColor: '#f1f5f9',
    },
});
