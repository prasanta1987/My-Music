import { Platform } from 'react-native';
import CryptoJS from 'crypto-js';
import type { Song } from '@/types/music';

interface SaavnImage {
  quality?: string;
  url?: string;
  link?: string;
}

interface SaavnDownloadUrl {
  quality?: string;
  url?: string;
  link?: string;
}

interface SaavnArtist {
  name?: string;
}

interface WrapperSong {
  id: string;
  name?: string;
  album?: { name?: string };
  artists?: { primary?: SaavnArtist[] };
  primaryArtists?: string;
  image?: SaavnImage[];
  downloadUrl?: SaavnDownloadUrl[];
  duration?: string | number;
}

interface DirectJioSaavnSong {
  id: string;
  song?: string;
  title?: string;
  album?: string;
  primary_artists?: string;
  singers?: string;
  music?: string;
  image?: string;
  encrypted_media_url?: string;
  media_preview_url?: string;
  '320kbps'?: string | boolean;
  duration?: string | number;
}

const FALLBACK_ARTWORK = 'https://placehold.co/300x300/1e1e1e/ffffff.png';
const JIOSAAVN_DES_KEY = CryptoJS.enc.Utf8.parse('38346591');

function decodeHtmlEntities(text: string): string {
  return text
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

function decryptMediaUrl(encrypted: string, is320kbps: boolean): string {
  try {
    const decrypted = CryptoJS.DES.decrypt(encrypted, JIOSAAVN_DES_KEY, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7,
    }).toString(CryptoJS.enc.Utf8);

    if (!decrypted || !decrypted.startsWith('http')) {
      return '';
    }
    if (is320kbps) {
      return decrypted.replace('_96.mp4', '_320.mp4');
    }
    return decrypted.replace('_96.mp4', '_160.mp4');
  } catch {
    return '';
  }
}

function mapWrapperSongs(results: WrapperSong[]): Song[] {
  return results.map((song) => {
    const artistList = song.artists?.primary ?? [];
    const artistFromArray = artistList
      .map((a) => a.name)
      .filter(Boolean)
      .join(', ');
    const artistName = artistFromArray || song.primaryArtists || 'Unknown Artist';

    const lastImage = song.image?.[song.image.length - 1];
    const imageUrl = lastImage?.url || lastImage?.link || FALLBACK_ARTWORK;

    const lastDownload = song.downloadUrl?.[song.downloadUrl.length - 1];
    const streamUrl = lastDownload?.url || lastDownload?.link || '';

    const parsedDuration = Number(song.duration);

    return {
      id: song.id,
      name: decodeHtmlEntities(song.name || 'Unknown Track'),
      artist: decodeHtmlEntities(artistName),
      album: decodeHtmlEntities(song.album?.name || 'Unknown Album'),
      image: imageUrl.replace('http://', 'https://'),
      url: streamUrl.replace('http://', 'https://'),
      source: 'cloud',
      duration:
        Number.isFinite(parsedDuration) && parsedDuration > 0
          ? parsedDuration
          : undefined,
    };
  });
}

async function searchDirectJioSaavn(query: string): Promise<Song[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(
      `https://www.jiosaavn.com/api.php?__call=search.getResults&_format=json&_marker=0&cc=in&includeMetaTags=1&n=25&q=${encodeURIComponent(query)}`,
      {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0',
        },
      }
    );
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`Direct JioSaavn returned ${res.status}`);
    }

    const data = (await res.json()) as { results?: DirectJioSaavnSong[] };
    const results = data?.results ?? [];

    return results
      .map((item): Song | null => {
        const is320 = item['320kbps'] === 'true' || item['320kbps'] === true;
        const streamUrl = item.encrypted_media_url
          ? decryptMediaUrl(item.encrypted_media_url, is320)
          : item.media_preview_url || '';

        if (!streamUrl) return null;

        const art = (item.image || FALLBACK_ARTWORK)
          .replace('-150x150.jpg', '-500x500.jpg')
          .replace('-50x50.jpg', '-500x500.jpg')
          .replace('http://', 'https://');

        const parsedDuration = Number(item.duration);

        return {
          id: item.id,
          name: decodeHtmlEntities(item.song || item.title || 'Unknown Track'),
          artist: decodeHtmlEntities(
            item.primary_artists || item.singers || item.music || 'Unknown Artist'
          ),
          album: decodeHtmlEntities(item.album || 'Unknown Album'),
          image: art,
          url: streamUrl.replace('http://', 'https://'),
          source: 'cloud',
          duration:
            Number.isFinite(parsedDuration) && parsedDuration > 0
              ? parsedDuration
              : undefined,
        };
      })
      .filter((s): s is Song => s !== null);
  } finally {
    clearTimeout(timeout);
  }
}

async function searchWrapperEndpoint(endpointUrl: string): Promise<Song[]> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);

  try {
    const res = await fetch(endpointUrl, { signal: controller.signal });
    clearTimeout(timeout);

    if (!res.ok) {
      throw new Error(`Wrapper endpoint returned ${res.status}`);
    }

    const data = (await res.json()) as {
      data?: { results?: WrapperSong[] };
    };
    const results = data?.data?.results ?? [];
    return mapWrapperSongs(results);
  } finally {
    clearTimeout(timeout);
  }
}

export async function searchSaavnSongs(query: string): Promise<Song[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const encoded = encodeURIComponent(trimmed);
  const attempts: (() => Promise<Song[]>)[] = [];

  // On native mobile, query JioSaavn directly first (no shared third-party rate limits)
  if (Platform.OS !== 'web') {
    attempts.push(() => searchDirectJioSaavn(trimmed));
  }

  // Working community mirrors as primary on web / fallback on mobile
  attempts.push(() =>
    searchWrapperEndpoint(
      `https://jiosaavn-api-privatecvc2.vercel.app/search/songs?query=${encoded}`
    )
  );
  attempts.push(() =>
    searchWrapperEndpoint(
      `https://saavn.sumit.co/api/search/songs?query=${encoded}`
    )
  );

  let lastError: unknown = null;
  for (const attempt of attempts) {
    try {
      const songs = await attempt();
      if (songs.length > 0) {
        return songs;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (lastError) {
    throw lastError instanceof Error
      ? lastError
      : new Error('All music search endpoints are currently unavailable.');
  }

  return [];
}
