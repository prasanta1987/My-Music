import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather, Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
}

export function AppHeader({ title, subtitle }: AppHeaderProps) {
  const { user } = useAuth();

  return (
    <View style={styles.header}>
      <View style={styles.titleWrap}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Ionicons name="musical-notes" size={16} color="#ffffff" />
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
        </View>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable
          onPress={() => router.push('/car')}
          style={({ pressed }) => [styles.carPill, pressed && styles.pressed]}
          accessibilityLabel="Open Now Playing"
        >
          <Ionicons name="disc-outline" size={16} color="#ffffff" />
          <Text style={styles.carText}>Player</Text>
        </Pressable>

        <Pressable
          onPress={() => router.push('/auth')}
          style={({ pressed }) => [styles.authPill, pressed && styles.pressed]}
          accessibilityLabel="Account"
        >
          <Feather
            name={user ? 'user-check' : 'user'}
            size={15}
            color={user ? '#1DB954' : '#e5e5ea'}
          />
          <Text style={styles.authText} numberOfLines={1}>
            {user ? user.displayName || 'Synced' : 'Sign In'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 10,
    gap: 10,
  },
  titleWrap: {
    flex: 1,
    minWidth: 0,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#7c2ae8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#ffffff',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  subtitle: {
    color: '#8e8e93',
    fontSize: 12,
    marginTop: 2,
    marginLeft: 36,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  carPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#6a20c2',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  carText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  authPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1d1d24',
    borderWidth: 1,
    borderColor: '#2f2f3a',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    maxWidth: 115,
  },
  authText: {
    color: '#e5e5ea',
    fontSize: 12,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.78,
  },
});
