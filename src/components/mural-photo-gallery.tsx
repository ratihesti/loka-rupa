import { database } from '@/config/firebaseConfig';
import { Palette } from '@/constants/theme';
import {
    getMuralCoverPhoto,
    loadMuralPhotoPayload,
    MuralPhotoMetadata,
} from '@/utils/muralPhotos';
import { Image } from 'expo-image';
import { onValue, ref } from 'firebase/database';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    ImageStyle,
    StyleProp,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    ViewStyle,
} from 'react-native';

type CollectionStatus = 'loading' | 'ready' | 'error';

export function useMuralPhotoCollection(muralId: string) {
    const [photos, setPhotos] = useState<MuralPhotoMetadata[]>([]);
    const [coverPointer, setCoverPointer] = useState<string | null>(null);
    const [coverLoaded, setCoverLoaded] = useState(false);
    const [status, setStatus] = useState<CollectionStatus>('loading');
    const [error, setError] = useState('');
    const [payloads, setPayloads] = useState<Record<string, string>>({});
    const [loadingPayloads, setLoadingPayloads] = useState<Set<string>>(new Set());
    const [payloadErrors, setPayloadErrors] = useState<Set<string>>(new Set());
    const [retryCount, setRetryCount] = useState(0);
    const inFlight = useRef(new Map<string, Promise<string | null>>());
    const activeMuralId = useRef(muralId);

    useEffect(() => {
        activeMuralId.current = muralId;
        setPhotos([]);
        setCoverPointer(null);
        setCoverLoaded(false);
        setPayloads({});
        setLoadingPayloads(new Set());
        setPayloadErrors(new Set());
        inFlight.current.clear();

        if (!muralId) {
            setCoverLoaded(true);
            setStatus('ready');
            return;
        }

        setStatus('loading');
        setError('');
        const photosUnsubscribe = onValue(
            ref(database, `photos/${muralId}`),
            snapshot => {
                const data = snapshot.val() as Record<string, unknown> | null;
                const metadata = data
                    ? Object.entries(data).flatMap(([id, value]): MuralPhotoMetadata[] => {
                        if (!value || typeof value !== 'object') {
                            return [];
                        }
                        const record = value as Record<string, unknown>;
                        return [{
                            id,
                            caption: typeof record.caption === 'string' ? record.caption : '',
                            createdAt: typeof record.createdAt === 'string' ? record.createdAt : '',
                            mimeType: typeof record.mimeType === 'string'
                                ? record.mimeType
                                : 'image/jpeg',
                            width: typeof record.width === 'number' ? record.width : 0,
                            height: typeof record.height === 'number' ? record.height : 0,
                            sizeBytes: typeof record.sizeBytes === 'number' ? record.sizeBytes : 0,
                        }];
                    })
                    : [];
                metadata.sort((first, second) => {
                    if (first.createdAt && second.createdAt) {
                        const dateOrder = first.createdAt.localeCompare(second.createdAt);
                        if (dateOrder !== 0) {
                            return dateOrder;
                        }
                    }
                    return first.id.localeCompare(second.id);
                });
                setPhotos(metadata);
                setStatus('ready');
                setError('');
            },
            loadError => {
                console.error('Gagal mengambil metadata foto mural:', loadError);
                setStatus('error');
                setError('Gagal memuat metadata foto.');
            }
        );
        const coverUnsubscribe = onValue(
            ref(database, `photoCovers/${muralId}`),
            snapshot => {
                const value = snapshot.val();
                setCoverPointer(typeof value === 'string' ? value : null);
                setCoverLoaded(true);
            },
            loadError => {
                console.error('Gagal mengambil pilihan foto utama:', loadError);
                setStatus('error');
                setError('Gagal memuat pilihan foto utama.');
                setCoverLoaded(true);
            }
        );

        return () => {
            photosUnsubscribe();
            coverUnsubscribe();
            if (activeMuralId.current === muralId) {
                activeMuralId.current = '';
            }
            inFlight.current.clear();
        };
    }, [muralId, retryCount]);

    const coverPhotoId = !coverLoaded
        ? null
        : coverPointer && photos.some(photo => photo.id === coverPointer)
            ? coverPointer
            : photos[0]?.id || null;

    const loadPayload = useCallback((photoId: string, retry = false) => {
        if (payloads[photoId] && !retry) {
            return Promise.resolve(payloads[photoId]);
        }
        const requestKey = `${muralId}/${photoId}`;
        const pending = inFlight.current.get(requestKey);
        if (pending && !retry) {
            return pending;
        }

        setLoadingPayloads(current => new Set(current).add(photoId));
        setPayloadErrors(current => {
            const next = new Set(current);
            next.delete(photoId);
            return next;
        });

        const request = loadMuralPhotoPayload(muralId, photoId)
            .then(base64 => {
                if (activeMuralId.current === muralId) {
                    setPayloads(current => ({ ...current, [photoId]: base64 }));
                }
                return base64;
            })
            .catch(loadError => {
                console.error(`Gagal mengambil payload foto ${photoId}:`, loadError);
                if (activeMuralId.current === muralId) {
                    setPayloadErrors(current => new Set(current).add(photoId));
                }
                return null;
            })
            .finally(() => {
                inFlight.current.delete(requestKey);
                if (activeMuralId.current === muralId) {
                    setLoadingPayloads(current => {
                        const next = new Set(current);
                        next.delete(photoId);
                        return next;
                    });
                }
            });
        inFlight.current.set(requestKey, request);
        return request;
    }, [muralId, payloads]);

    useEffect(() => {
        if (status === 'ready' && coverPhotoId) {
            void loadPayload(coverPhotoId);
        }
    }, [coverPhotoId, loadPayload, status]);

    return {
        photos,
        coverPhotoId,
        coverLoaded,
        status,
        error,
        payloads,
        loadingPayloads,
        payloadErrors,
        loadPayload,
        retry: () => setRetryCount(count => count + 1),
    };
}

export function MuralPhotoCover({
    collection,
    imageUrl,
    imageStyle,
}: {
    collection: ReturnType<typeof useMuralPhotoCollection>;
    imageUrl?: string;
    imageStyle?: StyleProp<ImageStyle>;
}) {
    const cover = collection.photos.find(photo => photo.id === collection.coverPhotoId);
    const base64 = cover ? collection.payloads[cover.id] : '';
    const source = base64
        ? { uri: `data:${cover?.mimeType || 'image/jpeg'};base64,${base64}` }
        : imageUrl
            ? { uri: imageUrl }
            : null;

    return (
        <View style={styles.coverContainer}>
            {source ? (
                <Image
                    source={source}
                    style={[styles.coverImage, imageStyle]}
                    contentFit="cover"
                    accessibilityLabel="Foto utama mural"
                />
            ) : collection.status === 'loading' || !collection.coverLoaded || (
                cover && collection.loadingPayloads.has(cover.id)
            ) ? (
                <ActivityIndicator color={Palette.charcoal} />
            ) : (
                <View style={styles.placeholder}>
                    <Text style={styles.placeholderTitle}>Foto Mural</Text>
                    <Text style={styles.placeholderText}>
                        {cover && collection.payloadErrors.has(cover.id)
                            ? 'Foto utama gagal dimuat.'
                            : 'Foto belum tersedia.'}
                    </Text>
                </View>
            )}
        </View>
    );
}

function PhotoCard({
    photo,
    collection,
    visible,
    selectedCoverId,
    onSelectCover,
}: {
    photo: MuralPhotoMetadata;
    collection: ReturnType<typeof useMuralPhotoCollection>;
    visible: boolean;
    selectedCoverId: string | null;
    onSelectCover?: (photoId: string) => void;
}) {
    const base64 = collection.payloads[photo.id];
    const loading = collection.loadingPayloads.has(photo.id);
    const hasError = collection.payloadErrors.has(photo.id);
    const [imageFailed, setImageFailed] = useState(false);

    useEffect(() => {
        if (visible && !base64 && !loading && !hasError) {
            void collection.loadPayload(photo.id);
        }
    }, [base64, collection, hasError, loading, photo.id, visible]);

    return (
        <View style={styles.photoCard}>
            <View style={styles.photoImageContainer}>
                {base64 && !imageFailed ? (
                    <Image
                        source={{ uri: `data:${photo.mimeType};base64,${base64}` }}
                        style={styles.photoImage}
                        contentFit="cover"
                        accessibilityLabel={photo.caption || 'Foto mural'}
                        onError={() => setImageFailed(true)}
                    />
                ) : loading ? (
                    <ActivityIndicator color={Palette.charcoal} />
                ) : hasError ? (
                    <Text style={styles.message}>Foto gagal dimuat.</Text>
                ) : imageFailed ? (
                    <Text style={styles.message}>Foto tidak dapat ditampilkan.</Text>
                ) : (
                    <Text style={styles.message}>Foto dimuat saat terlihat.</Text>
                )}
            </View>
            <Text style={styles.caption}>{photo.caption || 'Tanpa caption'}</Text>
            {onSelectCover && (
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => onSelectCover(photo.id)}
                >
                    <Text style={selectedCoverId === photo.id ? styles.coverSelected : styles.coverAction}>
                        {selectedCoverId === photo.id ? 'Foto utama dipilih' : 'Jadikan foto utama'}
                    </Text>
                </TouchableOpacity>
            )}
            {(hasError || imageFailed) && (
                <TouchableOpacity
                    accessibilityRole="button"
                    onPress={() => {
                        setImageFailed(false);
                        void collection.loadPayload(photo.id, true);
                    }}
                >
                    <Text style={styles.retryText}>Coba lagi</Text>
                </TouchableOpacity>
            )}
        </View>
    );
}

export function MuralPhotoGallery({
    collection,
    selectedCoverId,
    onSelectCover,
}: {
    collection: ReturnType<typeof useMuralPhotoCollection>;
    selectedCoverId?: string;
    onSelectCover?: (photoId: string) => void;
}) {
    const [visibleIds, setVisibleIds] = useState<Set<string>>(new Set());
    const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 40 }).current;
    const onViewableItemsChanged = useRef(
        ({ viewableItems }: { viewableItems: Array<{ item: MuralPhotoMetadata | null }> }) => {
            setVisibleIds(new Set(
                viewableItems.flatMap(token => token.item ? [token.item.id] : [])
            ));
        }
    ).current;
    const effectiveSelectedCover = selectedCoverId ?? collection.coverPhotoId;

    if (collection.status === 'loading') {
        return (
            <View style={styles.galleryState}>
                <ActivityIndicator color={Palette.charcoal} />
                <Text style={styles.message}>Memuat galeri...</Text>
            </View>
        );
    }
    if (collection.status === 'error') {
        return (
            <View style={styles.galleryState}>
                <Text style={styles.message}>{collection.error || 'Gagal memuat galeri.'}</Text>
                <TouchableOpacity accessibilityRole="button" onPress={collection.retry}>
                    <Text style={styles.retryText}>Coba lagi</Text>
                </TouchableOpacity>
            </View>
        );
    }
    if (collection.photos.length === 0) {
        return (
            <View style={styles.empty}>
                <Text style={styles.placeholderTitle}>Belum ada foto mural</Text>
                <Text style={styles.placeholderText}>Foto yang ditambahkan akan tampil di sini.</Text>
            </View>
        );
    }

    return (
        <FlatList
            horizontal
            data={collection.photos}
            keyExtractor={photo => photo.id}
            renderItem={({ item }) => (
                <PhotoCard
                    photo={item}
                    collection={collection}
                    visible={visibleIds.has(item.id)}
                    selectedCoverId={effectiveSelectedCover || ''}
                    onSelectCover={onSelectCover}
                />
            )}
            onViewableItemsChanged={onViewableItemsChanged}
            viewabilityConfig={viewabilityConfig}
            extraData={visibleIds}
            initialNumToRender={2}
            windowSize={3}
            showsHorizontalScrollIndicator={false}
        />
    );
}

export function MuralCoverThumbnail({
    muralId,
    imageUrl,
    style,
}: {
    muralId: string;
    imageUrl?: string;
    style?: StyleProp<ViewStyle>;
}) {
    const [uri, setUri] = useState('');
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;
        setLoading(true);
        setUri('');

        const loadCover = async () => {
            try {
                const { photo } = await getMuralCoverPhoto(muralId);
                if (!photo) {
                    if (isMounted) {
                        setUri(imageUrl || '');
                    }
                    return;
                }
                const base64 = await loadMuralPhotoPayload(muralId, photo.id);
                if (isMounted) {
                    setUri(`data:${photo.mimeType || 'image/jpeg'};base64,${base64}`);
                }
            } catch (error) {
                console.error(`Gagal memuat thumbnail mural ${muralId}:`, error);
                if (isMounted) {
                    setUri(imageUrl || '');
                }
            } finally {
                if (isMounted) {
                    setLoading(false);
                }
            }
        };
        void loadCover();

        return () => {
            isMounted = false;
        };
    }, [imageUrl, muralId]);

    return (
        <View style={[styles.thumbnailContainer, style]}>
            {uri ? (
                <Image source={{ uri }} style={styles.thumbnail} contentFit="cover" />
            ) : loading ? (
                <ActivityIndicator size="small" color={Palette.charcoal} />
            ) : (
                <Text style={styles.thumbnailPlaceholder}>Foto</Text>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    coverContainer: {
        height: 220,
        marginBottom: 18,
        borderRadius: 3,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.offWhite,
    },
    coverImage: {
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
        color: Palette.charcoal,
        fontSize: 18,
        fontWeight: '600',
    },
    placeholderText: {
        color: Palette.textMuted,
        fontSize: 14,
        marginTop: 6,
        textAlign: 'center',
    },
    galleryState: {
        alignItems: 'center',
        paddingVertical: 24,
    },
    empty: {
        alignItems: 'center',
        padding: 24,
        borderRadius: 3,
        backgroundColor: Palette.offWhite,
    },
    photoCard: {
        width: 220,
        marginRight: 12,
        paddingVertical: 10,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    photoImageContainer: {
        width: '100%',
        height: 160,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 3,
        overflow: 'hidden',
        backgroundColor: Palette.offWhite,
    },
    photoImage: {
        width: '100%',
        height: '100%',
    },
    caption: {
        color: Palette.charcoal,
        fontSize: 15,
        fontWeight: '600',
        marginTop: 8,
    },
    message: {
        color: Palette.textMuted,
        fontSize: 14,
        textAlign: 'center',
        padding: 12,
    },
    coverSelected: {
        color: Palette.yellowOrange,
        fontSize: 13,
        fontWeight: '700',
        paddingVertical: 8,
    },
    coverAction: {
        color: Palette.charcoal,
        fontSize: 13,
        fontWeight: '600',
        paddingVertical: 8,
    },
    retryText: {
        color: Palette.charcoal,
        fontSize: 14,
        fontWeight: '600',
        padding: 10,
    },
    thumbnailContainer: {
        width: 76,
        height: 76,
        borderRadius: 3,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.offWhite,
    },
    thumbnail: {
        width: '100%',
        height: '100%',
    },
    thumbnailPlaceholder: {
        color: Palette.textMuted,
        fontSize: 12,
    },
});
