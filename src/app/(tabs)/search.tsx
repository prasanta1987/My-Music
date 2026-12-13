import { useCallback, useState } from 'react';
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
import { router } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useMusicPlayer } from '@/context/MusicPlayerContext';
import { usePlaylist } from '@/hooks/usePlaylist';
import { searchSaavnSongs } from '@/services/saavnApi';
import { AppHeader } from '@/components/AppHeader';
import { SongItem } from '@/components/SongItem';
import type { Song } from '@/types/music';

const DISCOVERY_CHIPS = [
  'Trending Hindi',
  'Arijit Singh',
  'Lo-Fi Beats',
  'Punjabi Hits',
  '90s Bollywood',
  'English Pop',
  'Road Trip',
  'Instrumental',
];

export default function SearchScreen() {
  const { user } = useAuth();
  const {
    playingSongId,
    isPlaying,
    handlePlayPause,
    addToQueue,
    setSongs,
  } = useMusicPlayer();
  const { isLiked, likeSong, deleteSong } = usePlaylist();

  const [searchText, setSearchText] = useState('');
  const [results, setResults] = useState<Song[]>([]);
  const [searching, setSearching] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeChip, setActiveChip] = useState<string | null>(null);

  const runSearch = useCallback(
    async (text: string) => {
      const q = text.trim();
      if (!q) return;

      setSearching(true);
      setErrorMsg(null);
      try {
        const fetched = await searchSaavnSongs(q);
        setResults(fetched);
        setSongs(fetched);
        if (fetched.length === 0) {
          setErrorMsg('No tracks found. Try a different keyword.');
        }
      } catch {
        setErrorMsg('Search failed. Check your internet connection.');
      } finally {
        setSearching(false);
      }
    },
    [setSongs]
  );

  const handleChipPress = (chip: string) => {
    setActiveChip(chip);
    setSearchText(chip);
    runSearch(chip);
  };

  const handleLike = useCallback(
    async (song: Song) => {
      if (!user) {
        router.push('/auth');
        return;
      }
      try {
        await likeSong(song);
      } catch (err) {
        Alert.alert(
          'Save Failed',
          err instanceof Error ? err.message : 'Could not save track.'
        );
      }
    },
    [user, likeSong]
  );

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <AppHeader title="Search" subtitle="Stream online tracks & save to cloud" />

      {/* Search Bar */}
      <View style={styles.searchRow}>
        <View style={styles.inputWrap}>
          <Feather name="search" size={18} color="#8e8e98" />
          <TextInput
            value={searchText}
            onChangeText={(t) => {
              setSearchText(t);
              if (activeChip && t !== activeChip) setActiveChip(null);
            }}
            onSubmitEditing={() => runSearch(searchText)}
            placeholder="Songs, artists, albums..."
            placeholderTextColor="#7a7a85"
            returnKeyType="search"
            style={styles.input}
          />
          {searchText.length > 0 && (
            <Pressable
              onPress={() => {
                setSearchText('');
                setActiveChip(null);
                setResults([]);
                setErrorMsg(null);
              }}
              hitSlop={8}
            >
              <Feather name="x-circle" size={18} color="#8e8e98" />
            </Pressable>
          )}
        </View>

        <Pressable
          onPress={() => runSearch(searchText)}
          disabled={searching || !searchText.trim()}
          style={[
            styles.searchBtn,
            (!searchText.trim() || searching) && styles.disabledBtn,
          ]}
        >
          {searching ? (
            <ActivityIndicator size="small" color="#ffffff" />
          ) : (
            <Feather name="arrow-right" size={20} color="#ffffff" />
          )}
        </Pressable>
      </View>

      {/* Discovery Chips */}
      <View style={styles.chipsContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          {DISCOVERY_CHIPS.map((chip) => {
            const active = activeChip === chip;
            return (
              <Pressable
                key={chip}
                onPress={() => handleChipPress(chip)}
                style={[styles.chip, active && styles.chipActive]}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {chip}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {errorMsg && (
        <View style={styles.errorBanner}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      {searching && results.length === 0 ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color="#a864ff" />
          <Text style={styles.stateText}>Searching online catalog...</Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            results.length === 0 && styles.emptyContent,
          ]}
          renderItem={({ item }) => (
            <SongItem
              song={item}
              isCurrent={playingSongId === item.id}
              isPlaying={isPlaying}
              isLiked={isLiked(item.id)}
              canSave
              onPlayPause={(song) => handlePlayPause(song, results)}
              onAddToQueue={addToQueue}
              onLike={handleLike}
              onDelete={deleteSong}
            />
          )}
          ListEmptyComponent={
            <View style={styles.centerState}>
              <Ionicons name="search-circle-outline" size={64} color="#3a3a45" />
              <Text style={styles.emptyTitle}>Find any song</Text>
              <Text style={styles.stateText}>
                Search by track, artist, or tap any quick mood chip above to start streaming.
              </Text>
            </View>
          }
        />
      )}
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
    paddingHorizontal: 14,
    height: 46,
    gap: 8,
  },
  input: {
    flex: 1,
    color: '#ffffff',
    fontSize: 15,
    paddingVertical: 0,
  },
  searchBtn: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: '#7c2ae8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: {
    opacity: 0.45,
  },
  chipsContainer: {
    marginBottom: 10,
  },
  chipsScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: '#1a1a22',
    borderWidth: 1,
    borderColor: '#2a2a34',
  },
  chipActive: {
    backgroundColor: '#7c2ae8',
    borderColor: '#7c2ae8',
  },
  chipText: {
    color: '#c4c4cf',
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: '#ffffff',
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
  },
  stateText: {
    color: '#8e8e98',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
