
import { database } from '@/config/firebaseConfig';
import * as Location from 'expo-location';
import { Stack } from 'expo-router';
import { push, ref } from 'firebase/database';
import { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Button,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

const App = () => {
    const [name, setName] = useState('');
    const [artist, setArtist] = useState('');
    const [category, setCategory] = useState('');
    const [description, setDescription] = useState('');
    const [address, setAddress] = useState('');
    const [coordinates, setCoordinates] = useState('');
    const [accuracy, setAccuracy] = useState('');
    const [condition, setCondition] = useState('');
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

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
        if (
            !name.trim() ||
            !artist.trim() ||
            !category.trim() ||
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

            const muralsRef = ref(database, 'murals/');

            const newMuralRef = await push(muralsRef, {
                name: name.trim(),
                artist: artist.trim(),
                category: category.trim(),
                description: description.trim(),
                address: address.trim(),
                coordinates: coordinates.trim(),
                accuracy: accuracy,
                condition: condition.trim(),
                imageUrl: '',
                createdAt: new Date().toISOString(),
            });

            Alert.alert(
                'Data Tersimpan',
                `Mural ${name} berhasil ditambahkan.`
            );

            console.log('Data mural tersimpan:', newMuralRef.key);

            setName('');
            setArtist('');
            setCategory('');
            setDescription('');
            setAddress('');
            setCoordinates('');
            setAccuracy('');
            setCondition('');

        } catch (error) {
            console.error('Error menyimpan mural:', error);
            Alert.alert('Error', 'Gagal menyimpan data mural.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <SafeAreaProvider style={{ flex: 1, backgroundColor: 'white' }}>
            <SafeAreaView style={{ flex: 1 }}>
                <Stack.Screen options={{ title: 'Tambah Data Mural' }} />

                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    keyboardShouldPersistTaps="handled"
                >
                    <Text style={styles.sectionTitle}>
                        Informasi Mural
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

                    <Text style={styles.inputTitle}>Kategori *</Text>
                    <TextInput
                        style={styles.input}
                        placeholder="Contoh: Budaya, Lingkungan, Sosial"
                        value={category}
                        onChangeText={setCategory}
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
                            <ActivityIndicator size="small" color="#007AFF" />
                        ) : (
                            <Button
                                title="Ambil Lokasi GPS"
                                onPress={getCoordinates}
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

                    <View style={styles.photoPlaceholder}>
                        <Text style={styles.photoText}>
                            Foto mural akan ditambahkan nanti.
                        </Text>
                        <Text style={styles.photoSubtext}>
                            Fitur unggah foto belum diaktifkan.
                        </Text>
                    </View>

                    <View style={styles.button}>
                        {saving ? (
                            <ActivityIndicator size="small" color="#007AFF" />
                        ) : (
                            <Button
                                title="Simpan Data Mural"
                                onPress={saveMural}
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
        paddingBottom: 30,
    },
    sectionTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginHorizontal: 12,
        marginTop: 22,
        marginBottom: 5,
    },
    inputTitle: {
        marginLeft: 12,
        marginTop: 12,
        fontSize: 15,
        fontWeight: '600',
    },
    input: {
        height: 45,
        margin: 12,
        borderWidth: 1,
        padding: 10,
        borderRadius: 6,
        borderColor: '#cccccc',
    },
    textInput: {
        padding: 10,
        borderWidth: 1,
        margin: 12,
        borderRadius: 6,
        height: 100,
        textAlignVertical: 'top',
        borderColor: '#cccccc',
    },
    button: {
        margin: 12,
    },
    photoPlaceholder: {
        margin: 12,
        padding: 25,
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: '#aaaaaa',
        borderRadius: 8,
        alignItems: 'center',
        backgroundColor: '#f7f7f7',
    },
    photoText: {
        fontSize: 14,
        fontWeight: '600',
    },
    photoSubtext: {
        fontSize: 12,
        color: '#777777',
        marginTop: 5,
    },
});

export default App;
