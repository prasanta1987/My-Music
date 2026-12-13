import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { Feather } from '@expo/vector-icons';
import type { Song } from '@/types/music';

interface AddSongModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (song: Song) => Promise<void>;
}

export function AddSongModal({ visible, onClose, onSave }: AddSongModalProps) {
  const [title, setTitle] = useState('');
  const [album, setAlbum] = useState('');
  const [url, setUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const testPlayer = useAudioPlayer(null, { updateInterval: 300 });
  const testStatus = useAudioPlayerStatus(testPlayer);

  useEffect(() => {
    if (!visible) {
      try {
        testPlayer.pause();
      } catch {
        // Ignore cleanup errors
      }
    }
  }, [visible, testPlayer]);

  const handleClose = () => {
    try {
      testPlayer.pause();
    } catch {
      // Ignore cleanup errors
    }
    setTitle('');
    setAlbum('');
    setUrl('');
    setFormError(null);
    setSaving(false);
    onClose();
  };

  const handleTestPlay = () => {
    setFormError(null);
    const trimmedUrl = url.trim();
    if (!trimmedUrl) {
      setFormError('Enter an audio or radio stream URL to test.');
      return;
    }

    if (testStatus.playing || testStatus.isBuffering) {
      testPlayer.pause();
      return;
    }

    try {
      testPlayer.replace(trimmedUrl);
      testPlayer.play();
    } catch {
      setFormError('Could not play this URL. Check that it is a valid audio link.');
    }
  };

  const handleSave = async () => {
    setFormError(null);
    if (!title.trim() || !url.trim()) {
      setFormError('Please provide both a song title and an audio URL.');
      return;
    }

    setSaving(true);
    try {
      const newSong: Song = {
        id: Date.now().toString(),
        name: title.trim(),
        image: 'https://placehold.co/300x300/6a20c2/ffffff.png',
        artist: 'Manually Added',
        album: album.trim() || 'Unknown Album',
        url: url.trim(),
      };
      await onSave(newSong);
      handleClose();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Failed to save song to Firebase.'
      );
    } finally {
      setSaving(false);
    }
  };

  const testLabel = testStatus.error
    ? `Error: ${testStatus.error}`
    : testStatus.isBuffering
      ? 'Buffering...'
      : testStatus.playing
        ? 'Playing test audio...'
        : 'Test URL before saving';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <Pressable style={styles.overlay} onPress={handleClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.heading}>Add Song or Radio Stream</Text>

          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="Song or Station Title"
            placeholderTextColor="#7a7a7a"
            style={styles.input}
          />

          <TextInput
            value={album}
            onChangeText={setAlbum}
            placeholder="Album / Genre (Optional)"
            placeholderTextColor="#7a7a7a"
            style={styles.input}
          />

          <TextInput
            value={url}
            onChangeText={setUrl}
            placeholder="Audio Stream URL (e.g. https://.../stream.mp3)"
            placeholderTextColor="#7a7a7a"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            style={styles.input}
          />

          <Pressable onPress={handleTestPlay} style={styles.testBox}>
            {testStatus.isBuffering ? (
              <ActivityIndicator size="small" color="#8a30e2" />
            ) : (
              <Feather
                name={testStatus.playing ? 'pause-circle' : 'play-circle'}
                size={26}
                color="#8a30e2"
              />
            )}
            <Text style={styles.testText} numberOfLines={2}>
              {testLabel}
            </Text>
          </Pressable>

          {formError && <Text style={styles.errorText}>{formError}</Text>}

          <View style={styles.actions}>
            <Pressable
              onPress={handleClose}
              style={[styles.btn, styles.btnSecondary]}
              disabled={saving}
            >
              <Text style={styles.btnText}>Cancel</Text>
            </Pressable>

            <Pressable
              onPress={handleSave}
              style={[styles.btn, styles.btnPrimary]}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Text style={styles.btnText}>Save Song</Text>
              )}
            </Pressable>
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#1e1e1e',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#333333',
    gap: 12,
  },
  heading: {
    color: '#ffffff',
    fontSize: 19,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 4,
  },
  input: {
    backgroundColor: '#2a2a2a',
    color: '#ffffff',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#3a3a3a',
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  testBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#26262b',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#363640',
    padding: 12,
  },
  testText: {
    flex: 1,
    color: '#d0d0d0',
    fontSize: 14,
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: 13,
    textAlign: 'center',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  btn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnSecondary: {
    backgroundColor: '#3f3f46',
  },
  btnPrimary: {
    backgroundColor: '#6a20c2',
  },
  btnText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '700',
  },
});
