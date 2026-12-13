import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import {
  AssetField,
  MediaType,
  Query,
  requestPermissionsAsync,
} from 'expo-media-library';
import type { Song } from '@/types/music';

const PICKED_LOCAL_KEY = 'local_picked_songs_v1';
const SCANNED_LOCAL_KEY = 'local_scanned_songs_v1';

const LOCAL_ARTWORK =
  'https://placehold.co/300x300/182825/6ee7b7.png?text=LOCAL';

function parseAudioFilename(filename: string): {
  title: string;
  artist: string;
} {
  const withoutExt = filename.replace(/\.[^/.]+$/, '').replace(/_/g, ' ').trim();
  const dashIdx = withoutExt.indexOf(' - ');
  if (dashIdx > 0 && dashIdx < withoutExt.length - 3) {
    return {
      artist: withoutExt.slice(0, dashIdx).trim(),
      title: withoutExt.slice(dashIdx + 3).trim(),
    };
  }
  return {
    title: withoutExt || 'Audio Track',
    artist: 'Local Device Audio',
  };
}

export async function loadCachedLocalSongs(): Promise<{
  scanned: Song[];
  picked: Song[];
}> {
  try {
    const [scannedRaw, pickedRaw] = await Promise.all([
      AsyncStorage.getItem(SCANNED_LOCAL_KEY),
      AsyncStorage.getItem(PICKED_LOCAL_KEY),
    ]);
    return {
      scanned: scannedRaw ? (JSON.parse(scannedRaw) as Song[]) : [],
      picked: pickedRaw ? (JSON.parse(pickedRaw) as Song[]) : [],
    };
  } catch {
    return { scanned: [], picked: [] };
  }
}

export async function scanDeviceAudio(): Promise<Song[]> {
  if (Platform.OS === 'web') {
    throw new Error(
      'Automatic device scanning is only available on mobile. Use "Pick Audio Files" on web.'
    );
  }

  const permission = await requestPermissionsAsync(false, ['audio']);
  if (!permission.granted) {
    throw new Error(
      'Audio permission is required to scan music stored on your phone.'
    );
  }

  const assets = await new Query()
    .eq(AssetField.MEDIA_TYPE, MediaType.AUDIO)
    .orderBy({ key: AssetField.CREATION_TIME, ascending: false })
    .limit(250)
    .exe();

  const songs: Song[] = [];
  const batchSize = 20;

  for (let i = 0; i < assets.length; i += batchSize) {
    const batch = assets.slice(i, i + batchSize);
    const infos = await Promise.all(
      batch.map(async (asset) => {
        try {
          return await asset.getInfo();
        } catch {
          return null;
        }
      })
    );

    for (const info of infos) {
      if (!info || !info.uri) continue;
      // Skip tiny notification/ringtone clips under 5 seconds
      if (typeof info.duration === 'number' && info.duration > 0 && info.duration < 5) {
        continue;
      }
      const { title, artist } = parseAudioFilename(info.filename || 'Track');
      songs.push({
        id: `local-${info.id}`,
        name: title,
        artist,
        album: 'On This Device',
        image: LOCAL_ARTWORK,
        url: info.uri,
        source: 'local',
        duration: info.duration ?? undefined,
      });
    }
  }

  await AsyncStorage.setItem(SCANNED_LOCAL_KEY, JSON.stringify(songs)).catch(
    () => {}
  );
  return songs;
}

export async function pickLocalAudioFiles(
  existingPicked: Song[]
): Promise<Song[]> {
  const result = await DocumentPicker.getDocumentAsync({
    type: 'audio/*',
    multiple: true,
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.length) {
    return existingPicked;
  }

  const merged = [...existingPicked];
  for (const file of result.assets) {
    if (!file.uri) continue;
    const { title, artist } = parseAudioFilename(file.name || 'Audio File');
    const alreadyExists = merged.some(
      (s) => s.url === file.uri || s.name === title
    );
    if (!alreadyExists) {
      merged.unshift({
        id: `picked-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: title,
        artist,
        album: 'Picked File',
        image: LOCAL_ARTWORK,
        url: file.uri,
        source: 'local',
      });
    }
  }

  await AsyncStorage.setItem(PICKED_LOCAL_KEY, JSON.stringify(merged)).catch(
    () => {}
  );
  return merged;
}

export async function removePickedLocalSong(
  existingPicked: Song[],
  songId: string
): Promise<Song[]> {
  const next = existingPicked.filter((s) => s.id !== songId);
  await AsyncStorage.setItem(PICKED_LOCAL_KEY, JSON.stringify(next)).catch(
    () => {}
  );
  return next;
}
