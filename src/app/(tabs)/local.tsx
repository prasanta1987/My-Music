import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useMusicPlayer } from '@/context/MusicPlayerContext';
import {
  loadCachedLocalSongs,
  pickLocalAudioFiles,
  removePickedLocalSong,
  scanDeviceAudio,
} from '@/services/localMusic';
import { AppHeader } from '@/components/AppHeader';
import { SongItem } from '@/components/SongItem';
import type { Song } from '@/types/music';

export default function LocalMusicScreen() {
  const {
    playingSongId,
    isPlaying,
    handlePlayPause,
    playPlaylistFromStart,
    addToQueue,
  } = useMusicPlayer();

  const [scannedSongs, setScannedSongs] = useState<Song[]>([]);
  const [pickedSongs, setPickedSongs] = useState<Song[]>([]);
  const [filterText, setFilterText] = useState('');
  const [scanning, setScanning] = useState(false);

  useEffect(() => {
    loadCachedLocalSongs().then(({ scanned, picked }) => {
      setScannedSongs(scanned);
      setPickedSongs(picked);
    });
  }, []);

  const allLocalSongs = useMemo(() => {
    const combined = [...pickedSongs, ...scannedSongs];
    const q = filterText.trim().toLowerCase();
    if (!q) return combined;
    return combined.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q)
    );
  }, [pickedSongs, scannedSongs, filterText]);

  const handleScanDevice = useCallback(async () => {
    setScanning(true);
    try {
      const found = await scanDeviceAudio();
      setScannedSongs(found);
      if (found.length === 0) {
        Alert.alert(
          'No Audio Found',
          'No local audio files (>5s) were found in your device MediaStore. You can still use "Pick Files" to choose MP3/M4A files from any folder.'
        );
      }
    } catch (err) {
      Alert.alert(
        'Cannot Scan Device',
        err instanceof Error ? err.message : 'Failed to access local audio.'
      );
    } finally {
      setScanning(false);
    }
  }, []);

  const handlePickFiles = useCallback(async () => {
    try {
      const updated = await pickLocalAudioFiles(pickedSongs);
      setPickedSongs(updated);
    } catch (err) {
      Alert.alert(
        'File Picker Error',
        err instanceof Error ? err.message : 'Could not pick audio files.'
      );
    }
  }, [pickedSongs]);

  const handleRemovePicked = useCallback(
    async (songId: string) => {
      const next = await removePickedLocalSong(pickedSongs, songId);
      setPickedSongs(next);
    },
    [pickedSongs]
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <AppHeader
        title="Local Music"
        subtitle="Offline MP3, M4A, FLAC & device audio"
      />

      {/* Action Buttons */}
      <View style={styles.actionRow}>
        <Pressable
          onPress={handleScanDevice}
          disabled={scanning}
          style={[styles.actionBtn, styles.primaryAction]}
        >
          {scanning ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Ionicons name="scan-outline" size={18} color="#ffffff" />
          )}
          <Text style={styles.actionText}>
            {scanning ? 'Scanning...' : 'Scan Phone'}
          </Text>
        </Pressable>

        <Pressable
          onPress={handlePickFiles}
          style={[styles.actionBtn, styles.secondaryAction]}
        >
          <Feather name="folder-plus" size={17} color="#ffffff" />
          <Text style={styles.actionText}>Pick Files</Text>
        </Pressable>

        {allLocalSongs.length > 0 && (
          <Pressable
            onPress={() => playPlaylistFromStart(allLocalSongs, true)}
            style={[styles.actionBtn, styles.shuffleAction]}
            accessibilityLabel="Shuffle local tracks"
          >
            <Feather name="shuffle" size={17} color="#ffffff" />
          </Pressable>
        )}
      </View>

      {/* Filter Input */}
      {(pickedSongs.length > 0 || scannedSongs.length > 0) && (
        <View style={styles.filterWrap}>
          <Feather name="filter" size={16} color="#8e8e98" />
          <TextInput
            value={filterText}
            onChangeText={setFilterText}
            placeholder="Filter local tracks..."
            placeholderTextColor="#7a7a85"
            style={styles.filterInput}
          />
          {filterText.length > 0 && (
            <Pressable onPress={() => setFilterText('')} hitSlop={8}>
              <Feather name="x-circle" size={16} color="#8e8e98" />
            </Pressable>
          )}
        </View>
      )}

      <FlatList
        data={allLocalSongs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          allLocalSongs.length === 0 && styles.emptyContent,
        ]}
        renderItem={({ item }) => (
          <SongItem
            song={item}
            isCurrent={playingSongId === item.id}
            isPlaying={isPlaying}
            canRemoveLocal={item.id.startsWith('picked-')}
            onPlayPause={(song) => handlePlayPause(song, allLocalSongs)}
            onAddToQueue={addToQueue}
            onDelete={handleRemovePicked}
          />
        )}
        ListEmptyComponent={
          <View style={styles.centerState}>
            <Ionicons name="phone-portrait-outline" size={58} color="#3a3a45" />
            <Text style={styles.emptyTitle}>Play offline music on your phone</Text>
            <Text style={styles.stateText}>
              Tap Scan Phone to load MP3/M4A/FLAC songs stored on your device, or Pick Files to browse Downloads and folders.
            </Text>
          </View>
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#101014',
  },
  actionRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
  },
  primaryAction: {
    flex: 1,
    backgroundColor: '#059669',
  },
  secondaryAction: {
    flex: 1,
    backgroundColor: '#252530',
    borderWidth: 1,
    borderColor: '#363645',
  },
  shuffleAction: {
    backgroundColor: '#7c2ae8',
    paddingHorizontal: 16,
  },
  actionText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '700',
  },
  filterWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a22',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2a2a36',
    marginHorizontal: 16,
    marginBottom: 10,
    paddingHorizontal: 12,
    height: 42,
    gap: 8,
  },
  filterInput: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    paddingVertical: 0,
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
});
