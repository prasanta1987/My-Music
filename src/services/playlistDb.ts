import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { onValue, ref, set, update } from 'firebase/database';
import { auth, db } from '@/config/firebase';
import type { PlaylistMap, Song } from '@/types/music';

const CACHE_PREFIX = 'rtdb_playlist_';
const LAST_UID_KEY = 'rtdb_last_playlist_uid_v1';
const RADIO_CACHE_PREFIX = 'rtdb_radio_';
const LAST_RADIO_UID_KEY = 'rtdb_last_radio_uid_v1';
const GUEST_RADIO_KEY = 'guest_saved_radio_v1';

function generateHexKey(byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis.crypto?.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export async function loadLastBackupPlaylist(): Promise<{
  uid: string;
  playlist: PlaylistMap;
} | null> {
  try {
    const uid = await AsyncStorage.getItem(LAST_UID_KEY);
    if (!uid) return null;
    const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    return { uid, playlist: JSON.parse(raw) as PlaylistMap };
  } catch {
    return null;
  }
}

export async function loadLastBackupRadioStations(): Promise<{
  uid: string;
  stations: PlaylistMap;
} | null> {
  try {
    const uid = await AsyncStorage.getItem(LAST_RADIO_UID_KEY);
    if (!uid) return null;
    const raw = await AsyncStorage.getItem(`${RADIO_CACHE_PREFIX}${uid}`);
    if (!raw) return null;
    return { uid, stations: JSON.parse(raw) as PlaylistMap };
  } catch {
    return null;
  }
}

export async function loadGuestRadioStations(): Promise<PlaylistMap> {
  try {
    const raw = await AsyncStorage.getItem(GUEST_RADIO_KEY);
    return raw ? (JSON.parse(raw) as PlaylistMap) : {};
  } catch {
    return {};
  }
}

export async function saveGuestRadioStations(
  stations: PlaylistMap
): Promise<void> {
  try {
    await AsyncStorage.setItem(GUEST_RADIO_KEY, JSON.stringify(stations));
  } catch {
    // Ignore storage error
  }
}

function subscribeToRtdbMap(
  path: string,
  cachePrefix: string,
  lastUidKey: string,
  uid: string,
  onData: (map: PlaylistMap | null) => void,
  onError: (err: Error) => void,
  onCacheLoaded?: (hasCache: boolean) => void
): () => void {
  const cacheKey = `${cachePrefix}${uid}`;
  let active = true;

  AsyncStorage.setItem(lastUidKey, uid).catch(() => {});

  AsyncStorage.getItem(cacheKey)
    .then((cached) => {
      if (!active) return;
      if (cached) {
        try {
          onData(JSON.parse(cached) as PlaylistMap);
          onCacheLoaded?.(true);
          return;
        } catch {
          // Ignore corrupted cache
        }
      }
      onCacheLoaded?.(false);
    })
    .catch(() => {
      if (active) onCacheLoaded?.(false);
    });

  const dbRef = ref(db, path);
  const unsubscribe = onValue(
    dbRef,
    (snapshot) => {
      if (!active) return;
      const val = snapshot.val() as PlaylistMap | null;
      onData(val);
      if (val) {
        AsyncStorage.setItem(cacheKey, JSON.stringify(val)).catch(() => {});
      } else {
        AsyncStorage.removeItem(cacheKey).catch(() => {});
      }
    },
    (err) => {
      if (active) onError(err);
    }
  );

  return () => {
    active = false;
    unsubscribe();
  };
}

export function subscribeToPlaylist(
  uid: string,
  onData: (playlist: PlaylistMap | null) => void,
  onError: (err: Error) => void,
  onCacheLoaded?: (hasCache: boolean) => void
): () => void {
  return subscribeToRtdbMap(
    `playlist/${uid}`,
    CACHE_PREFIX,
    LAST_UID_KEY,
    uid,
    onData,
    onError,
    onCacheLoaded
  );
}

export function subscribeToRadioStations(
  uid: string,
  onData: (stations: PlaylistMap | null) => void,
  onError: (err: Error) => void,
  onCacheLoaded?: (hasCache: boolean) => void
): () => void {
  return subscribeToRtdbMap(
    `radioStations/${uid}`,
    RADIO_CACHE_PREFIX,
    LAST_RADIO_UID_KEY,
    uid,
    onData,
    onError,
    onCacheLoaded
  );
}

export async function addSongToPlaylist(uid: string, song: Song): Promise<void> {
  const dbRef = ref(db, `playlist/${uid}`);
  await update(dbRef, {
    [song.id]: {
      name: song.name,
      image: song.image,
      artist: song.artist,
      album: song.album,
      url: song.url,
    },
  });
}

export async function removeSongFromPlaylist(
  uid: string,
  songId: string
): Promise<void> {
  const dbRef = ref(db, `playlist/${uid}/${songId}`);
  await set(dbRef, null);
}

export async function addRadioToDatabase(
  uid: string,
  station: Song
): Promise<void> {
  const dbRef = ref(db, `radioStations/${uid}`);
  await update(dbRef, {
    [station.id]: {
      name: station.name,
      image: station.image,
      artist: station.artist,
      album: station.album,
      url: station.url,
      source: 'radio',
    },
  });
}

export async function removeRadioFromDatabase(
  uid: string,
  stationId: string
): Promise<void> {
  await Promise.all([
    set(ref(db, `radioStations/${uid}/${stationId}`), null),
    set(ref(db, `playlist/${uid}/${stationId}`), null),
  ]);
}

export async function signInUser(
  email: string,
  password: string
): Promise<User> {
  const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
  return cred.user;
}

export async function signUpUser(
  email: string,
  password: string,
  displayName: string
): Promise<User> {
  const cred = await createUserWithEmailAndPassword(
    auth,
    email.trim(),
    password
  );
  await updateProfile(cred.user, { displayName: displayName.trim() });

  try {
    const apiKey = generateHexKey(16);
    const multiUpdate: Record<string, string> = {};
    multiUpdate[`userCred/UIDtoAPI/${cred.user.uid}/fbAPIKey`] = apiKey;
    multiUpdate[`userCred/APItoUID/${apiKey}/fbUID`] = cred.user.uid;
    await update(ref(db, '/'), multiUpdate);
  } catch (err) {
    await deleteUser(cred.user).catch(() => {});
    throw err;
  }

  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function getFirebaseErrorMessage(code?: string): string {
  switch (code) {
    case 'auth/invalid-credential':
      return 'Invalid email or password.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    case 'auth/user-not-found':
      return 'No account found with this email.';
    case 'auth/wrong-password':
      return 'Incorrect password.';
    case 'auth/email-already-in-use':
      return 'This email is already in use.';
    case 'auth/weak-password':
      return 'Password should be at least 6 characters.';
    case 'auth/network-request-failed':
      return 'Network error. Check your internet connection.';
    default:
      return code || 'Authentication failed. Please try again.';
  }
}
