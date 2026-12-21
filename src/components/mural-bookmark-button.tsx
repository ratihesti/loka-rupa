import { useAuth } from '@/contexts/auth-context';
import { useBookmarks } from '@/contexts/bookmark-context';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useRouter } from 'expo-router';
import { Alert, StyleSheet, TouchableOpacity } from 'react-native';

import { Palette } from '@/constants/theme';

export function MuralBookmarkButton({
    muralId,
    returnTo,
}: {
    muralId: string;
    returnTo: string;
}) {
    const router = useRouter();
    const { user, initializing } = useAuth();
    const { muralIds, pendingIds, toggleBookmark } = useBookmarks();
    const bookmarked = muralIds.has(muralId);
    const pending = pendingIds.has(muralId);

    const handlePress = async () => {
        if (!user) {
            router.push({ pathname: '/login', params: { next: returnTo } });
            return;
        }

        try {
            await toggleBookmark(muralId);
        } catch (error) {
            console.error('Gagal memperbarui bookmark mural:', error);
            Alert.alert('Bookmark gagal diperbarui', 'Periksa koneksi atau akses Firebase lalu coba lagi.');
        }
    };

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={bookmarked ? 'Hapus bookmark mural' : 'Simpan mural'}
            accessibilityState={{ selected: bookmarked, disabled: initializing || pending }}
            disabled={initializing || pending}
            onPress={() => void handlePress()}
            style={[styles.button, bookmarked && styles.bookmarked]}
        >
            <FontAwesome6
                name="bookmark"
                size={18}
                iconStyle="solid"
                color={bookmarked ? Palette.offWhite : Palette.pink}
            />
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    button: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: Palette.border,
        backgroundColor: Palette.offWhite,
    },
    bookmarked: {
        borderColor: Palette.pink,
        backgroundColor: Palette.pink,
    },
});
