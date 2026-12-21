import { MuralPhotoDraftController } from '@/hooks/use-mural-photo-draft';
import { Palette } from '@/constants/theme';
import { Image } from 'expo-image';
import {
    ActivityIndicator,
    FlatList,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';

type Props = {
    draft: MuralPhotoDraftController;
    defaultCoverIfNew?: boolean;
    showCoverSelection?: boolean;
    onCoverChange?: () => void;
};

export function MuralPhotoDraftPicker({
    draft,
    defaultCoverIfNew = false,
    showCoverSelection = false,
    onCoverChange,
}: Props) {
    return (
        <View>
            <TouchableOpacity
                accessibilityRole="button"
                disabled={draft.isPicking || draft.isSaving}
                onPress={draft.pickPhotos}
                style={[styles.actionButton, (draft.isPicking || draft.isSaving) && styles.disabled]}
            >
                {draft.isPicking ? (
                    <ActivityIndicator color={Palette.charcoal} />
                ) : (
                    <Text style={styles.actionButtonText}>Pilih Foto dari Galeri</Text>
                )}
            </TouchableOpacity>

            {draft.photos.length > 0 && (
                <FlatList
                    horizontal
                    data={draft.photos}
                    keyExtractor={photo => photo.id}
                    keyboardShouldPersistTaps="handled"
                    showsHorizontalScrollIndicator={false}
                    renderItem={({ item, index }) => {
                        const isCover = draft.coverPhotoId === item.id
                            || (defaultCoverIfNew && !draft.coverPhotoId && index === 0);
                        return (
                            <View style={styles.card}>
                                <Image
                                    source={{ uri: item.uri }}
                                    style={styles.image}
                                    contentFit="cover"
                                    accessibilityLabel={`Pratinjau ${item.fileName}`}
                                />
                                <TextInput
                                    style={styles.captionInput}
                                    placeholder="Caption foto"
                                    value={item.caption}
                                    onChangeText={caption => draft.updateCaption(item.id, caption)}
                                    editable={!draft.isSaving}
                                />
                                {showCoverSelection && (
                                    <TouchableOpacity
                                        accessibilityRole="button"
                                        disabled={draft.isSaving}
                                        onPress={() => {
                                            draft.setCoverPhotoId(item.id);
                                            onCoverChange?.();
                                        }}
                                    >
                                        <Text style={isCover ? styles.coverSelected : styles.coverAction}>
                                            {isCover ? 'Cover dipilih' : 'Jadikan cover'}
                                        </Text>
                                    </TouchableOpacity>
                                )}
                                <TouchableOpacity
                                    accessibilityRole="button"
                                    disabled={draft.isSaving}
                                    onPress={() => draft.removePhoto(item.id)}
                                >
                                    <Text style={styles.removeText}>Hapus dari pilihan</Text>
                                </TouchableOpacity>
                            </View>
                        );
                    }}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    actionButton: {
        minHeight: 46,
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderRadius: 6,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Palette.charcoal,
        marginBottom: 12,
    },
    disabled: {
        opacity: 0.6,
    },
    actionButtonText: {
        color: Palette.surface,
        fontSize: 15,
        fontWeight: '600',
        textAlign: 'center',
    },
    card: {
        width: 220,
        padding: 10,
        marginRight: 12,
        marginBottom: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: Palette.border,
    },
    image: {
        width: '100%',
        height: 140,
        borderRadius: 3,
        backgroundColor: Palette.offWhite,
    },
    captionInput: {
        minHeight: 42,
        paddingHorizontal: 10,
        marginTop: 8,
        borderWidth: 1,
        borderColor: Palette.border,
        borderRadius: 6,
        color: Palette.charcoal,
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
    removeText: {
        color: Palette.danger,
        fontSize: 13,
        fontWeight: '600',
        paddingVertical: 8,
    },
});
