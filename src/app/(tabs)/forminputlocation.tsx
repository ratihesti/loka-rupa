
import { MuralPhotoDraftPicker } from '@/components/mural-photo-draft';
import { AuthRequired } from '@/components/auth-required';
import { database } from '@/config/firebaseConfig';
import { useAuth } from '@/contexts/auth-context';
import { useMuralPhotoDraft } from '@/hooks/use-mural-photo-draft';
import { AppButton } from '@/components/ui/app-button';
import { Palette } from '@/constants/theme';
import { reverseGeocodeProvince } from '@/utils/cityGeocoding';
import { parseCoordinateString } from '@/utils/geo';
import * as Location from 'expo-location';
import { Stack } from 'expo-router';
import { push, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const App = () => {
    const { user, initializing: authInitializing, error: authError } = useAuth();
    const [name, setName] = useState('');
    const [artist, setArtist] = useState('');
    const [description, setDescription] = useState('');
    const [address, setAddress] = useState('');
    const [coordinates, setCoordinates] = useState('');
    const [accuracy, setAccuracy] = useState('');
    const [condition, setCondition] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [pendingMuralId, setPendingMuralId] = useState<string | null>(null);
    const photoDraft = useMuralPhotoDraft();

    useEffect(() => {
        if (pendingMuralId && photoDraft.photos.length === 0) {
            setPendingMuralId(null);
        }
    }, [pendingMuralId, photoDraft.photos.length]);

    // Mengambil koordinat GPS
    const getCoordinates = async () => {
        try {
            setLoading(true);

            const isServicesEnabled =
                await Location.hasServicesEnabledAsync();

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

            const { status } =
                await Location.requestForegroundPermissionsAsync();

            if (status !== 'granted') {
                Alert.alert(
                    'Izin Ditolak',
                    'Aplikasi memerlukan izin untuk mengakses lokasi.'
                );
                return;
            }

            let currentLocation: Location.LocationObject | null = null;

            try {
                currentLocation = await Location.getCurrentPositionAsync({
                    accuracy: Location.Accuracy.Balanced,
                });
            } catch (posError) {
                console.warn('Mencoba menggunakan lokasi terakhir:', posError);
                currentLocation =
                    await Location.getLastKnownPositionAsync({});
            }

            if (!currentLocation) {
                Alert.alert(
                    'Gagal Mendapatkan Lokasi',
                    'Pastikan GPS aktif dan coba kembali.'
                );
                return;
            }

            const coords =
                `${currentLocation.coords.latitude},${currentLocation.coords.longitude}`;

            setCoordinates(coords);

            const gpsAccuracy = currentLocation.coords.accuracy;

            setAccuracy(
                gpsAccuracy != null
                    ? `${gpsAccuracy.toFixed(1)} m`
                    : '-'
            );

        } catch (error: any) {
            console.error('Error lokasi:', error);

            Alert.alert(
                'Error Lokasi',
                error?.message || 'Gagal mengambil koordinat.'
            );
        } finally {
            setLoading(false);
        }
    };

    // Menyimpan data mural
    const saveMural = async () => {
        if (!user) {
            Alert.alert('Login diperlukan', 'Masuk ke akun sebelum menambahkan mural.');
            return;
        }
        if (pendingMuralId) {
            await retryPendingPhotos();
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

        try {
            setSaving(true);

            let provinceMetadata: Awaited<ReturnType<typeof reverseGeocodeProvince>> = null;
            let provinceGeocodingStatus: string | undefined;
            const muralCoordinates = parseCoordinateString(coordinates.trim());
            if (muralCoordinates && Platform.OS !== 'web') {
                try {
                    let permission = await Location.getForegroundPermissionsAsync();
                    if (!permission.granted) {
                        permission = await Location.requestForegroundPermissionsAsync();
                    }
                    if (permission.granted) {
                        provinceMetadata = await reverseGeocodeProvince(muralCoordinates);
                        if (!provinceMetadata) {
                            provinceGeocodingStatus = 'unavailable';
                        }
                    }
                } catch (error) {
                    console.warn('Gagal memperoleh provinsi mural baru:', error);
                }
            }

            const muralsRef = ref(database, 'murals/');

            const newMuralRef = await push(muralsRef, {
                name: name.trim(),
                artist: artist.trim(),
                description: description.trim(),
                address: address.trim(),
                coordinates: coordinates.trim(),
                accuracy: accuracy,
                condition: condition.trim(),
                imageUrl: '',
                createdAt: new Date().toISOString(),
                createdBy: user.uid,
                uploaderName: user.displayName?.trim() || user.email || 'Pengguna',
                ...(provinceMetadata || {}),
                ...(provinceGeocodingStatus ? { provinceGeocodingStatus } : {}),
            });

            console.log('Data mural tersimpan:', newMuralRef.key);

            setName('');
            setArtist('');
            setDescription('');
            setAddress('');
            setCoordinates('');
            setAccuracy('');
            setCondition('');

            if (!newMuralRef.key || photoDraft.photos.length === 0) {
                Alert.alert('Data Tersimpan', `Mural ${name} berhasil ditambahkan.`);
                return;
            }

            setPendingMuralId(newMuralRef.key);
            try {
                const result = await photoDraft.savePhotos(newMuralRef.key);
                if (result.failed.length === 0) {
                    setPendingMuralId(null);
                }
                const messages = [`Mural ${name} berhasil ditambahkan.`];
                if (result.savedIds.length > 0) {
                    messages.push(`${result.savedIds.length} foto berhasil disimpan.`);
                }
                if (result.oversizedNames.length > 0) {
                    messages.push(
                        `${result.oversizedNames.length} foto dilewati karena tetap melebihi 250 KiB setelah kompresi.`
                    );
                }
                if (result.failed.length > 0) {
                    messages.push(
                        `Gagal menyimpan ${result.failed.length} foto. Foto tetap tersedia di layar ini untuk dicoba kembali.`
                    );
                }
                Alert.alert('Data mural tersimpan', messages.join('\n\n'));
            } catch (error) {
                console.error('Mural tersimpan, tetapi foto gagal disimpan:', error);
                Alert.alert(
                    'Mural tersimpan',
                    'Data mural berhasil dibuat, tetapi foto gagal disimpan. Coba simpan foto kembali.'
                );
            }
        } catch (error) {
            console.error('Error menyimpan mural:', error);
            Alert.alert('Error', 'Gagal menyimpan data mural.');
        } finally {
            setSaving(false);
        }
    };

    const retryPendingPhotos = async () => {
        if (!pendingMuralId || photoDraft.photos.length === 0 || photoDraft.isSaving) {
            return;
        }

        try {
            const result = await photoDraft.savePhotos(pendingMuralId);
            if (result.failed.length === 0) {
                setPendingMuralId(null);
            }
            const messages = [`Berhasil menyimpan ${result.savedIds.length} foto.`];
            if (result.oversizedNames.length > 0) {
                messages.push(
                    `${result.oversizedNames.length} foto dilewati karena tetap melebihi 250 KiB setelah kompresi.`
                );
            }
            if (result.failed.length > 0) {
                messages.push(
                    `${result.failed.length} foto masih gagal dan dapat dicoba lagi.`
                );
            }
            Alert.alert('Hasil penyimpanan foto', messages.join('\n\n'));
        } catch (error) {
            console.error('Gagal mengulangi penyimpanan foto mural:', error);
            Alert.alert('Error', 'Gagal menyimpan foto. Silakan coba lagi.');
        }
    };

    if (authInitializing) {
        return (
            <SafeAreaProvider style={{ flex: 1, backgroundColor: Palette.offWhite }}>
                <SafeAreaView style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                    <ActivityIndicator size="large" color={Palette.charcoal} />
                </SafeAreaView>
            </SafeAreaProvider>
        );
    }

    if (!user) {
        return (
            <SafeAreaProvider style={{ flex: 1, backgroundColor: Palette.offWhite }}>
                <SafeAreaView style={{ flex: 1 }}>
                    <Stack.Screen options={{ title: 'Input Mural' }} />
                    <AuthRequired
                        returnTo="/(tabs)/forminputlocation"
                        title="Masuk untuk menambahkan mural"
                        description={authError || 'Akun diperlukan untuk mengirim data mural baru.'}
                    />
                </SafeAreaView>
            </SafeAreaProvider>
        );
    }

    return (
        <SafeAreaProvider style={{ flex: 1, backgroundColor: Palette.offWhite }}>
            <SafeAreaView style={{ flex: 1 }}>
                <Stack.Screen options={{ title: 'Add Mural' }} />

                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <Text style={styles.sectionTitle}>
                        Input Mural Baru
                    </Text>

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

                    <Text style={styles.sectionTitle}>
                        Informasi Lokasi
                    </Text>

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
                        {loading ? (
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

                    <Text style={styles.sectionTitle}>
                        Kondisi Mural
                    </Text>

                    <Text style={styles.inputTitle}>Kondisi *</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Contoh: Baik, Rusak, Memudar"
                        value={condition}
                        onChangeText={setCondition}
                    />

                    <Text style={styles.sectionTitle}>
                        Foto Mural
                    </Text>

                    <View style={styles.photoSection}>
                        <MuralPhotoDraftPicker
                            draft={photoDraft}
                            defaultCoverIfNew
                        />
                        {pendingMuralId && (
                            <View style={styles.pendingUpload}>
                                <Text style={styles.pendingText}>
                                    Data mural sudah tersimpan. Foto yang gagal dapat dicoba kembali.
                                </Text>
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    disabled={photoDraft.isSaving || photoDraft.photos.length === 0}
                                    onPress={retryPendingPhotos}
                                    style={[
                                        styles.retryButton,
                                        (photoDraft.isSaving || photoDraft.photos.length === 0) &&
                                            styles.disabledButton,
                                    ]}
                                >
                                    {photoDraft.isSaving ? (
                                        <ActivityIndicator color={Palette.charcoal} />
                                    ) : (
                                        <Text style={styles.retryButtonText}>Coba Simpan Foto Lagi</Text>
                                    )}
                                </TouchableOpacity>
                            </View>
                        )}
                    </View>

                    <View style={styles.button}>
                        {saving || photoDraft.isSaving ? (
                            <ActivityIndicator size="small" color={Palette.charcoal} />
                        ) : (
                            <AppButton
                                title={pendingMuralId ? 'Foto Menunggu Disimpan' : 'Simpan Data Mural'}
                                onPress={() => void saveMural()}
                                disabled={Boolean(pendingMuralId)}
                            />
                        )}
                    </View>
                </ScrollView>
            </SafeAreaView>
        </SafeAreaProvider>
    );
};

const styles = StyleSheet.create({
    scrollContent: {
        paddingHorizontal: 4,
        paddingBottom: 36,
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
        marginTop: 12,
    },
    pendingUpload: {
        margin: 12,
        paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    pendingText: {
        color: Palette.textMuted,
        fontSize: 14,
    },
    retryButton: {
        minHeight: 44,
        marginTop: 12,
        paddingHorizontal: 14,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.charcoal,
    },
    retryButtonText: {
        color: Palette.surface,
        fontWeight: '600',
    },
    disabledButton: {
        opacity: 0.6,
    },
});

export default App;
