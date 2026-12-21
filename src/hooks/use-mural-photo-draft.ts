import {
    MuralPhotoDraft,
    MuralPhotoUploadResult,
    saveMuralPhotoDrafts,
} from '@/utils/muralPhotos';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

export function useMuralPhotoDraft() {
    const [photos, setPhotos] = useState<MuralPhotoDraft[]>([]);
    const [coverPhotoId, setCoverPhotoId] = useState<string | null>(null);
    const [isPicking, setIsPicking] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const nextId = useRef(0);

    const pickPhotos = async () => {
        try {
            setIsPicking(true);
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsMultipleSelection: true,
                selectionLimit: 0,
                base64: false,
            });
            if (result.canceled) {
                return;
            }

            const selected = result.assets.map(asset => ({
                id: `pending-${nextId.current++}`,
                uri: asset.uri,
                fileName: asset.fileName || 'Foto tanpa nama',
                width: asset.width,
                height: asset.height,
                caption: '',
            }));
            setPhotos(current => [...current, ...selected]);
        } catch (error) {
            console.error('Gagal memilih foto mural:', error);
            Alert.alert('Error', 'Gagal membuka galeri foto perangkat.');
        } finally {
            setIsPicking(false);
        }
    };

    const updateCaption = (id: string, caption: string) => {
        setPhotos(current =>
            current.map(photo => photo.id === id ? { ...photo, caption } : photo)
        );
    };

    const removePhoto = (id: string) => {
        setPhotos(current => current.filter(photo => photo.id !== id));
        setCoverPhotoId(current => current === id ? null : current);
    };

    const savePhotos = async (
        muralId: string,
        preferredCoverId?: string | null
    ): Promise<MuralPhotoUploadResult> => {
        if (photos.length === 0 || isSaving) {
            return { savedIds: [], oversizedIds: [], oversizedNames: [], failed: [] };
        }

        setIsSaving(true);
        try {
            const selectedCover = preferredCoverId ?? coverPhotoId;
            const result = await saveMuralPhotoDrafts(muralId, photos, selectedCover);
            const completedIds = new Set([
                ...result.savedIds,
                ...result.oversizedIds,
            ]);
            setPhotos(current => current.filter(photo => !completedIds.has(photo.id)));
            if (selectedCover && completedIds.has(selectedCover)) {
                setCoverPhotoId(null);
            }
            return result;
        } finally {
            setIsSaving(false);
        }
    };

    const clear = () => {
        setPhotos([]);
        setCoverPhotoId(null);
    };

    return {
        photos,
        coverPhotoId,
        setCoverPhotoId,
        isPicking,
        isSaving,
        pickPhotos,
        updateCaption,
        removePhoto,
        savePhotos,
        clear,
    };
}

export type MuralPhotoDraftController = ReturnType<typeof useMuralPhotoDraft>;
