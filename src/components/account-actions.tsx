import { useAuth } from '@/contexts/auth-context';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Palette } from '@/constants/theme';

export function AccountActions() {
    const router = useRouter();
    const { user, initializing } = useAuth();
    const initial = user?.displayName?.trim().charAt(0).toUpperCase()
        || user?.email?.charAt(0).toUpperCase()
        || '';

    return (
        <View style={styles.actions}>
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Buka bookmark"
                disabled={initializing}
                onPress={() => router.push('/bookmarks')}
                style={styles.iconButton}
            >
                <FontAwesome6 name="bookmark" size={15} iconStyle="solid" color={Palette.charcoal} />
            </TouchableOpacity>
            <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Buka profil"
                disabled={initializing}
                onPress={() => router.push('/profile')}
                style={[styles.avatar, !user && styles.guestAvatar]}
            >
                {user?.photoURL ? (
                    <Image source={{ uri: user.photoURL }} style={styles.avatarImage} contentFit="cover" />
                ) : initial ? (
                    <Text style={styles.initial}>{initial}</Text>
                ) : (
                    <FontAwesome6 name="user" size={14} iconStyle="solid" color={Palette.charcoal} />
                )}
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    actions: {
        flexDirection: 'row',
        marginLeft: 'auto',
        gap: 8,
    },
    iconButton: {
        width: 36,
        height: 36,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: Palette.border,
        borderRadius: 18,
        backgroundColor: Palette.surface,
    },
    avatar: {
        width: 36,
        height: 36,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 18,
        backgroundColor: Palette.charcoal,
    },
    guestAvatar: {
        borderWidth: 1,
        borderColor: Palette.border,
        backgroundColor: Palette.softYellow,
    },
    avatarImage: {
        width: '100%',
        height: '100%',
    },
    initial: {
        color: Palette.offWhite,
        fontSize: 14,
        fontWeight: '800',
    },
});
