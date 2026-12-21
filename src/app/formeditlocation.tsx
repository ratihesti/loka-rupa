import { database } from '@/config/firebaseConfig';
import { AuthRequired } from '@/components/auth-required';
import { useAuth } from '@/contexts/auth-context';
import { MuralPhotoDraftPicker } from '@/components/mural-photo-draft';
import {
    MuralPhotoCover,
    MuralPhotoGallery,
    useMuralPhotoCollection,
} from '@/components/mural-photo-gallery';
import { useMuralPhotoDraft } from '@/hooks/use-mural-photo-draft';
import { AppButton } from '@/components/ui/app-button';
import { Palette } from '@/constants/theme';
import { setMuralCover } from '@/utils/muralPhotos';
import { reverseGeocodeProvince } from '@/utils/cityGeocoding';
import { parseCoordinateString } from '@/utils/geo';
import * as Location from 'expo-location';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { get, ref, update } from 'firebase/database';
import { useEffect, useState } from 'react';

import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const asText = (value: unknown) =>
    typeof value === 'string' ? value : '';

const FormEditMural = () => {
    const router = useRouter();
    const params = useLocalSearchParams();
    const { user, initializing: authInitializing, error: authError } = useAuth();
    const muralId = Array.isArray(params.id) ? params.id[0] : params.id;
    const photoDraft = useMuralPhotoDraft();
    const photoCollection = useMuralPhotoCollection(muralId || '');

    const [loading, setLoading] = useState(true);
    const [locationLoading, setLocationLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [loadError, setLoadError] = useState('');
    const [name, setName] = useState('');
    const [artist, setArtist] = useState('');
    const [description, setDescription] = useState('');
    const [address, setAddress] = useState('');
    const [coordinates, setCoordinates] = useState('');
    const [originalCoordinates, setOriginalCoordinates] = useState('');
    const [accuracy, setAccuracy] = useState('');
    const [condition, setCondition] = useState('');
    const [imageUrl, setImageUrl] = useState('');
    const [selectedExistingCoverId, setSelectedExistingCoverId] = useState<string>();

    useEffect(() => {
        let isMounted = true;

        const loadMural = async () => {
            if (!user) {
                setLoading(false);
                return;
            }
            setLoading(true);
            if (!muralId) {
                setLoadError('ID mural tidak ditemukan.');
                setLoading(false);
                return;
            }

            try {
                const snapshot = await get(ref(database, `murals/${muralId}`));

                if (!isMounted) {
                    return;
                }

                if (!snapshot.exists()) {
                    setLoadError('Data mural tidak ditemukan.');
                    return;
                }

                const mural = snapshot.val() as Record<string, unknown>;
                setName(asText(mural.name));
                setArtist(asText(mural.artist));
                setDescription(asText(mural.description));
                setAddress(asText(mural.address));
                setCoordinates(asText(mural.coordinates));
                setOriginalCoordinates(asText(mural.coordinates));
                setAccuracy(asText(mural.accuracy));
                setCondition(asText(mural.condition));
                setImageUrl(asText(mural.imageUrl));
                setLoadError('');
            } catch (error) {
                console.error('Gagal mengambil data mural:', error);
                if (isMounted) {
                    setLoadError('Gagal memuat data mural. Periksa koneksi atau akses Firebase.');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };

        void loadMural();

        return () => {
            isMounted = false;
        };
    }, [muralId, user?.uid]);

    const getCoordinates = async () => {
        try {
            setLocationLoading(true);

            const isServicesEnabled = await Location.hasServicesEnabledAsync();
            if (!isServicesEnabled) {
                if (Platform.OS === 'android') {
                    try {
                        await Location.enableNetworkProviderAsync();
                    } catch {
                        Alert.alert(
                            'Layanan Lokasi Nonaktif',
                            'Silakan aktifkan GPS perangkat.'
                        );
                        return;
                    }
                } else {
                    Alert.alert(
                        'Layanan Lokasi Nonaktif',
                        'Silakan aktifkan layanan lokasi perangkat.'
                    );
                    return;
                }
            }

            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') {
                Alert.alert(
                    'Izin Ditolak',
                    'Aplikasi memerlukan izin untuk mengakses lokasi perangkat.'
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
                Alert.alert(
                    'Gagal Mendapatkan Lokasi',
                    'Pastikan GPS aktif dan coba kembali.'
                );
                return;
            }

            setCoordinates(
                `${currentLocation.coords.latitude},${currentLocation.coords.longitude}`
            );
            const gpsAccuracy = currentLocation.coords.accuracy;
            setAccuracy(gpsAccuracy != null ? `${gpsAccuracy.toFixed(1)} m` : '-');
        } catch (error) {
            console.error('Error saat mengambil koordinat:', error);
            Alert.alert(
                'Error Lokasi',
                error instanceof Error ? error.message : 'Gagal mengambil koordinat.'
            );
        } finally {
            setLocationLoading(false);
        }
    };

    const handleUpdate = async () => {
        if (!muralId) {
            Alert.alert('Error', 'ID mural tidak ditemukan.');
            return;
        }

        if (
            !name.trim() ||
            !artist.trim() ||
            !description.trim() ||
            !coordinates.trim() ||
            !condition.trim()
        ) {
            Alert.alert(
                'Data Belum Lengkap',
                'Silakan lengkapi seluruh data mural yang wajib diisi.'
            );
            return;
        }

        let muralSaved = false;
        try {
            setSaving(true);
            const coordinatesChanged = coordinates.trim() !== originalCoordinates.trim();
            let provinceFields: Record<string, string | null> = {};
            if (coordinatesChanged) {
                let province: Awaited<ReturnType<typeof reverseGeocodeProvince>> = null;
                const point = parseCoordinateString(coordinates.trim());
                if (point && Platform.OS !== 'web') {
                    try {
                        const permission = await Location.getForegroundPermissionsAsync();
                        if (permission.granted) {
                            province = await reverseGeocodeProvince(point);
                        }
                    } catch (error) {
                        console.warn('Gagal memperbarui metadata provinsi mural:', error);
                    }
                }
                provinceFields = province
                    ? { ...province, provinceGeocodingStatus: 'resolved' }
                    : {
                        province: null,
                        provinceGeocodingStatus: null,
                    };
            }
            await update(ref(database, `murals/${muralId}`), {
                name: name.trim(),
                artist: artist.trim(),
                description: description.trim(),
                address: address.trim(),
                coordinates: coordinates.trim(),
                accuracy: accuracy.trim(),
                condition: condition.trim(),
                ...provinceFields,
            });
            muralSaved = true;

            if (selectedExistingCoverId && !photoDraft.coverPhotoId) {
                await setMuralCover(muralId, selectedExistingCoverId);
            }

            const photoResult = photoDraft.photos.length > 0
                ? await photoDraft.savePhotos(muralId, photoDraft.coverPhotoId)
                : null;

            if (photoResult?.failed.length) {
                Alert.alert(
                    'Data mural diperbarui',
                    `Gagal menyimpan ${photoResult.failed.length} foto. Foto tetap tersedia di halaman ini untuk dicoba kembali.`
                );
                return;
            }

            const message = photoResult?.oversizedNames.length
                ? `Data mural diperbarui. ${photoResult.oversizedNames.length} foto dilewati karena tetap melebihi 250 KiB setelah kompresi.`
                : 'Data mural berhasil diperbarui.';
            Alert.alert('Berhasil', message, [
                { text: 'OK', onPress: () => router.back() },
            ]);
        } catch (error) {
            console.error('Gagal memperbarui data mural:', error);
            Alert.alert(
                muralSaved ? 'Data mural diperbarui' : 'Error',
                muralSaved
                    ? 'Data mural berhasil diperbarui, tetapi foto atau foto utama gagal disimpan. Silakan coba kembali.'
                    : 'Gagal memperbarui data mural.'
            );
        } finally {
            setSaving(false);
        }
    };

    if (authInitializing) {
        return (
            <SafeAreaProvider style={{ flex: 1, backgroundColor: Palette.offWhite }}>
                <SafeAreaView style={styles.stateContainer}>
                    <ActivityIndicator size="large" color={Palette.charcoal} />
                </SafeAreaView>
            </SafeAreaProvider>
        );
    }

    if (!user) {
        return (
            <SafeAreaProvider style={{ flex: 1, backgroundColor: Palette.offWhite }}>
                <SafeAreaView style={{ flex: 1 }}>
                    <Stack.Screen options={{ title: 'Edit Data Mural' }} />
                    <AuthRequired
                        returnTo={muralId
                            ? `/formeditlocation?id=${encodeURIComponent(muralId)}`
                            : '/(tabs)/lokasi'}
                        title="Masuk untuk mengedit mural"
                        description={authError || 'Akun diperlukan untuk menyimpan perubahan mural.'}
                    />
                </SafeAreaView>
            </SafeAreaProvider>
        );
    }

    return (
        <SafeAreaProvider style={{ flex: 1, backgroundColor: Palette.offWhite }}>
            <SafeAreaView style={{ flex: 1 }}>
                <Stack.Screen options={{ title: 'Edit Data Mural' }} />

                {loading ? (
                    <View style={styles.stateContainer}>
                        <ActivityIndicator size="large" color={Palette.charcoal} />
                    </View>
                ) : loadError ? (
                    <View style={styles.stateContainer}>
                        <Text>{loadError}</Text>
                    </View>
                ) : (
                    <ScrollView
                        contentContainerStyle={styles.scrollContent}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Text style={styles.sectionTitle}>Informasi Mural</Text>

                        <Text style={styles.inputTitle}>Nama Mural *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Masukkan nama mural"
                            value={name}
                            onChangeText={setName}
                        />

                        <Text style={styles.inputTitle}>Nama Seniman *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Masukkan nama seniman"
                            value={artist}
                            onChangeText={setArtist}
                        />

                        <Text style={styles.inputTitle}>Deskripsi *</Text>
                        <TextInput
                            style={styles.textInput}
                            placeholder="Jelaskan mural dan maknanya"
                            value={description}
                            onChangeText={setDescription}
                            multiline
                            numberOfLines={4}
                        />

                        <Text style={styles.sectionTitle}>Informasi Lokasi</Text>

                        <Text style={styles.inputTitle}>Alamat / Wilayah</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Masukkan alamat atau wilayah mural"
                            value={address}
                            onChangeText={setAddress}
                        />

                        <Text style={styles.inputTitle}>Koordinat *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Latitude, Longitude"
                            value={coordinates}
                            onChangeText={setCoordinates}
                        />

                        <Text style={styles.inputTitle}>Akurasi GPS</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Akurasi akan terisi otomatis"
                            value={accuracy}
                            editable={false}
                        />

                        <View style={styles.button}>
                            {locationLoading ? (
                                <ActivityIndicator size="small" color={Palette.charcoal} />
                            ) : (
                                <AppButton
                                    title="Ambil Lokasi GPS"
                                    icon="location-crosshairs"
                                    variant="secondary"
                                    onPress={() => void getCoordinates()}
                                />
                            )}
                        </View>

                        <Text style={styles.sectionTitle}>Kondisi Mural</Text>
                        <Text style={styles.inputTitle}>Kondisi *</Text>
                        <TextInput
                            style={styles.input}
                            placeholder="Contoh: Baik, Rusak, Memudar"
                            value={condition}
                            onChangeText={setCondition}
                        />

                        <Text style={styles.sectionTitle}>Foto Mural</Text>
                        <MuralPhotoCover
                            collection={photoCollection}
                            imageUrl={imageUrl}
                        />
                        <Text style={styles.inputTitle}>Foto yang sudah tersimpan</Text>
                        <MuralPhotoGallery
                            collection={photoCollection}
                            selectedCoverId={selectedExistingCoverId}
                            onSelectCover={photoId => {
                                setSelectedExistingCoverId(photoId);
                                photoDraft.setCoverPhotoId(null);
                            }}
                        />
                        <Text style={styles.inputTitle}>Tambahkan foto baru</Text>
                        <View style={styles.photoSection}>
                            <MuralPhotoDraftPicker
                                draft={photoDraft}
                                showCoverSelection
                                onCoverChange={() => setSelectedExistingCoverId(undefined)}
                            />
                        </View>

                        <View style={styles.button}>
                            {saving || photoDraft.isSaving ? (
                                <ActivityIndicator size="small" color={Palette.charcoal} />
                            ) : (
                                <AppButton
                                    title="Simpan Perubahan"
                                    onPress={() => void handleUpdate()}
                                    disabled={saving}
                                />
                            )}
                        </View>
                    </ScrollView>
                )}
            </SafeAreaView>
        </SafeAreaProvider>
    );
};

const styles = StyleSheet.create({
    scrollContent: {
        paddingHorizontal: 4,
        paddingBottom: 36,
    },
    stateContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
        backgroundColor: Palette.offWhite,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: '700',
        marginHorizontal: 12,
        marginTop: 22,
        marginBottom: 5,
        color: Palette.charcoal,
    },
    inputTitle: {
        marginLeft: 12,
        marginTop: 12,
        fontSize: 15,
        fontWeight: '600',
        color: Palette.charcoal,
    },
    input: {
        height: 48,
        marginHorizontal: 12,
        marginTop: 6,
        paddingHorizontal: 2,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderColor: Palette.border,
        backgroundColor: 'transparent',
        color: Palette.charcoal,
    },
    textInput: {
        paddingHorizontal: 2,
        paddingVertical: 10,
        marginHorizontal: 12,
        marginTop: 6,
        borderBottomWidth: StyleSheet.hairlineWidth,
        height: 100,
        textAlignVertical: 'top',
        borderColor: Palette.border,
        backgroundColor: 'transparent',
        color: Palette.charcoal,
    },
    button: {
        margin: 12,
    },
    photoSection: {
        marginHorizontal: 12,
        marginTop: 10,
    },
});

export default FormEditMural;
