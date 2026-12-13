import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { Feather, Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMusicPlayer } from '@/context/MusicPlayerContext';

export function MiniPlayer() {
  const {
    currentSong,
    liveMetadata,
    isLiveStream,
    isPlaying,
    isBuffering,
    progress,
    handlePlayPause,
    handleNextSong,
    handlePreviousSong,
  } = useMusicPlayer();

  if (!currentSong) return null;

  return (
    <View style={styles.outer}>
      <LinearGradient
        colors={['#2b1b42', '#1b1a24']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.card}
      >
        {/* Top Progress Strip */}
        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              isLiveStream && styles.liveFill,
              { width: isLiveStream ? '100%' : `${progress}%` },
            ]}
          />
        </View>

        <View style={styles.row}>
          <Pressable
            style={styles.trackArea}
            onPress={() => router.push('/car')}
            accessibilityLabel="Open Full Player"
          >
            <Image
              source={{ uri: currentSong.image }}
              style={styles.artwork}
              contentFit="cover"
            />
            <View style={styles.meta}>
              <View style={styles.titleRow}>
                <Text style={styles.title} numberOfLines={1}>
                  {currentSong.name}
                </Text>
                {isLiveStream && (
                  <View style={styles.liveChip}>
                    <Text style={styles.liveChipText}>LIVE</Text>
                  </View>
                )}
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                {liveMetadata || currentSong.artist}
              </Text>
            </View>
          </Pressable>

          <View style={styles.controls}>
            <Pressable
              onPress={handlePreviousSong}
              hitSlop={8}
              style={styles.controlBtn}
              accessibilityLabel="Previous track"
            >
              <Feather name="skip-back" size={20} color="#e5e5ea" />
            </Pressable>

            <Pressable
              onPress={() => handlePlayPause(currentSong)}
              hitSlop={8}
              style={styles.playBtn}
              accessibilityLabel={isPlaying ? 'Pause' : 'Play'}
            >
              {isBuffering ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Ionicons
                  name={isPlaying ? 'pause' : 'play'}
                  size={20}
                  color="#ffffff"
                  style={!isPlaying ? styles.playOffset : undefined}
                />
              )}
            </Pressable>

            <Pressable
              onPress={handleNextSong}
              hitSlop={8}
              style={styles.controlBtn}
              accessibilityLabel="Next track"
            >
              <Feather name="skip-forward" size={20} color="#e5e5ea" />
            </Pressable>
          </View>
        </View>
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: 10,
    paddingTop: 6,
    paddingBottom: 6,
    backgroundColor: '#0e0e12',
  },
  card: {
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#3b2859',
  },
  progressTrack: {
    height: 2.5,
    width: '100%',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#a864ff',
  },
  liveFill: {
    backgroundColor: '#ef4444',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  trackArea: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 0,
  },
  artwork: {
    width: 44,
    height: 44,
    borderRadius: 9,
    backgroundColor: '#272730',
  },
  meta: {
    flex: 1,
    marginLeft: 10,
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
    fontSize: 14,
    fontWeight: '700',
  },
  liveChip: {
    backgroundColor: '#dc2626',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  liveChipText: {
    color: '#ffffff',
    fontSize: 9,
    fontWeight: '800',
  },
  subtitle: {
    color: '#c4b5fd',
    fontSize: 12,
    marginTop: 2,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  controlBtn: {
    padding: 6,
  },
  playBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#7c2ae8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playOffset: {
    marginLeft: 2,
  },
});
