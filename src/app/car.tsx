import { useState } from 'react';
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
import { Image } from 'expo-image';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useMusicPlayer } from '@/context/MusicPlayerContext';
import { usePlaylist } from '@/hooks/usePlaylist';
import { SeekBar } from '@/components/SeekBar';

type PlayerViewMode = 'player' | 'queue';

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export default function NowPlayingScreen() {
  const { user } = useAuth();
  const {
    songs,
    queue,
    queueIndex,
    currentSong,
    liveMetadata,
    isLiveStream,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    progress,
    shuffle,
    repeatMode,
    handlePlayPause,
    handleNextSong,
    handlePreviousSong,
    skipToQueueIndex,
    seekByFraction,
    toggleShuffle,
    cycleRepeatMode,
    playPlaylistFromStart,
  } = useMusicPlayer();
  const {
    isLiked,
    isRadioSaved,
    likeSong,
    deleteSong,
    saveRadioStation,
    deleteRadioStation,
  } = usePlaylist();

  const [mode, setMode] = useState<PlayerViewMode>('player');
  const [togglingFav, setTogglingFav] = useState(false);

  const isLocalTrack = Boolean(
    currentSong &&
      (currentSong.source === 'local' ||
        currentSong.url.startsWith('file://') ||
        currentSong.url.startsWith('content://'))
  );

  const isCurrentSaved = currentSong
    ? isLiveStream
      ? isRadioSaved(currentSong.id)
      : isLiked(currentSong.id)
    : false;

  const handleToggleFavorite = async () => {
    if (!currentSong || isLocalTrack || togglingFav) return;

    if (!isLiveStream && !user) {
      router.push('/auth');
      return;
    }

    setTogglingFav(true);
    try {
      if (isLiveStream) {
        if (isCurrentSaved) {
          await deleteRadioStation(currentSong.id);
        } else {
          await saveRadioStation(currentSong);
        }
      } else if (isCurrentSaved) {
        await deleteSong(currentSong.id);
      } else {
        await likeSong(currentSong);
      }
    } catch (err) {
      Alert.alert(
        'Playlist Update Failed',
        err instanceof Error ? err.message : 'Could not update saved state.'
      );
    } finally {
      setTogglingFav(false);
    }
  };

  return (
    <View style={styles.root}>
      {currentSong?.image ? (
        <Image
          source={{ uri: currentSong.image }}
          style={styles.backdropImage}
          contentFit="cover"
          blurRadius={55}
        />
      ) : null}

      <LinearGradient
        colors={['rgba(38, 18, 72, 0.85)', 'rgba(14, 14, 18, 0.96)', '#0b0b0e']}
        style={StyleSheet.absoluteFill}
      />

      <SafeAreaView style={styles.screen} edges={['top', 'bottom']}>
        {/* Top Bar */}
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            hitSlop={10}
            accessibilityLabel="Minimize player"
          >
            <Feather name="chevron-down" size={28} color="#ffffff" />
          </Pressable>

          {/* Mode Switcher */}
          <View style={styles.modeSwitch}>
            {(
              [
                { key: 'player', label: 'Player' },
                { key: 'queue', label: `Queue (${queue.length})` },
              ] as const
            ).map((item) => {
              const active = mode === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setMode(item.key)}
                  style={[styles.modePill, active && styles.modePillActive]}
                >
                  <Text
                    style={[styles.modeText, active && styles.modeTextActive]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.rightSpacer} />
        </View>

        {!currentSong ? (
          <View style={styles.emptyBody}>
            <Ionicons name="musical-notes" size={76} color="#8b5cf6" />
            <Text style={styles.emptyHeading}>Ready to Play</Text>
            <Text style={styles.emptySub}>
              {songs.length > 0
                ? `${songs.length} tracks ready to play.`
                : 'Pick a song, radio station, or local track to begin.'}
            </Text>

            {songs.length > 0 ? (
              <Pressable
                onPress={() => playPlaylistFromStart(songs, shuffle)}
                style={styles.startBtn}
              >
                <Ionicons name="play" size={20} color="#ffffff" />
                <Text style={styles.startBtnText}>Start Playback</Text>
              </Pressable>
            ) : (
              <Pressable
                onPress={() => router.back()}
                style={styles.startBtn}
              >
                <Text style={styles.startBtnText}>Browse Music</Text>
              </Pressable>
            )}
          </View>
        ) : mode === 'queue' ? (
          <View style={styles.queueContainer}>
            <Text style={styles.queueHeader}>
              Up Next • {queue.length} tracks
            </Text>
            <FlatList
              data={queue}
              keyExtractor={(item, idx) => `${item.id}-${idx}`}
              contentContainerStyle={styles.queueList}
              renderItem={({ item, index }) => {
                const isCurrent = index === queueIndex;
                return (
                  <Pressable
                    onPress={() => skipToQueueIndex(index)}
                    style={[
                      styles.queueItem,
                      isCurrent && styles.queueItemActive,
                    ]}
                  >
                    <Image
                      source={{ uri: item.image }}
                      style={styles.queueArt}
                      contentFit="cover"
                    />
                    <View style={styles.queueMeta}>
                      <Text
                        style={[
                          styles.queueTitle,
                          isCurrent && styles.queueTitleActive,
                        ]}
                        numberOfLines={1}
                      >
                        {item.name}
                      </Text>
                      <Text style={styles.queueArtist} numberOfLines={1}>
                        {item.artist}
                      </Text>
                    </View>
                    {isCurrent && (
                      <Ionicons
                        name={isPlaying ? 'volume-high' : 'pause'}
                        size={20}
                        color="#a864ff"
                      />
                    )}
                  </Pressable>
                );
              }}
            />
          </View>
        ) : (
          <View style={styles.body}>
            {/* Artwork */}
            <View style={styles.artworkWrap}>
              <Image
                source={{ uri: currentSong.image }}
                style={styles.artwork}
                contentFit="cover"
                transition={200}
              />
              {isLiveStream && (
                <View style={styles.liveBadge}>
                  <View style={styles.liveDot} />
                  <Text style={styles.liveBadgeText}>LIVE RADIO</Text>
                </View>
              )}
            </View>

            {/* Metadata & Quick Heart */}
            <View style={styles.metaRow}>
              <View style={styles.metaBlock}>
                <Text style={styles.title} numberOfLines={2}>
                  {currentSong.name}
                </Text>
                <Text style={styles.artist} numberOfLines={2}>
                  {liveMetadata || currentSong.artist}
                </Text>
                <Text style={styles.album} numberOfLines={1}>
                  {currentSong.album}
                </Text>
              </View>

              {!isLocalTrack && (
                <Pressable
                  onPress={handleToggleFavorite}
                  hitSlop={12}
                  disabled={togglingFav}
                  style={({ pressed }) => [
                    styles.heartBtn,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityLabel={
                    isCurrentSaved
                      ? 'Remove from playlist'
                      : 'Add to playlist'
                  }
                >
                  {togglingFav ? (
                    <ActivityIndicator size="small" color="#1DB954" />
                  ) : (
                    <Ionicons
                      name={isCurrentSaved ? 'heart' : 'heart-outline'}
                      size={28}
                      color={isCurrentSaved ? '#1DB954' : '#ffffff'}
                    />
                  )}
                </Pressable>
              )}
            </View>

            {/* Seek & Timing */}
            <View style={styles.seekSection}>
              <SeekBar
                progress={isLiveStream ? 100 : progress}
                disabled={duration <= 0 || isLiveStream}
                height={6}
                onSeek={seekByFraction}
              />
              <View style={styles.timeRow}>
                <Text style={styles.timeText}>{formatTime(currentTime)}</Text>
                <Text style={styles.timeText}>
                  {isLiveStream || duration <= 0
                    ? 'LIVE STREAM'
                    : formatTime(duration)}
                </Text>
              </View>
            </View>

            {/* Transport Controls */}
            <View style={styles.playerControlsRow}>
              <Pressable
                onPress={toggleShuffle}
                hitSlop={10}
                style={styles.secondaryControl}
                accessibilityLabel="Toggle Shuffle"
              >
                <Feather
                  name="shuffle"
                  size={22}
                  color={shuffle ? '#1DB954' : '#8e8e98'}
                />
              </Pressable>

              <Pressable
                onPress={handlePreviousSong}
                hitSlop={10}
                style={styles.skipControl}
                accessibilityLabel="Previous Track"
              >
                <Ionicons name="play-skip-back" size={34} color="#ffffff" />
              </Pressable>

              <Pressable
                onPress={() => handlePlayPause(currentSong)}
                style={({ pressed }) => [
                  styles.playerPlayBtn,
                  pressed && styles.btnPressed,
                ]}
                accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
              >
                {isBuffering ? (
                  <ActivityIndicator size="large" color="#101014" />
                ) : (
                  <Ionicons
                    name={isPlaying ? 'pause' : 'play'}
                    size={36}
                    color="#101014"
                    style={!isPlaying ? styles.playIconOffset : undefined}
                  />
                )}
              </Pressable>

              <Pressable
                onPress={handleNextSong}
                hitSlop={10}
                style={styles.skipControl}
                accessibilityLabel="Next Track"
              >
                <Ionicons name="play-skip-forward" size={34} color="#ffffff" />
              </Pressable>

              <Pressable
                onPress={cycleRepeatMode}
                hitSlop={10}
                style={styles.secondaryControl}
                accessibilityLabel="Cycle Repeat Mode"
              >
                <View style={styles.repeatWrap}>
                  <Feather
                    name="repeat"
                    size={22}
                    color={repeatMode === 'none' ? '#8e8e98' : '#a864ff'}
                  />
                  {repeatMode === 'single' && (
                    <Text style={styles.repeatOneBadge}>1</Text>
                  )}
                </View>
              </Pressable>
            </View>
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0b0b0e',
  },
  backdropImage: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    opacity: 0.38,
  },
  screen: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  backBtn: {
    width: 40,
    alignItems: 'flex-start',
  },
  rightSpacer: {
    width: 40,
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 999,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  modePill: {
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 999,
  },
  modePillActive: {
    backgroundColor: '#7c2ae8',
  },
  modeText: {
    color: '#b5b5c0',
    fontSize: 12,
    fontWeight: '700',
  },
  modeTextActive: {
    color: '#ffffff',
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-evenly',
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  artworkWrap: {
    width: 270,
    height: 270,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#1f1f29',
    elevation: 14,
    shadowColor: '#000000',
    shadowOpacity: 0.5,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
  },
  artwork: {
    width: '100%',
    height: '100%',
  },
  liveBadge: {
    position: 'absolute',
    top: 12,
    right: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(220, 38, 38, 0.92)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#ffffff',
  },
  liveBadgeText: {
    color: '#ffffff',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  metaRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  metaBlock: {
    flex: 1,
    alignItems: 'flex-start',
    gap: 4,
    minWidth: 0,
  },
  heartBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    color: '#ffffff',
    fontSize: 21,
    fontWeight: '800',
  },
  artist: {
    color: '#d8b4fe',
    fontSize: 15,
    fontWeight: '600',
  },
  album: {
    color: '#8e8e98',
    fontSize: 13,
  },
  seekSection: {
    width: '100%',
  },
  timeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  timeText: {
    color: '#a1a1aa',
    fontSize: 12,
    fontWeight: '600',
  },
  playerControlsRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  secondaryControl: {
    padding: 8,
  },
  skipControl: {
    padding: 8,
  },
  playerPlayBtn: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 6,
  },
  repeatWrap: {
    position: 'relative',
  },
  repeatOneBadge: {
    position: 'absolute',
    top: -6,
    right: -6,
    backgroundColor: '#a864ff',
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
    width: 14,
    height: 14,
    borderRadius: 7,
    textAlign: 'center',
    lineHeight: 14,
    overflow: 'hidden',
  },
  playIconOffset: {
    marginLeft: 4,
  },
  btnPressed: {
    transform: [{ scale: 0.94 }],
    opacity: 0.85,
  },
  queueContainer: {
    flex: 1,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  queueHeader: {
    color: '#c4b5fd',
    fontSize: 13,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  queueList: {
    paddingBottom: 20,
  },
  queueItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.05)',
    marginBottom: 8,
    gap: 12,
  },
  queueItemActive: {
    backgroundColor: 'rgba(124, 42, 232, 0.25)',
    borderWidth: 1,
    borderColor: '#7c2ae8',
  },
  queueArt: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#252530',
  },
  queueMeta: {
    flex: 1,
    minWidth: 0,
  },
  queueTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  queueTitleActive: {
    color: '#d8b4fe',
  },
  queueArtist: {
    color: '#9e9ea7',
    fontSize: 12,
    marginTop: 2,
  },
  emptyBody: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 14,
  },
  emptyHeading: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '800',
  },
  emptySub: {
    color: '#a1a1aa',
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#7c2ae8',
    paddingHorizontal: 28,
    paddingVertical: 15,
    borderRadius: 999,
    marginTop: 8,
  },
  startBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '700',
  },
});
