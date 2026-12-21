import {
    MuralPhotoCover,
    MuralPhotoGallery,
    useMuralPhotoCollection,
} from '@/components/mural-photo-gallery';
import { database } from '@/config/firebaseConfig';
import { MuralBookmarkButton } from '@/components/mural-bookmark-button';
import { AppButton } from '@/components/ui/app-button';
import { useAuth } from '@/contexts/auth-context';
import { Fonts, Palette } from '@/constants/theme';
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
    description: string;
    address: string;
    coordinates: string;
    accuracy: string;
    condition: string;
    imageUrl: string;
    uploaderName: string;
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
    const { user, initializing: authInitializing } = useAuth();
    const params = useLocalSearchParams();
    const muralId = Array.isArray(params.id) ? params.id[0] : params.id;
    const [mural, setMural] = useState<MuralDetails | null>(null);
    const [status, setStatus] = useState<LoadStatus>('loading');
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
                    description: asText(record.description),
                    address: asText(record.address),
                    coordinates: asText(record.coordinates),
                    accuracy: asText(record.accuracy),
                    condition: asText(record.condition),
                    imageUrl: asText(record.imageUrl),
                    uploaderName: asText(record.uploaderName),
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
                {mural && muralId ? (
                    <View style={styles.topActions}>
                        <MuralBookmarkButton
                            muralId={muralId}
                            returnTo={`/muraldetail?id=${encodeURIComponent(muralId)}`}
                        />
                        <AppButton
                            disabled={authInitializing}
                            variant="primary"
                            icon="pen-to-square"
                            title={user ? 'Edit mural' : 'Masuk untuk mengedit'}
                            onPress={() => {
                                const returnTo = `/formeditlocation?id=${encodeURIComponent(muralId)}`;
                                if (!user) {
                                    router.push({ pathname: '/login', params: { next: returnTo } });
                                    return;
                                }
                                router.push({
                                    pathname: '/formeditlocation',
                                    params: { id: muralId },
                                });
                            }}
                            style={styles.editButton}
                        />
                    </View>
                ) : null}

                {status === 'loading' ? (
                    <View style={styles.stateContainer}>
                        <ActivityIndicator size="large" color={Palette.charcoal} />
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
                        {mural.uploaderName ? (
                            <Text style={styles.uploader}>Diunggah oleh {mural.uploaderName}</Text>
                        ) : null}
                        <DetailRow label="Seniman" value={mural.artist} />
                        <DetailRow label="Deskripsi" value={mural.description} />
                        <DetailRow label="Alamat" value={mural.address} />
                        <DetailRow label="Koordinat" value={mural.coordinates} />
                        <DetailRow label="Akurasi GPS" value={mural.accuracy} />
                        <DetailRow label="Kondisi" value={mural.condition} />

                        <View style={styles.gallerySection}>
                            <Text style={styles.sectionTitle}>Galeri Foto</Text>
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
        backgroundColor: Palette.offWhite,
    },
    backButton: {
        alignSelf: 'flex-start',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    backText: {
        color: Palette.charcoal,
        fontSize: 16,
        fontWeight: '600',
    },
    topActions: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        gap: 8,
        marginHorizontal: 16,
        marginBottom: 8,
    },
    editButton: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 14,
        borderRadius: 8,
    },
    stateContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: 24,
    },
    stateText: {
        color: Palette.charcoal,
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
        color: Palette.charcoal,
        fontSize: 20,
        fontWeight: 'bold',
        marginBottom: 12,
    },
    name: {
        color: Palette.charcoal,
        fontFamily: Fonts?.serif,
        fontSize: 28,
        fontWeight: 'bold',
        marginBottom: 10,
    },
    uploader: {
        marginBottom: 12,
        color: Palette.textMuted,
        fontSize: 14,
    },
    detailRow: {
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    label: {
        color: Palette.textMuted,
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 4,
    },
    value: {
        color: Palette.charcoal,
        fontSize: 16,
        lineHeight: 22,
    },
});
