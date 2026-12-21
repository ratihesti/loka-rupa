import { database } from '@/config/firebaseConfig';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { get, push, ref, update } from 'firebase/database';

export type MuralPhotoMetadata = {
    id: string;
    caption: string;
    createdAt: string;
    mimeType: string;
    width: number;
    height: number;
    sizeBytes: number;
};

export type MuralPhotoDraft = {
    id: string;
    uri: string;
    fileName: string;
    width: number;
    height: number;
    caption: string;
};

export type MuralPhotoUploadResult = {
    savedIds: string[];
    oversizedIds: string[];
    oversizedNames: string[];
    failed: Array<{ name: string; error: string }>;
};

type CompressedPhoto = {
    base64: string;
    width: number;
    height: number;
    sizeBytes: number;
};

const MAX_COMPRESSED_SIZE = 250 * 1024;
const MAX_IMAGE_EDGES = [1280, 1080, 960, 840, 720, 640, 512];
const INITIAL_QUALITY_LEVELS = [0.7, 0.6, 0.5, 0.4, 0.3];
const FALLBACK_QUALITY_LEVELS = [0.5, 0.4, 0.3];

const getBase64SizeBytes = (base64: string) => {
    const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
    return Math.floor((base64.length * 3) / 4) - padding;
};

async function compressPhoto(photo: MuralPhotoDraft): Promise<CompressedPhoto | null> {
    for (let index = 0; index < MAX_IMAGE_EDGES.length; index += 1) {
        const maxEdge = MAX_IMAGE_EDGES[index];
        const context = ImageManipulator.manipulate(photo.uri, {
            maxWidth: maxEdge,
            maxHeight: maxEdge,
        });

        try {
            const image = await context.renderAsync();
            try {
                const qualityLevels = index === 0
                    ? INITIAL_QUALITY_LEVELS
                    : FALLBACK_QUALITY_LEVELS;

                for (const quality of qualityLevels) {
                    const result = await image.saveAsync({
                        format: SaveFormat.JPEG,
                        compress: quality,
                        base64: true,
                    });
                    const base64 = result.base64;
                    if (!base64) {
                        throw new Error('Kompresi tidak menghasilkan data Base64.');
                    }

                    const sizeBytes = getBase64SizeBytes(base64);
                    if (sizeBytes <= MAX_COMPRESSED_SIZE) {
                        return {
                            base64,
                            width: result.width,
                            height: result.height,
                            sizeBytes,
                        };
                    }
                }
            } finally {
                image.release();
            }
        } finally {
            context.release();
        }
    }

    return null;
}

function sortPhotos(photos: MuralPhotoMetadata[]) {
    return [...photos].sort((first, second) => {
        if (first.createdAt && second.createdAt) {
            const dateOrder = first.createdAt.localeCompare(second.createdAt);
            if (dateOrder !== 0) {
                return dateOrder;
            }
        }
        return first.id.localeCompare(second.id);
    });
}

function parsePhotoMetadata(value: unknown): MuralPhotoMetadata[] {
    if (!value || typeof value !== 'object') {
        return [];
    }

    return sortPhotos(
        Object.entries(value).flatMap(([id, entry]): MuralPhotoMetadata[] => {
            if (!entry || typeof entry !== 'object') {
                return [];
            }
            const record = entry as Record<string, unknown>;
            return [{
                id,
                caption: typeof record.caption === 'string' ? record.caption : '',
                createdAt: typeof record.createdAt === 'string' ? record.createdAt : '',
                mimeType: typeof record.mimeType === 'string' ? record.mimeType : 'image/jpeg',
                width: typeof record.width === 'number' ? record.width : 0,
                height: typeof record.height === 'number' ? record.height : 0,
                sizeBytes: typeof record.sizeBytes === 'number' ? record.sizeBytes : 0,
            }];
        })
    );
}

export async function setMuralCover(muralId: string, photoId: string) {
    const photoSnapshot = await get(ref(database, `photos/${muralId}/${photoId}`));
    if (!photoSnapshot.exists()) {
        throw new Error('Foto yang dipilih tidak ditemukan.');
    }
    await update(ref(database), {
        [`photoCovers/${muralId}`]: photoId,
    });
}

export async function saveMuralPhotoDrafts(
    muralId: string,
    photos: MuralPhotoDraft[],
    selectedCoverId?: string | null
): Promise<MuralPhotoUploadResult> {
    const result: MuralPhotoUploadResult = {
        savedIds: [],
        oversizedIds: [],
        oversizedNames: [],
        failed: [],
    };

    let existingPhotos: MuralPhotoMetadata[];
    let currentCoverId: string | null;
    try {
        const [photosSnapshot, coverSnapshot] = await Promise.all([
            get(ref(database, `photos/${muralId}`)),
            get(ref(database, `photoCovers/${muralId}`)),
        ]);
        existingPhotos = parsePhotoMetadata(photosSnapshot.val());
        const storedCoverId = coverSnapshot.val();
        currentCoverId = typeof storedCoverId === 'string'
            && existingPhotos.some(photo => photo.id === storedCoverId)
            ? storedCoverId
            : null;
    } catch (error) {
        const message = error instanceof Error ? error.message : 'Gagal membaca data galeri.';
        return {
            ...result,
            failed: photos.map(photo => ({ name: photo.fileName, error: message })),
        };
    }

    for (const photo of photos) {
        try {
            const compressed = await compressPhoto(photo);
            if (!compressed) {
                result.oversizedIds.push(photo.id);
                result.oversizedNames.push(photo.fileName);
                continue;
            }

            const photoRef = push(ref(database, `photos/${muralId}`));
            const photoId = photoRef.key;
            if (!photoId) {
                throw new Error('Firebase tidak menghasilkan ID foto.');
            }

            const makeCover = photo.id === selectedCoverId
                || (
                    !selectedCoverId
                    && existingPhotos.length === 0
                    && result.savedIds.length === 0
                    && !currentCoverId
                );

            const updates: Record<string, unknown> = {
                [`photos/${muralId}/${photoId}`]: {
                    caption: photo.caption.trim(),
                    createdAt: new Date().toISOString(),
                    mimeType: 'image/jpeg',
                    width: compressed.width,
                    height: compressed.height,
                    sizeBytes: compressed.sizeBytes,
                },
                [`photoData/${muralId}/${photoId}`]: {
                    data: compressed.base64,
                },
            };
            if (makeCover) {
                updates[`photoCovers/${muralId}`] = photoId;
            }

            await update(ref(database), updates);
            result.savedIds.push(photo.id);
            if (makeCover) {
                currentCoverId = photoId;
            }
        } catch (error) {
            const message = error instanceof Error ? error.message : 'Gagal memproses atau menyimpan foto.';
            console.error(`Gagal memproses atau menyimpan foto ${photo.fileName}:`, error);
            result.failed.push({ name: photo.fileName, error: message });
        }
    }

    return result;
}

export async function loadMuralPhotoPayload(muralId: string, photoId: string) {
    const snapshot = await get(ref(database, `photoData/${muralId}/${photoId}`));
    const payload = snapshot.val() as Record<string, unknown> | null;
    if (!snapshot.exists() || !payload || typeof payload.data !== 'string' || !payload.data) {
        throw new Error('Payload foto tidak ditemukan.');
    }
    return payload.data;
}

export async function getMuralCoverPhoto(muralId: string) {
    const [photosSnapshot, coverSnapshot] = await Promise.all([
        get(ref(database, `photos/${muralId}`)),
        get(ref(database, `photoCovers/${muralId}`)),
    ]);
    const photos = parsePhotoMetadata(photosSnapshot.val());
    const storedCoverId = coverSnapshot.val();
    const cover = typeof storedCoverId === 'string'
        ? photos.find(photo => photo.id === storedCoverId)
        : undefined;
    return {
        photo: cover || photos[0] || null,
        hasPhotos: photos.length > 0,
    };
}

export async function getMuralIdsWithPhotos() {
    const snapshot = await get(ref(database, 'photos/'));
    const data = snapshot.val() as Record<string, unknown> | null;
    return new Set(
        data
            ? Object.entries(data)
                .filter(([, value]) => parsePhotoMetadata(value).length > 0)
                .map(([muralId]) => muralId)
            : []
    );
}
