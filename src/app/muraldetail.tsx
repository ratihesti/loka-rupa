import { database } from '@/config/firebaseConfig';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { get, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

type MuralDetails = {
    name: string;
    artist: string;
    category: string;
    description: string;
    address: string;
    coordinates: string;
    accuracy: string;
    condition: string;
    imageUrl: string;
};

type LoadStatus = 'loading' | 'ready' | 'not-found' | 'error';

const asText = (value: unknown) =>
    typeof value === 'string' ? value : '';

function DetailRow({ label, value }: { label: string; value: string }) {
    return (
        <View style={styles.detailRow}>
            <Text style={styles.label}>{label}</Text>
            <Text style={styles.value}>{value || '-'}</Text>
        </View>
    );
}

export default function MuralDetailScreen() {
    const router = useRouter();
    const params = useLocalSearchParams();
    const muralId = Array.isArray(params.id) ? params.id[0] : params.id;
    const [mural, setMural] = useState<MuralDetails | null>(null);
    const [status, setStatus] = useState<LoadStatus>('loading');
    const [imageFailed, setImageFailed] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const loadMural = async () => {
            setStatus('loading');
            if (!muralId) {
                setStatus('not-found');
                return;
            }

            try {
                const snapshot = await get(ref(database, `murals/${muralId}`));
                if (!isMounted) {
                    return;
                }

                if (!snapshot.exists()) {
                    setStatus('not-found');
                    return;
                }

                const data = snapshot.val();
                if (!data || typeof data !== 'object') {
                    setStatus('not-found');
                    return;
                }

                const record = data as Record<string, unknown>;
                setMural({
                    name: asText(record.name),
                    artist: asText(record.artist),
                    category: asText(record.category),
                    description: asText(record.description),
                    address: asText(record.address),
                    coordinates: asText(record.coordinates),
                    accuracy: asText(record.accuracy),
                    condition: asText(record.condition),
                    imageUrl: asText(record.imageUrl),
                });
                setImageFailed(false);
                setStatus('ready');
            } catch (error) {
                console.error('Gagal mengambil detail mural:', error);
                if (isMounted) {
                    setStatus('error');
                }
            }
        };

        void loadMural();

        return () => {
            isMounted = false;
        };
    }, [muralId]);

    return (
        <SafeAreaProvider style={styles.screen}>
            <SafeAreaView style={styles.screen}>
                <Stack.Screen options={{ title: 'Detail Mural' }} />

                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => router.back()}
                    style={styles.backButton}
                >
                    <Text style={styles.backText}>Kembali</Text>
                </TouchableOpacity>

                {status === 'loading' ? (
                    <View style={styles.stateContainer}>
                        <ActivityIndicator size="large" color="#0275d8" />
                        <Text style={styles.stateText}>Memuat detail mural...</Text>
                    </View>
                ) : status === 'not-found' ? (
                    <View style={styles.stateContainer}>
                        <Text style={styles.stateText}>Data mural tidak ditemukan.</Text>
                    </View>
                ) : status === 'error' ? (
                    <View style={styles.stateContainer}>
                        <Text style={styles.stateText}>
                            Gagal memuat detail mural. Periksa koneksi atau akses Firebase.
                        </Text>
                    </View>
                ) : mural ? (
                    <ScrollView contentContainerStyle={styles.content}>
                        <View style={styles.imageContainer}>
                            {mural.imageUrl && !imageFailed ? (
                                <Image
                                    source={{ uri: mural.imageUrl }}
                                    style={styles.image}
                                    contentFit="cover"
                                    accessibilityLabel={`Foto mural ${mural.name}`}
                                    onError={() => setImageFailed(true)}
                                />
                            ) : (
                                <View style={styles.placeholder}>
                                    <Text style={styles.placeholderTitle}>Foto Mural</Text>
                                    <Text style={styles.placeholderText}>
                                        {imageFailed
                                            ? 'Foto tidak dapat dimuat.'
                                            : 'Foto belum tersedia.'}
                                    </Text>
                                </View>
                            )}
                        </View>

                        <Text style={styles.name}>{mural.name || 'Tanpa nama'}</Text>
                        <DetailRow label="Seniman" value={mural.artist} />
                        <DetailRow label="Kategori" value={mural.category} />
                        <DetailRow label="Deskripsi" value={mural.description} />
                        <DetailRow label="Alamat" value={mural.address} />
                        <DetailRow label="Koordinat" value={mural.coordinates} />
                        <DetailRow label="Akurasi GPS" value={mural.accuracy} />
                        <DetailRow label="Kondisi" value={mural.condition} />
                    </ScrollView>
                ) : null}
            </SafeAreaView>
        </SafeAreaProvider>
    );
}

const styles = StyleSheet.create({
    screen: {
        flex: 1,
        backgroundColor: '#fff',
    },
    backButton: {
        alignSelf: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    backText: {
        color: '#0275d8',
        fontSize: 16,
        fontWeight: '600',
    },
    stateContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    stateText: {
        color: '#333',
        fontSize: 16,
        textAlign: 'center',
        marginTop: 10,
    },
    content: {
        paddingHorizontal: 16,
        paddingBottom: 28,
    },
    imageContainer: {
        height: 220,
        marginBottom: 18,
        borderRadius: 10,
        overflow: 'hidden',
        backgroundColor: '#e8edf2',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    placeholder: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    placeholderTitle: {
        color: '#4b5563',
        fontSize: 18,
        fontWeight: '600',
    },
    placeholderText: {
        color: '#6b7280',
        fontSize: 14,
        marginTop: 6,
    },
    name: {
        color: '#111827',
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    detailRow: {
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: '#d1d5db',
    },
    label: {
        color: '#4b5563',
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 4,
    },
    value: {
        color: '#111827',
        fontSize: 16,
        lineHeight: 22,
    },
});
