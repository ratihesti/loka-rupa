import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import {
    ActivityIndicator,
    StyleProp,
    StyleSheet,
    Text,
    TouchableOpacity,
    ViewStyle,
} from 'react-native';

import { Palette } from '@/constants/theme';

type Variant = 'primary' | 'secondary' | 'quiet' | 'danger';

export function AppButton({
    title,
    onPress,
    variant = 'primary',
    icon,
    disabled = false,
    loading = false,
    style,
}: {
    title: string;
    onPress: () => void;
    variant?: Variant;
    icon?: string;
    disabled?: boolean;
    loading?: boolean;
    style?: StyleProp<ViewStyle>;
}) {
    const isDisabled = disabled || loading;
    const color = variant === 'primary' || variant === 'danger'
        ? Palette.surface
        : Palette.charcoal;

    return (
        <TouchableOpacity
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled }}
            disabled={isDisabled}
            onPress={onPress}
            style={[
                styles.button,
                styles[variant],
                isDisabled && styles.disabled,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator color={color} />
            ) : (
                <>
                    {icon ? (
                        <FontAwesome6 name={icon} size={14} iconStyle="solid" color={color} />
                    ) : null}
                    <Text style={[styles.label, { color }]}>{title}</Text>
                </>
            )}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    button: {
        minHeight: 46,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingHorizontal: 16,
        borderRadius: 8,
    },
    primary: {
        backgroundColor: Palette.charcoal,
    },
    secondary: {
        borderWidth: 1,
        borderColor: Palette.border,
        backgroundColor: Palette.surface,
    },
    quiet: {
        backgroundColor: 'transparent',
    },
    danger: {
        backgroundColor: Palette.danger,
    },
    label: {
        fontSize: 15,
        fontWeight: '700',
    },
    disabled: {
        opacity: 0.55,
    },
});
