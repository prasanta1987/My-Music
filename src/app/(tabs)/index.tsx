import { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useMusicPlayer } from '@/context/MusicPlayerContext';
import { usePlaylist } from '@/hooks/usePlaylist';
import { AppHeader } from '@/components/AppHeader';
import { SongItem } from '@/components/SongItem';
import { AddSongModal } from '@/components/AddSongModal';
import type { Song } from '@/types/music';

export default function LibraryScreen() {
  const { user, loading: authLoading } = useAuth();
  const {
    playingSongId,
    isPlaying,
    handlePlayPause,
    playPlaylistFromStart,
    addToQueue,
  } = useMusicPlayer();
  const {
    playlistSongs,
    loading: playlistLoading,
    error: playlistError,
    isCloudSynced,
    isLiked,
    likeSong,
    deleteSong,
  } = usePlaylist();

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const handlePlayItem = useCallback(
    (song: Song) => {
      handlePlayPause(song, playlistSongs);
    },
    [handlePlayPause, playlistSongs]
  );

  const handleDelete = useCallback(
    async (songId: string) => {
      try {
        await deleteSong(songId);
      } catch (err) {
        Alert.alert(
          'Delete Failed',
          err instanceof Error ? err.message : 'Could not remove track.'
        );
      }
    },
    [deleteSong]
  );

  const showSpinner =
    (authLoading || playlistLoading) && playlistSongs.length === 0;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <AppHeader
        title="Songila"
        subtitle={
          user
            ? `${playlistSongs.length} songs synced in cloud`
            : 'Online, Radio & Local Player'
        }
      />

      {/* Hero Mix Card */}
      <View style={styles.heroWrap}>
        <LinearGradient
          colors={['#4c1d95', '#25143f', '#171620']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.heroCard}
        >
          <View style={styles.heroTop}>
            <View style={styles.heroTextWrap}>
              <Text style={styles.heroOverline}>
                {user
                  ? isCloudSynced
                    ? 'CLOUD SYNCED • LOCAL BACKUP'
                    : 'LOCAL BACKUP • SYNCING...'
                  : 'FIREBASE PLAYLIST SYNC'}
              </Text>
              <Text style={styles.heroTitle}>
                {user
                  ? `${user.displayName || 'My'}'s Playlist`
                  : 'Sign In to Sync'}
              </Text>
              <Text style={styles.heroMeta}>
                {user
                  ? playlistSongs.length > 0
                    ? `${playlistSongs.length} songs • Streams online`
                    : 'Search songs or add custom audio links'
                  : 'Radio and Local tabs work without an account'}
              </Text>
            </View>

            <Pressable
              onPress={() =>
                playlistSongs.length > 0
                  ? playPlaylistFromStart(playlistSongs, true)
                  : router.push('/(tabs)/search')
              }
              style={styles.heroPlayCircle}
              accessibilityLabel="Shuffle Play"
            >
              <Ionicons
                name={playlistSongs.length > 0 ? 'shuffle' : 'search'}
                size={24}
                color="#ffffff"
              />
            </Pressable>
          </View>

          <View style={styles.heroBtns}>
            <Pressable
              onPress={() => playPlaylistFromStart(playlistSongs, false)}
              disabled={playlistSongs.length === 0}
              style={[
                styles.heroBtn,
                styles.heroBtnPrimary,
                playlistSongs.length === 0 && styles.disabledBtn,
              ]}
            >
              <Ionicons name="play" size={16} color="#121212" />
              <Text style={styles.heroBtnPrimaryText}>Play All</Text>
            </Pressable>

            <Pressable
              onPress={() => playPlaylistFromStart(playlistSongs, true)}
              disabled={playlistSongs.length === 0}
              style={[
                styles.heroBtn,
                styles.heroBtnSecondary,
                playlistSongs.length === 0 && styles.disabledBtn,
              ]}
            >
              <Feather name="shuffle" size={15} color="#ffffff" />
              <Text style={styles.heroBtnSecondaryText}>Shuffle</Text>
            </Pressable>

            {user && (
              <Pressable
                onPress={() => setIsAddModalOpen(true)}
                style={[styles.heroBtn, styles.heroBtnSecondary]}
              >
                <Feather name="plus" size={16} color="#ffffff" />
                <Text style={styles.heroBtnSecondaryText}>Add URL</Text>
              </Pressable>
            )}
          </View>
        </LinearGradient>
      </View>

      {playlistError && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{playlistError}</Text>
        </View>
      )}

      {showSpinner ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#a864ff" />
          <Text style={styles.stateText}>Syncing Firebase playlist...</Text>
        </View>
      ) : (
        <FlatList
          data={playlistSongs}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            playlistSongs.length === 0 && styles.emptyContent,
          ]}
          renderItem={({ item }) => (
            <SongItem
              song={item}
              isCurrent={playingSongId === item.id}
              isPlaying={isPlaying}
              isLiked={isLiked(item.id)}
              canSave={Boolean(user)}
              onPlayPause={handlePlayItem}
              onAddToQueue={addToQueue}
              onLike={likeSong}
              onDelete={handleDelete}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Ionicons name="musical-notes-outline" size={58} color="#3b3b46" />
              <Text style={styles.emptyTitle}>
                {user
                  ? 'No saved songs yet'
                  : 'Sign in for Firebase Playlist Sync'}
              </Text>
              <Text style={styles.stateText}>
                {user
                  ? 'Use Search to heart songs into your playlist, or tap Add URL for a direct audio link. Saved radio stations live in the Radio tab.'
                  : 'You can play Radio stations and Local music without an account. Sign in to save and sync your song playlist with Firebase.'}
              </Text>
              {!user && (
                <Pressable
                  onPress={() => router.push('/auth')}
                  style={styles.ctaBtn}
                >
                  <Text style={styles.ctaBtnText}>Sign In</Text>
                </Pressable>
              )}
            </View>
          }
        />
      )}

      <AddSongModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={async (song) => {
          await likeSong({ ...song, source: 'cloud' });
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#101014',
  },
  heroWrap: {
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  heroCard: {
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#3c2663',
    gap: 14,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  heroTextWrap: {
    flex: 1,
    minWidth: 0,
  },
  heroOverline: {
    color: '#c4b5fd',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
  },
  heroTitle: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
    marginTop: 2,
  },
  heroMeta: {
    color: '#b8b0cc',
    fontSize: 12,
    marginTop: 3,
  },
  heroPlayCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#7c2ae8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  heroBtnPrimary: {
    backgroundColor: '#ffffff',
  },
  heroBtnPrimaryText: {
    color: '#121212',
    fontSize: 13,
    fontWeight: '800',
  },
  heroBtnSecondary: {
    backgroundColor: 'rgba(255,255,255,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
  },
  heroBtnSecondaryText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  errorBanner: {
    marginHorizontal: 16,
    marginBottom: 8,
    backgroundColor: '#3a1818',
    borderColor: '#7a2e2e',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
  },
  errorText: {
    color: '#ff8a8a',
    fontSize: 13,
    textAlign: 'center',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  emptyContent: {
    flexGrow: 1,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    color: '#8e8e98',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  ctaBtn: {
    marginTop: 6,
    backgroundColor: '#7c2ae8',
    paddingHorizontal: 22,
    paddingVertical: 11,
    borderRadius: 999,
  },
  ctaBtnText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
  },
});
