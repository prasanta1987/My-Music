import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Feather, Ionicons } from '@expo/vector-icons';
import { isRadioStreamUrl } from '@/context/MusicPlayerContext';
import type { Song } from '@/types/music';

interface SongItemProps {
  song: Song;
  isCurrent: boolean;
  isPlaying: boolean;
  isLiked?: boolean;
  canSave?: boolean;
  canRemoveLocal?: boolean;
  onPlayPause: (song: Song) => void;
  onAddToQueue?: (song: Song) => void;
  onLike?: (song: Song) => void;
  onDelete?: (songId: string) => void;
}

function formatDuration(seconds?: number): string | null {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return null;
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export const SongItem = memo(function SongItem({
  song,
  isCurrent,
  isPlaying,
  isLiked = false,
  canSave = false,
  canRemoveLocal = false,
  onPlayPause,
  onAddToQueue,
  onLike,
  onDelete,
}: SongItemProps) {
  const isRadio = isRadioStreamUrl(song.url, song.source);
  const isLocal =
    song.source === 'local' ||
    song.url.startsWith('file://') ||
    song.url.startsWith('content://');
  const durationLabel = formatDuration(song.duration);

  return (
    <Pressable
      onPress={() => onPlayPause(song)}
      style={({ pressed }) => [
        styles.container,
        isCurrent && styles.activeContainer,
        pressed && styles.pressedContainer,
      ]}
    >
      <View style={styles.artworkWrap}>
        <Image
          source={{ uri: song.image }}
          style={styles.artwork}
          contentFit="cover"
          transition={150}
        />
        {isCurrent && (
          <View style={styles.playingOverlay}>
            <Ionicons
              name={isPlaying ? 'stats-chart' : 'pause'}
              size={18}
              color="#ffffff"
            />
          </View>
        )}
      </View>

      <View style={styles.info}>
        <View style={styles.titleRow}>
          <Text
            style={[styles.title, isCurrent && styles.activeTitle]}
            numberOfLines={1}
          >
            {song.name}
          </Text>
          {isRadio && (
            <View style={[styles.badge, styles.radioBadge]}>
              <Text style={styles.badgeText}>LIVE</Text>
            </View>
          )}
          {isLocal && (
            <View style={[styles.badge, styles.localBadge]}>
              <Text style={styles.badgeText}>LOCAL</Text>
            </View>
          )}
        </View>

        <Text style={styles.artist} numberOfLines={1}>
          {song.artist}
        </Text>

        <Text style={styles.album} numberOfLines={1}>
          {durationLabel ? `${song.album} • ${durationLabel}` : song.album}
        </Text>
      </View>

      {Boolean(song.url) && (
        <View style={styles.actions}>
          {onAddToQueue && (
            <Pressable
              onPress={() => onAddToQueue(song)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Add to queue"
            >
              <Ionicons name="add-circle-outline" size={21} color="#9e9ea7" />
            </Pressable>
          )}

          {canRemoveLocal && onDelete && (
            <Pressable
              onPress={() => onDelete(song.id)}
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel="Remove local track"
            >
              <Feather name="trash-2" size={19} color="#ff6347" />
            </Pressable>
          )}

          {canSave && !isLocal && (
            <Pressable
              onPress={() =>
                isLiked ? onDelete?.(song.id) : onLike?.(song)
              }
              hitSlop={8}
              style={styles.iconBtn}
              accessibilityLabel={
                isLiked ? 'Remove from playlist' : 'Save to playlist'
              }
            >
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={22}
                color={isLiked ? '#1DB954' : '#9e9ea7'}
              />
            </Pressable>
          )}

          <Pressable
            onPress={() => onPlayPause(song)}
            hitSlop={8}
            style={styles.iconBtn}
            accessibilityLabel={isCurrent && isPlaying ? 'Pause' : 'Play'}
          >
            <Ionicons
              name={isCurrent && isPlaying ? 'pause-circle' : 'play-circle'}
              size={32}
              color={isCurrent ? '#a864ff' : '#ffffff'}
            />
          </Pressable>
        </View>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#18181d',
    borderRadius: 14,
    padding: 10,
    marginBottom: 9,
    borderWidth: 1,
    borderColor: '#24242c',
  },
  activeContainer: {
    borderColor: '#7c2ae8',
    backgroundColor: '#211830',
  },
  pressedContainer: {
    opacity: 0.84,
  },
  artworkWrap: {
    position: 'relative',
    width: 54,
    height: 54,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#25252e',
  },
  artwork: {
    width: 54,
    height: 54,
  },
  playingOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: 'rgba(18, 12, 28, 0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    marginLeft: 12,
    marginRight: 6,
    minWidth: 0,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  title: {
    flexShrink: 1,
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  activeTitle: {
    color: '#cfa8ff',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  radioBadge: {
    backgroundColor: '#b91c1c',
  },
  localBadge: {
    backgroundColor: '#047857',
  },
  badgeText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  artist: {
    color: '#a9a9b3',
    fontSize: 13,
    marginTop: 2,
  },
  album: {
    color: '#6e6e78',
    fontSize: 11,
    marginTop: 1,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  iconBtn: {
    padding: 5,
  },
});
