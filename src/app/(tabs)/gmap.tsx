import { MuralCoverThumbnail } from '@/components/mural-photo-gallery';
import { database } from '@/config/firebaseConfig';
import { useForegroundLocation } from '@/hooks/use-foreground-location';
import { calculateDistanceMeters, formatDistance, parseCoordinateString } from '@/utils/geo';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { router } from 'expo-router';
import { onValue, ref } from 'firebase/database';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Keyboard,
    Linking,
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

type FilterMenu = 'category' | 'condition' | 'radius' | null;
type FilterOption = { value: string; label: string };
type MapMarkerWithDistance = MapMarker & { distanceMeters: number | null };

const asText = (value: unknown) =>
    typeof value === 'string' ? value : '';

const normalize = (value: string) => value.trim().toLowerCase();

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
    const {
        location: userLocation,
        permissionGranted: locationPermissionGranted,
        loading: locationLoading,
        error: locationError,
        requestLocation,
    } = useForegroundLocation();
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
    const [selectedRadius, setSelectedRadius] = useState<number | null>(null);
    const [filterMenu, setFilterMenu] = useState<FilterMenu>(null);
    const [selectedMuralId, setSelectedMuralId] = useState<string | null>(null);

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
                        const coordinates = parseCoordinateString(mural.coordinates);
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

    const markersWithDistance = useMemo(
        () => markers.map(marker => ({
            ...marker,
            distanceMeters: userLocation
                ? calculateDistanceMeters(userLocation, marker)
                : null,
        })),
        [markers, userLocation]
    );
    const categoryOptions = useMemo(
        () => getFilterOptions(markers, 'category'),
        [markers]
    );
    const conditionOptions = useMemo(
        () => getFilterOptions(markers, 'condition'),
        [markers]
    );
    const radiusOptions: FilterOption[] = [
        { value: 'all', label: 'Semua jarak' },
        { value: '1', label: '1 km' },
        { value: '5', label: '5 km' },
        { value: '10', label: '10 km' },
    ];
    const filteredMarkers = useMemo(
        () => markersWithDistance.filter(marker =>
            (!selectedCategory || normalize(marker.category) === selectedCategory) &&
            (!selectedCondition || normalize(marker.condition) === selectedCondition) &&
            (
                selectedRadius === null ||
                (
                    marker.distanceMeters !== null &&
                    marker.distanceMeters <= selectedRadius * 1000
                )
            )
        ),
        [markersWithDistance, selectedCategory, selectedCondition, selectedRadius]
    );
    const searchQuery = normalize(searchText);
    const matchingMarkers = useMemo(
        () => searchQuery
            ? filteredMarkers
            .filter(marker => normalize(marker.name).includes(searchQuery))
            .sort((first, second) => {
                if (first.distanceMeters !== null && second.distanceMeters !== null) {
                    return first.distanceMeters - second.distanceMeters;
                }
                return first.name.localeCompare(second.name);
            })
            : [],
        [filteredMarkers, searchQuery]
    );
    const visibleMarkers = searchQuery ? matchingMarkers : filteredMarkers;
    const selectedMarker = visibleMarkers.find(marker => marker.id === selectedMuralId) || null;
    const searchResults = searchQuery ? matchingMarkers.slice(0, 6) : [];
    const hasActiveFilters = Boolean(
        searchQuery || selectedCategory || selectedCondition || selectedRadius !== null
    );
    const activeOptions = filterMenu === 'category'
        ? categoryOptions
        : filterMenu === 'condition'
            ? conditionOptions
            : radiusOptions;
    const activeOptionValue = filterMenu === 'category'
        ? selectedCategory
        : filterMenu === 'condition'
            ? selectedCondition
            : selectedRadius === null
                ? 'all'
                : `${selectedRadius}`;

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
        setSelectedRadius(null);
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
        const currentLocation = await requestLocation();
        if (currentLocation) {
            setSelectedMuralId(null);
            mapRef.current?.animateToRegion({
                latitude: currentLocation.latitude,
                longitude: currentLocation.longitude,
                latitudeDelta: 0.012,
                longitudeDelta: 0.012,
            }, 500);
        }
    };

    const selectFilterOption = (value: string | null) => {
        if (filterMenu === 'category') {
            setSelectedCategory(value);
        } else if (filterMenu === 'condition') {
            setSelectedCondition(value);
        } else if (filterMenu === 'radius') {
            setSelectedRadius(value === null || value === 'all' ? null : Number(value));
        }
        setFilterMenu(null);
    };

    const openMuralDetail = (muralId: string) => {
        router.push({
            pathname: '/muraldetail',
            params: { id: muralId },
        });
    };

    const openDirections = async (marker: MapMarker) => {
        const destination = `${marker.latitude},${marker.longitude}`;
        const browserUrl = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;

        if (Platform.OS === 'android') {
            try {
                await Linking.openURL(`google.navigation:q=${destination}`);
                return;
            } catch (error) {
                console.warn('Google Maps app tidak tersedia, membuka URL Maps:', error);
            }
        }

        try {
            await Linking.openURL(browserUrl);
        } catch (error) {
            console.error('Gagal membuka navigasi Google Maps:', error);
            Alert.alert('Navigasi Tidak Tersedia', 'Tidak dapat membuka Google Maps atau browser.');
        }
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
                showsCompass
                showsUserLocation={locationPermissionGranted}
            >
                {visibleMarkers.map(marker => (
                    <Marker
                        key={marker.id}
                        coordinate={{ latitude: marker.latitude, longitude: marker.longitude }}
                        pinColor={marker.id === selectedMuralId ? '#9a3412' : '#d65a31'}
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
                        <TouchableOpacity
                            accessibilityRole="button"
                            accessibilityLabel="Tambah mural"
                            onPress={() => router.push('/(tabs)/forminputlocation')}
                            style={styles.addHeaderButton}
                        >
                            <FontAwesome6 name="plus" size={16} iconStyle="solid" color="#fff" />
                        </TouchableOpacity>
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
                        <FilterButton
                            label={selectedRadius === null ? 'Radius' : `${selectedRadius} km`}
                            active={selectedRadius !== null}
                            expanded={filterMenu === 'radius'}
                            onPress={() => {
                                setSearchFocused(false);
                                setFilterMenu(current => current === 'radius' ? null : 'radius');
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

                    {filterMenu === 'radius' && !userLocation ? (
                        <View style={styles.locationRequired}>
                            <Text style={styles.locationRequiredText}>
                                Aktifkan lokasi untuk jarak dan filter radius.
                            </Text>
                            <TouchableOpacity
                                accessibilityRole="button"
                                disabled={locationLoading}
                                onPress={() => void handleLocateUser()}
                                style={styles.locationRequiredButton}
                            >
                                {locationLoading ? (
                                    <ActivityIndicator size="small" color="#1768ac" />
                                ) : (
                                    <Text style={styles.locationRequiredButtonText}>Aktifkan GPS</Text>
                                )}
                            </TouchableOpacity>
                        </View>
                    ) : filterMenu ? (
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
                                    (activeOptionValue === null || activeOptionValue === 'all') &&
                                        styles.optionChipActive,
                                ]}
                            >
                                <Text style={[
                                    styles.optionText,
                                    (activeOptionValue === null || activeOptionValue === 'all') &&
                                        styles.optionTextActive,
                                ]}>
                                    {filterMenu === 'radius'
                                        ? 'Semua jarak'
                                        : `Semua ${filterMenu === 'category' ? 'kategori' : 'kondisi'}`}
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

                    {filterMenu !== 'radius' ? (
                        <View style={styles.locationHint}>
                            <FontAwesome6
                                name="location-crosshairs"
                                size={12}
                                iconStyle="solid"
                                color={userLocation ? '#1768ac' : '#718096'}
                            />
                            <Text numberOfLines={2} style={styles.locationHintText}>
                                {userLocation
                                    ? 'Titik biru menunjukkan posisi Anda; pin jingga menandai mural.'
                                    : locationError || 'Aktifkan lokasi untuk melihat jarak dan memakai radius.'}
                            </Text>
                            {!userLocation ? (
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    accessibilityLabel="Perbarui lokasi pengguna"
                                    disabled={locationLoading}
                                    onPress={() => void handleLocateUser()}
                                    style={styles.locationHintButton}
                                >
                                    {locationLoading ? (
                                        <ActivityIndicator size="small" color="#1768ac" />
                                    ) : (
                                        <Text style={styles.locationHintButtonText}>Lokasi</Text>
                                    )}
                                </TouchableOpacity>
                            ) : null}
                        </View>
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
                                            {[
                                                marker.category,
                                                marker.address,
                                                formatDistance(marker.distanceMeters),
                                            ].filter(Boolean).join(' · ') || 'Mural'}
                                        </Text>
                                    </View>
                                </TouchableOpacity>
                            )) : (
                                <Text style={styles.searchEmpty}>Mural tidak ditemukan.</Text>
                            )}
                        </View>
                    ) : null}
                    {loading ? (
                        <View style={styles.statusBanner}>
                            <ActivityIndicator size="small" color="#1768ac" />
                            <Text style={styles.statusText}>Memuat mural...</Text>
                        </View>
                    ) : loadError ? (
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
                </View>

                {!loading && !loadError && visibleMarkers.length === 0 ? (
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
                    { bottom: selectedMarker ? 164 : 18 + insets.bottom },
                ]}>
                    <TouchableOpacity
                        accessibilityRole="button"
                        accessibilityLabel="Perbarui dan pusatkan lokasi saya"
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

                {selectedMarker ? (
                    <View style={[styles.markerCard, { bottom: 10 + insets.bottom }]}>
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
                            {selectedMarker.distanceMeters !== null ? (
                                <Text style={styles.markerDistance}>
                                    Jarak: {formatDistance(selectedMarker.distanceMeters)}
                                </Text>
                            ) : null}
                            <View style={styles.markerActions}>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    onPress={() => openMuralDetail(selectedMarker.id)}
                                    style={styles.detailButton}
                                >
                                    <Text style={styles.detailButtonText}>Detail</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    onPress={() => void openDirections(selectedMarker)}
                                    style={styles.navigationButton}
                                >
                                    <FontAwesome6 name="turn-up" size={11} iconStyle="solid" color="#fff" />
                                    <Text style={styles.navigationButtonText}>Navigasi</Text>
                                </TouchableOpacity>
                            </View>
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
    addHeaderButton: {
        width: 34,
        height: 34,
        marginLeft: 8,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 11,
        backgroundColor: '#1768ac',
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
    locationRequired: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingTop: 10,
        gap: 8,
    },
    locationRequiredText: {
        flex: 1,
        color: '#718096',
        fontSize: 12,
    },
    locationRequiredButton: {
        minHeight: 32,
        minWidth: 82,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderRadius: 9,
        backgroundColor: '#e8f2fb',
    },
    locationRequiredButtonText: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '700',
    },
    locationHint: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
        gap: 7,
    },
    locationHintText: {
        flex: 1,
        color: '#718096',
        fontSize: 11,
    },
    locationHintButton: {
        minWidth: 48,
        minHeight: 28,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        backgroundColor: '#e8f2fb',
    },
    locationHintButtonText: {
        color: '#1768ac',
        fontSize: 11,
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
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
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
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 8,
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
        left: 14,
        gap: 9,
    },
    mapActionButton: {
        width: 44,
        height: 44,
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
    markerCard: {
        position: 'absolute',
        left: 12,
        right: 12,
        minHeight: 150,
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
        height: 112,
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
    markerDistance: {
        marginTop: 3,
        color: '#526579',
        fontSize: 11,
        fontWeight: '600',
    },
    markerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        marginTop: 6,
        gap: 8,
    },
    detailButton: {
        minHeight: 30,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 11,
        borderWidth: 1,
        borderColor: '#c9dced',
        borderRadius: 9,
        backgroundColor: '#f5f9fd',
    },
    detailButtonText: {
        color: '#1768ac',
        fontSize: 12,
        fontWeight: '700',
    },
    navigationButton: {
        minHeight: 30,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 10,
        borderRadius: 9,
        backgroundColor: '#1768ac',
        gap: 5,
    },
    navigationButtonText: {
        color: '#fff',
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
