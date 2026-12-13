import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MiniPlayer } from '@/components/MiniPlayer';

interface TabItemMeta {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}

const TAB_META: Record<string, TabItemMeta> = {
  index: {
    label: 'Library',
    icon: 'library-outline',
    activeIcon: 'library',
  },
  search: {
    label: 'Search',
    icon: 'search-outline',
    activeIcon: 'search',
  },
  radio: {
    label: 'Radio',
    icon: 'radio-outline',
    activeIcon: 'radio',
  },
  local: {
    label: 'Local',
    icon: 'folder-open-outline',
    activeIcon: 'folder-open',
  },
};

export default function TabsLayout() {
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: '#101014' },
      }}
      tabBar={({ state, emitter, navigateToTab }) => (
        <View style={[styles.bottomDock, { paddingBottom: Math.max(insets.bottom, 6) }]}>
          <MiniPlayer />
          <View style={styles.tabRow}>
            {state.routes.map((route, idx) => {
              const meta = TAB_META[route.name] ?? {
                label: route.name,
                icon: 'musical-note-outline',
                activeIcon: 'musical-note',
              };
              const isFocused = state.index === idx;

              const onPress = () => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isFocused && !event.defaultPrevented) {
                  navigateToTab(route.key);
                }
              };

              return (
                <Pressable
                  key={route.key}
                  onPress={onPress}
                  style={styles.tabBtn}
                  accessibilityRole="button"
                  accessibilityState={isFocused ? { selected: true } : {}}
                >
                  <Ionicons
                    name={isFocused ? meta.activeIcon : meta.icon}
                    size={22}
                    color={isFocused ? '#a864ff' : '#7c7c88'}
                  />
                  <Text
                    style={[
                      styles.tabLabel,
                      isFocused && styles.tabLabelActive,
                    ]}
                  >
                    {meta.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    >
      <Tabs.Screen name="index" />
      <Tabs.Screen name="search" />
      <Tabs.Screen name="radio" />
      <Tabs.Screen name="local" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  bottomDock: {
    backgroundColor: '#0e0e12',
    borderTopWidth: 1,
    borderTopColor: '#1f1f27',
  },
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 6,
    paddingBottom: 4,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 2,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#7c7c88',
  },
  tabLabelActive: {
    color: '#c49bff',
  },
});
