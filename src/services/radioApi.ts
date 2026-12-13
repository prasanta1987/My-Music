import type { Song } from '@/types/music';

interface RadioBrowserStation {
  stationuuid: string;
  name: string;
  url_resolved?: string;
  url?: string;
  favicon?: string;
  country?: string;
  tags?: string;
  codec?: string;
  bitrate?: number;
}

const RADIO_MIRRORS = [
  'https://de1.api.radio-browser.info',
  'https://at1.api.radio-browser.info',
  'https://nl1.api.radio-browser.info',
];

const DEFAULT_RADIO_ARTWORK =
  'https://placehold.co/300x300/2a1647/e0c3fc.png?text=RADIO';

export const CURATED_RADIO_STATIONS: Song[] = [
  {
    id: 'radio-somafm-groovesalad',
    name: 'SomaFM Groove Salad',
    artist: 'Ambient & Downtempo Beats',
    album: 'SomaFM • 128k MP3',
    image: 'https://somafm.com/img3/groovesalad-400.jpg',
    url: 'https://ice1.somafm.com/groovesalad-128-mp3',
    source: 'radio',
  },
  {
    id: 'radio-somafm-lush',
    name: 'SomaFM Lush',
    artist: 'Sensuous & Mellow Vocals',
    album: 'SomaFM • 128k MP3',
    image: 'https://somafm.com/img3/lush-400.jpg',
    url: 'https://ice1.somafm.com/lush-128-mp3',
    source: 'radio',
  },
  {
    id: 'radio-somafm-defcon',
    name: 'SomaFM DEF CON Radio',
    artist: 'Electronic & Synthwave',
    album: 'SomaFM • 128k MP3',
    image: 'https://somafm.com/img3/defcon-400.jpg',
    url: 'https://ice1.somafm.com/defcon-128-mp3',
    source: 'radio',
  },
  {
    id: 'radio-somafm-beatblender',
    name: 'SomaFM Beat Blender',
    artist: 'Deep House & Chill Electronica',
    album: 'SomaFM • 128k MP3',
    image: 'https://somafm.com/img3/beatblender-400.jpg',
    url: 'https://ice1.somafm.com/beatblender-128-mp3',
    source: 'radio',
  },
  {
    id: 'radio-somafm-folkfwd',
    name: 'SomaFM Folk Forward',
    artist: 'Indie Folk & Acoustic',
    album: 'SomaFM • 128k MP3',
    image: 'https://somafm.com/img3/folkfwd-400.jpg',
    url: 'https://ice1.somafm.com/folkfwd-128-mp3',
    source: 'radio',
  },
  {
    id: 'radio-somafm-sonicuniverse',
    name: 'SomaFM Sonic Universe',
    artist: 'Nu-Jazz & Avant Groove',
    album: 'SomaFM • 128k MP3',
    image: 'https://somafm.com/img3/sonicuniverse-400.jpg',
    url: 'https://ice1.somafm.com/sonicuniverse-128-mp3',
    source: 'radio',
  },
];

function mapStationToSong(station: RadioBrowserStation): Song | null {
  const streamUrl = (station.url_resolved || station.url || '').trim();
  if (!streamUrl) return null;

  const metaParts: string[] = [];
  if (station.country) metaParts.push(station.country);
  if (station.codec) metaParts.push(station.codec.toUpperCase());
  if (station.bitrate) metaParts.push(`${station.bitrate}k`);

  const tags = station.tags
    ? station.tags
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 2)
        .join(' • ')
    : '';

  return {
    id: `radio-${station.stationuuid}`,
    name: station.name?.trim() || 'Live Radio',
    artist: tags || 'Live Internet Radio',
    album: metaParts.join(' • ') || 'Live Stream',
    image: station.favicon?.trim() || DEFAULT_RADIO_ARTWORK,
    url: streamUrl,
    source: 'radio',
  };
}

export async function fetchRadioStations(options: {
  query?: string;
  tag?: string;
  limit?: number;
}): Promise<Song[]> {
  const { query = '', tag = '', limit = 30 } = options;

  const params = new URLSearchParams({
    limit: String(limit),
    hidebroken: 'true',
    order: 'clickcount',
    reverse: 'true',
  });

  if (query.trim()) {
    params.set('name', query.trim());
  }
  if (tag.trim()) {
    params.set('tag', tag.trim().toLowerCase());
  }

  for (const base of RADIO_MIRRORS) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 7000);
      const res = await fetch(
        `${base}/json/stations/search?${params.toString()}`,
        { signal: controller.signal }
      );
      clearTimeout(timeout);

      if (!res.ok) continue;
      const list = (await res.json()) as RadioBrowserStation[];
      const mapped = list
        .map(mapStationToSong)
        .filter((s): s is Song => s !== null);
      if (mapped.length > 0) {
        return mapped;
      }
    } catch {
      // Try next mirror
    }
  }

  // Fallback to curated stations filtered locally if network/mirrors fail
  const q = (query || tag).trim().toLowerCase();
  if (!q) return CURATED_RADIO_STATIONS;
  return CURATED_RADIO_STATIONS.filter(
    (s) =>
      s.name.toLowerCase().includes(q) || s.artist.toLowerCase().includes(q)
  );
}
