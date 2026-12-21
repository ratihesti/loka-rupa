import { MuralPhotoDraftPicker } from '@/components/mural-photo-draft';
import {
    MuralPhotoCover,
    MuralPhotoGallery,
    useMuralPhotoCollection,
} from '@/components/mural-photo-gallery';
import { database } from '@/config/firebaseConfig';
import { useMuralPhotoDraft } from '@/hooks/use-mural-photo-draft';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { get, ref } from 'firebase/database';
import { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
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
    const draft = useMuralPhotoDraft();
    const collection = useMuralPhotoCollection(muralId || '');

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

    const savePendingPhotos = async () => {
        if (!muralId || draft.photos.length === 0 || draft.isSaving) {
            return;
        }

        try {
            const result = await draft.savePhotos(muralId);
            const messages = [`Berhasil menyimpan ${result.savedIds.length} foto.`];
            if (result.oversizedNames.length > 0) {
                messages.push(
                    `${result.oversizedNames.length} foto dilewati karena tetap melebihi 250 KiB setelah kompresi.`
                );
            }
            if (result.failed.length > 0) {
                messages.push(
                    `Gagal menyimpan: ${result.failed.map(item => item.name).join(', ')}. Foto tersebut masih dapat dicoba lagi.`
                );
            }
            Alert.alert('Hasil penyimpanan foto', messages.join('\n\n'));
        } catch (error) {
            console.error('Gagal menyimpan foto mural:', error);
            Alert.alert('Error', 'Gagal menyimpan foto mural. Silakan coba lagi.');
        }
    };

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
                        <MuralPhotoCover
                            collection={collection}
                            imageUrl={mural.imageUrl}
                        />

                        <Text style={styles.name}>{mural.name || 'Tanpa nama'}</Text>
                        <DetailRow label="Seniman" value={mural.artist} />
                        <DetailRow label="Kategori" value={mural.category} />
                        <DetailRow label="Deskripsi" value={mural.description} />
                        <DetailRow label="Alamat" value={mural.address} />
                        <DetailRow label="Koordinat" value={mural.coordinates} />
                        <DetailRow label="Akurasi GPS" value={mural.accuracy} />
                        <DetailRow label="Kondisi" value={mural.condition} />

                        <View style={styles.gallerySection}>
                            <Text style={styles.sectionTitle}>Galeri Foto</Text>
                            <MuralPhotoDraftPicker draft={draft} />

                            {draft.photos.length > 0 && (
                                <View style={styles.pendingSection}>
                                    <Text style={styles.subheading}>Foto yang akan disimpan</Text>
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        disabled={draft.isSaving}
                                        onPress={savePendingPhotos}
                                        style={[
                                            styles.actionButton,
                                            draft.isSaving && styles.disabledButton,
                                        ]}
                                    >
                                        {draft.isSaving ? (
                                            <View style={styles.savingIndicator}>
                                                <ActivityIndicator color="#fff" />
                                                <Text style={styles.actionButtonText}>
                                                    Memproses foto satu per satu...
                                                </Text>
                                            </View>
                                        ) : (
                                            <Text style={styles.actionButtonText}>
                                                Simpan {draft.photos.length} Foto
                                            </Text>
                                        )}
                                    </TouchableOpacity>
                                </View>
                            )}

                            <MuralPhotoGallery collection={collection} />
                        </View>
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
    gallerySection: {
        marginTop: 24,
    },
    sectionTitle: {
        color: '#111827',
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 12,
    },
    subheading: {
        color: '#374151',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 10,
    },
    actionButton: {
        minHeight: 46,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 8,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#0275d8',
        marginBottom: 12,
    },
    disabledButton: {
        opacity: 0.6,
    },
    actionButtonText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '600',
        textAlign: 'center',
    },
    pendingSection: {
        marginTop: 8,
        marginBottom: 10,
    },
    savingIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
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
