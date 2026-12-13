export type SongSource = 'cloud' | 'radio' | 'local';

export interface Song {
  id: string;
  name: string;
  artist: string;
  album: string;
  image: string;
  url: string;
  source?: SongSource;
  duration?: number;
}

export interface PlaylistMap {
  [songId: string]: Omit<Song, 'id'>;
}
