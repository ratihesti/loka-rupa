import {
  TabList,
  TabListProps,
  Tabs,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
} from 'expo-router/ui';
import FontAwesome6 from '@expo/vector-icons/FontAwesome6';
import { Pressable, StyleSheet, useColorScheme, View } from 'react-native';
import type { ComponentProps } from 'react';

import { Colors, MaxContentWidth, Palette, Spacing } from '@/constants/theme';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

export default function AppTabs() {
  return (
    <Tabs>
      <TabSlot style={{ height: '100%' }} />
      <TabList asChild>
        <CustomTabList>
          <TabTrigger name="index" href="/" asChild>
            <TabButton icon="house">Beranda</TabButton>
          </TabTrigger>
          <TabTrigger name="lokasi" href="/lokasi" asChild>
            <TabButton icon="list">Daftar</TabButton>
          </TabTrigger>
          <TabTrigger name="gmap" href="/gmap" asChild>
            <TabButton icon="map-location-dot">Peta</TabButton>
          </TabTrigger>
          <TabTrigger name="forminputlocation" href="/forminputlocation" asChild>
            <TabButton icon="plus">Input</TabButton>
          </TabTrigger>
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

export function TabButton({
  children,
  icon,
  isFocused,
  ref: _ref,
  ...props
}: TabTriggerSlotProps & { icon: ComponentProps<typeof FontAwesome6>['name'] }) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === 'dark' ? 'dark' : 'light'];

  return (
    <Pressable
      {...props}
      accessibilityRole="tab"
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <ThemedView
        type={isFocused ? 'backgroundSelected' : 'backgroundElement'}
        style={styles.tabButtonView}
      >
        <FontAwesome6
          name={icon}
          size={14}
          iconStyle="solid"
          color={isFocused ? colors.text : colors.textSecondary}
        />
        <ThemedText
          type="small"
          themeColor={isFocused ? 'text' : 'textSecondary'}
        >
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList(props: TabListProps) {
  return (
    <View {...props} style={[styles.tabListContainer, props.style]}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        {props.children}
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  tabListContainer: {
    position: 'absolute',
    bottom: Spacing.two,
    width: '100%',
    paddingHorizontal: Spacing.three,
    justifyContent: 'center',
    alignItems: 'center',
    flexDirection: 'row',
  },
  innerContainer: {
    width: '100%',
    padding: Spacing.one,
    borderWidth: 1,
    borderColor: Palette.border,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexGrow: 1,
    maxWidth: MaxContentWidth,
  },
  pressed: {
    opacity: 0.72,
  },
  tabButton: {
    flex: 1,
  },
  tabButtonView: {
    minHeight: 42,
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.one,
    paddingHorizontal: Spacing.two,
    borderRadius: 8,
  },
});
