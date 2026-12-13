import { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Feather, Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/context/AuthContext';
import { useMusicPlayer } from '@/context/MusicPlayerContext';
import { usePlaylist } from '@/hooks/usePlaylist';
import {
  CURATED_RADIO_STATIONS,
  fetchRadioStations,
} from '@/services/radioApi';
import { AppHeader } from '@/components/AppHeader';
import { SongItem } from '@/components/SongItem';
import { AddSongModal } from '@/components/AddSongModal';
import type { Song } from '@/types/music';

const RADIO_TAGS = [
  'Saved',
  'Featured',
  'Bollywood',
  'Lo-Fi',
  'Pop',
  'Chill',
  'Jazz',
  'Rock',
  'Electronic',
  'News',
];

export default function RadioScreen() {
  const { user } = useAuth();
  const {
    playingSongId,
    isPlaying,
    handlePlayPause,
    addToQueue,
    setSongs,
  } = useMusicPlayer();
  const {
    savedRadioStations,
    isRadioSaved,
    saveRadioStation,
    deleteRadioStation,
  } = usePlaylist();

  const [selectedTag, setSelectedTag] = useState('Featured');
  const [stationQuery, setStationQuery] = useState('');
  const [stations, setStations] = useState<Song[]>(CURATED_RADIO_STATIONS);
  const [loading, setLoading] = useState(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  const filteredSavedStations = useMemo(() => {
    const q = stationQuery.trim().toLowerCase();
    if (!q) return savedRadioStations;
    return savedRadioStations.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.artist.toLowerCase().includes(q) ||
        s.album.toLowerCase().includes(q)
    );
  }, [savedRadioStations, stationQuery]);

  const loadStations = useCallback(
    async (tag: string, query: string) => {
      if (tag === 'Saved') {
        return;
      }
      if (tag === 'Featured' && !query.trim()) {
        setStations(CURATED_RADIO_STATIONS);
        return;
      }
      setLoading(true);
      try {
        const list = await fetchRadioStations({
          tag: tag === 'Featured' ? '' : tag,
          query,
          limit: 30,
        });
        setStations(list);
        setSongs(list);
      } finally {
        setLoading(false);
      }
    },
    [setSongs]
  );

  const handleTagPress = (tag: string) => {
    setSelectedTag(tag);
    loadStations(tag, stationQuery);
  };

  const handleSaveStation = useCallback(
    async (station: Song) => {
      try {
        await saveRadioStation(station);
      } catch (err) {
        Alert.alert(
          'Save Failed',
          err instanceof Error ? err.message : 'Could not save station.'
        );
      }
    },
    [saveRadioStation]
  );

  const displayedStations =
    selectedTag === 'Saved' ? filteredSavedStations : stations;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <AppHeader
        title="Live Radio"
        subtitle={
          user
            ? 'Stations synced with Firebase'
            : 'Play & bookmark stations without sign-in'
        }
      />

      {/* Station Search + Custom URL Button */}
      <View style={styles.searchRow}>
        <View style={styles.inputWrap}>
          <Feather name="radio" size={17} color="#8e8e98" />
          <TextInput
            value={stationQuery}
            onChangeText={setStationQuery}
            onSubmitEditing={() => loadStations(selectedTag, stationQuery)}
            placeholder={
              selectedTag === 'Saved'
                ? 'Filter saved stations...'
                : 'Search radio stations...'
            }
            placeholderTextColor="#7a7a85"
            returnKeyType="search"
            style={styles.input}
          />
          {stationQuery.length > 0 && (
            <Pressable
              onPress={() => {
                setStationQuery('');
                loadStations(selectedTag, '');
              }}
              hitSlop={8}
            >
              <Feather name="x-circle" size={17} color="#8e8e98" />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => loadStations(selectedTag, stationQuery)}
          style={styles.goBtn}
        >
          <Feather name="search" size={18} color="#ffffff" />
        </Pressable>

        <Pressable
          onPress={() => setIsAddModalOpen(true)}
          style={styles.addUrlBtn}
          accessibilityLabel="Add custom radio URL"
        >
          <Feather name="plus" size={18} color="#ffffff" />
        </Pressable>
      </View>

      {/* Genre Tags */}
      <View style={styles.tagsWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tagsScroll}
        >
          {RADIO_TAGS.map((tag) => {
            const active = selectedTag === tag;
            return (
              <Pressable
                key={tag}
                onPress={() => handleTagPress(tag)}
                style={[styles.tagPill, active && styles.tagPillActive]}
              >
                <Text style={[styles.tagText, active && styles.tagTextActive]}>
                  {tag}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {loading && selectedTag !== 'Saved' ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#a864ff" />
          <Text style={styles.stateText}>Tuning radio directory...</Text>
        </View>
      ) : (
        <FlatList
          data={displayedStations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            displayedStations.length === 0 && styles.emptyContent,
          ]}
          renderItem={({ item }) => (
            <SongItem
              song={item}
              isCurrent={playingSongId === item.id}
              isPlaying={isPlaying}
              isLiked={isRadioSaved(item.id)}
              canSave
              onPlayPause={(song) => handlePlayPause(song, displayedStations)}
              onAddToQueue={addToQueue}
              onLike={handleSaveStation}
              onDelete={deleteRadioStation}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Ionicons name="radio-outline" size={58} color="#3a3a45" />
              <Text style={styles.emptyTitle}>
                {selectedTag === 'Saved'
                  ? 'No saved radio stations yet'
                  : 'No radio stations found'}
              </Text>
              <Text style={styles.stateText}>
                {selectedTag === 'Saved'
                  ? 'Tap the heart icon on any radio station or tap + above to add a custom stream URL.'
                  : 'Try another genre or tap + to add any direct audio stream URL.'}
              </Text>
            </View>
          }
        />
      )}

      <AddSongModal
        visible={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSave={async (song) => {
          await saveRadioStation({ ...song, source: 'radio' });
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
  searchRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 10,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1a1a22',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#2c2c38',
    paddingHorizontal: 12,
    height: 44,
    gap: 8,
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 14,
    paddingVertical: 0,
  },
  goBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#2a2a35',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addUrlBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#7c2ae8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tagsWrap: {
    marginBottom: 10,
  },
  tagsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  tagPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#1a1a22',
    borderWidth: 1,
    borderColor: '#2a2a34',
  },
  tagPillActive: {
    backgroundColor: '#dc2626',
    borderColor: '#dc2626',
  },
  tagText: {
    color: '#c4c4cf',
    fontSize: 12,
    fontWeight: '700',
  },
  tagTextActive: {
    color: '#ffffff',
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
  },
  stateText: {
    color: '#8e8e98',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
