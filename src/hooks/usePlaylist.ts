import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { isRadioStreamUrl } from '@/context/MusicPlayerContext';
import {
  addRadioToDatabase,
  addSongToPlaylist,
  loadGuestRadioStations,
  loadLastBackupPlaylist,
  loadLastBackupRadioStations,
  removeRadioFromDatabase,
  removeSongFromPlaylist,
  saveGuestRadioStations,
  subscribeToPlaylist,
  subscribeToRadioStations,
} from '@/services/playlistDb';
import type { PlaylistMap, Song } from '@/types/music';

interface MapState {
  uid: string;
  data: PlaylistMap | null;
  loading: boolean;
  error: string | null;
  fromCloud: boolean;
}

export function usePlaylist() {
  const { user, loading: authLoading } = useAuth();
  const uid = user?.uid ?? null;

  const [songState, setSongState] = useState<MapState | null>(null);
  const [radioState, setRadioState] = useState<MapState | null>(null);
  const [backupSongs, setBackupSongs] = useState<PlaylistMap | null>(null);
  const [backupRadio, setBackupRadio] = useState<PlaylistMap | null>(null);
  const [guestRadioMap, setGuestRadioMap] = useState<PlaylistMap>({});

  // Load local backups & guest radio stations immediately on startup
  useEffect(() => {
    let active = true;

    loadLastBackupPlaylist().then((backup) => {
      if (active && backup?.playlist) {
        setBackupSongs(backup.playlist);
      }
    });

    loadLastBackupRadioStations().then((backup) => {
      if (active && backup?.stations) {
        setBackupRadio(backup.stations);
      }
    });

    loadGuestRadioStations().then((guestMap) => {
      if (active) {
        setGuestRadioMap(guestMap);
      }
    });

    return () => {
      active = false;
    };
  }, []);

  // Subscribe to Firebase song playlist & radio stations once authenticated
  useEffect(() => {
    if (!uid) return;

    const unsubSongs = subscribeToPlaylist(
      uid,
      (val) => {
        setSongState({
          uid,
          data: val,
          loading: false,
          error: null,
          fromCloud: true,
        });
        setBackupSongs(val);
      },
      (err) => {
        setSongState((prev) => ({
          uid,
          data: prev?.uid === uid ? prev.data : null,
          loading: false,
          error: err.message,
          fromCloud: prev?.uid === uid ? prev.fromCloud : false,
        }));
      },
      (hasCache) => {
        if (!hasCache) {
          setSongState((prev) =>
            prev?.uid === uid
              ? prev
              : {
                  uid,
                  data: null,
                  loading: true,
                  error: null,
                  fromCloud: false,
                }
          );
        }
      }
    );

    const unsubRadio = subscribeToRadioStations(
      uid,
      (val) => {
        setRadioState({
          uid,
          data: val,
          loading: false,
          error: null,
          fromCloud: true,
        });
        setBackupRadio(val);
      },
      (err) => {
        setRadioState((prev) => ({
          uid,
          data: prev?.uid === uid ? prev.data : null,
          loading: false,
          error: err.message,
          fromCloud: prev?.uid === uid ? prev.fromCloud : false,
        }));
      },
      (hasCache) => {
        if (!hasCache) {
          setRadioState((prev) =>
            prev?.uid === uid
              ? prev
              : {
                  uid,
                  data: null,
                  loading: true,
                  error: null,
                  fromCloud: false,
                }
          );
        }
      }
    );

    return () => {
      unsubSongs();
      unsubRadio();
    };
  }, [uid]);

  const activeSongState = uid && songState?.uid === uid ? songState : null;
  const activeRadioState = uid && radioState?.uid === uid ? radioState : null;

  const playlist = activeSongState
    ? activeSongState.data
    : authLoading
      ? backupSongs
      : null;

  const cloudRadioMap = activeRadioState
    ? activeRadioState.data
    : authLoading
      ? backupRadio
      : null;

  const loading =
    Boolean(uid) &&
    (activeSongState === null || activeSongState.loading) &&
    !backupSongs;
  const error = activeSongState?.error ?? null;
  const isCloudSynced = Boolean(activeSongState?.fromCloud);

  // Library only contains songs (never radio stations)
  const playlistSongs: Song[] = useMemo(() => {
    if (!playlist) return [];
    return Object.keys(playlist)
      .map((id) => ({ id, ...playlist[id] }))
      .filter((song) => !isRadioStreamUrl(song.url, song.source));
  }, [playlist]);

  // Saved radio stations: Firebase radioStations/{uid} + any legacy radio items in playlist/{uid} (or guest local storage when unregistered)
  const savedRadioStations: Song[] = useMemo(() => {
    if (!uid && !authLoading) {
      return Object.keys(guestRadioMap).map((id) => ({
        id,
        ...guestRadioMap[id],
        source: 'radio' as const,
      }));
    }

    const merged: Record<string, Song> = {};
    if (playlist) {
      for (const id of Object.keys(playlist)) {
        const item = { id, ...playlist[id] };
        if (isRadioStreamUrl(item.url, item.source)) {
          merged[id] = { ...item, source: 'radio' };
        }
      }
    }
    if (cloudRadioMap) {
      for (const id of Object.keys(cloudRadioMap)) {
        merged[id] = { id, ...cloudRadioMap[id], source: 'radio' };
      }
    }
    return Object.values(merged);
  }, [uid, authLoading, guestRadioMap, playlist, cloudRadioMap]);

  const isLiked = useCallback(
    (songId: string) => Boolean(playlist && playlist[songId]),
    [playlist]
  );

  const isRadioSaved = useCallback(
    (stationId: string) =>
      savedRadioStations.some((station) => station.id === stationId),
    [savedRadioStations]
  );

  const saveRadioStation = useCallback(
    async (station: Song) => {
      const radioItem: Song = { ...station, source: 'radio' };
      if (!uid) {
        const nextMap: PlaylistMap = {
          ...guestRadioMap,
          [radioItem.id]: {
            name: radioItem.name,
            image: radioItem.image,
            artist: radioItem.artist,
            album: radioItem.album,
            url: radioItem.url,
            source: 'radio',
          },
        };
        setGuestRadioMap(nextMap);
        await saveGuestRadioStations(nextMap);
        return;
      }
      await addRadioToDatabase(uid, radioItem);
    },
    [uid, guestRadioMap]
  );

  const deleteRadioStation = useCallback(
    async (stationId: string) => {
      if (!uid) {
        const nextMap: PlaylistMap = { ...guestRadioMap };
        delete nextMap[stationId];
        setGuestRadioMap(nextMap);
        await saveGuestRadioStations(nextMap);
        return;
      }
      await removeRadioFromDatabase(uid, stationId);
    },
    [uid, guestRadioMap]
  );

  const likeSong = useCallback(
    async (song: Song) => {
      if (isRadioStreamUrl(song.url, song.source)) {
        await saveRadioStation(song);
        return;
      }
      if (!uid) {
        throw new Error('Sign in to sync your song playlist with Firebase.');
      }
      await addSongToPlaylist(uid, song);
    },
    [uid, saveRadioStation]
  );

  const deleteSong = useCallback(
    async (songId: string) => {
      if (!uid) return;
      await removeSongFromPlaylist(uid, songId);
    },
    [uid]
  );

  return {
    playlist,
    playlistSongs,
    savedRadioStations,
    loading,
    error,
    isCloudSynced,
    isLiked,
    isRadioSaved,
    likeSong,
    deleteSong,
    saveRadioStation,
    deleteRadioStation,
  };
}
