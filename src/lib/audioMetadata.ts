export interface ExtractedAudioMeta {
  title: string;
  artist: string;
  durationSec?: number;
}

export function formatDuration(seconds?: number): string {
  if (!seconds || !Number.isFinite(seconds) || seconds <= 0) return '--:--';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function parseTrackFileName(fileName: string, fallbackArtist = 'Unknown Artist'): {
  title: string;
  artist: string;
} {
  const base = fileName.replace(/\.(mp3|wav|ogg|m4a|aac|flac)$/i, '').replace(/[_]+/g, ' ').trim();
  if (!base) {
    return { title: 'Untitled Track', artist: fallbackArtist };
  }
  const dashSplit = base.split(/\s+[-–—]\s+/);
  if (dashSplit.length >= 2 && dashSplit[0].trim() && dashSplit.slice(1).join(' - ').trim()) {
    return {
      artist: dashSplit[0].trim().slice(0, 60),
      title: dashSplit.slice(1).join(' - ').trim().slice(0, 80),
    };
  }
  return {
    title: base.slice(0, 80),
    artist: fallbackArtist,
  };
}

export async function extractAudioMetadata(
  file: File,
  fallbackArtist = 'Unknown Artist'
): Promise<ExtractedAudioMeta> {
  const parsed = parseTrackFileName(file.name, fallbackArtist);

  if (typeof window === 'undefined' || typeof Audio === 'undefined') {
    return parsed;
  }

  const ephemeralUrl = URL.createObjectURL(file);
  try {
    const durationSec = await new Promise<number | undefined>((resolve) => {
      const audio = new Audio();
      audio.preload = 'metadata';

      let settled = false;
      const finish = (val?: number) => {
        if (settled) return;
        settled = true;
        audio.removeAttribute('src');
        audio.load();
        resolve(val);
      };

      const timer = window.setTimeout(() => finish(undefined), 2500);

      audio.onloadedmetadata = () => {
        window.clearTimeout(timer);
        const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? Math.round(audio.duration) : undefined;
        finish(dur);
      };

      audio.onerror = () => {
        window.clearTimeout(timer);
        finish(undefined);
      };

      audio.src = ephemeralUrl;
    });

    return { ...parsed, durationSec };
  } finally {
    URL.revokeObjectURL(ephemeralUrl);
  }
}
