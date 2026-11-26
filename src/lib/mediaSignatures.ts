export interface DetectedMedia {
  mimeType: string;
  ext: string;
  category: 'image' | 'video' | 'audio' | 'font';
}

function readAscii(buf: Uint8Array, start: number, end: number): string {
  let out = '';
  for (let i = start; i < end && i < buf.length; i += 1) {
    out += String.fromCharCode(buf[i]);
  }
  return out;
}

const M4A_BRANDS = new Set(['M4A ', 'M4B ', 'M4P ', 'F4A ']);

export function detectMediaByMagicBytes(
  buf: Uint8Array,
  hints?: { mimeType?: string; fileName?: string }
): DetectedMedia | null {
  if (buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png', category: 'image' };
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg', category: 'image' };
  }

  // GIF: GIF87a / GIF89a
  if (
    buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x38 &&
    (buf[4] === 0x37 || buf[4] === 0x39) && buf[5] === 0x61
  ) {
    return { mimeType: 'image/gif', ext: 'gif', category: 'image' };
  }

  // RIFF container: WEBP or WAV
  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return { mimeType: 'image/webp', ext: 'webp', category: 'image' };
  }

  if (
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x41 && buf[10] === 0x56 && buf[11] === 0x45
  ) {
    return { mimeType: 'audio/wav', ext: 'wav', category: 'audio' };
  }

  // OGG container: 'OggS' (4F 67 67 53)
  if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) {
    return { mimeType: 'audio/ogg', ext: 'ogg', category: 'audio' };
  }

  // ISO BMFF ('ftyp' at offset 4): distinguish M4A audio vs MP4 video
  if (buf[4] === 0x66 && buf[5] === 0x74 && buf[6] === 0x79 && buf[7] === 0x70) {
    const majorBrand = readAscii(buf, 8, 12);
    if (M4A_BRANDS.has(majorBrand)) {
      return { mimeType: 'audio/mp4', ext: 'm4a', category: 'audio' };
    }
    const maxBrandScan = Math.min(buf.length, 64);
    for (let offset = 16; offset + 4 <= maxBrandScan; offset += 4) {
      const compat = readAscii(buf, offset, offset + 4);
      if (M4A_BRANDS.has(compat)) {
        return { mimeType: 'audio/mp4', ext: 'm4a', category: 'audio' };
      }
    }
    const lowerMime = (hints?.mimeType || '').toLowerCase();
    const lowerName = (hints?.fileName || '').toLowerCase();
    if (
      lowerMime === 'audio/mp4' ||
      lowerMime === 'audio/x-m4a' ||
      lowerMime === 'audio/m4a' ||
      lowerName.endsWith('.m4a')
    ) {
      return { mimeType: 'audio/mp4', ext: 'm4a', category: 'audio' };
    }
    return { mimeType: 'video/mp4', ext: 'mp4', category: 'video' };
  }

  // WEBM / Matroska: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { mimeType: 'video/webm', ext: 'webm', category: 'video' };
  }

  // MP3: ID3 tag (49 44 33) or MPEG Layer III frame sync (FF FB / FF FA / FF F3 / FF F2)
  if (
    (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) ||
    (buf[0] === 0xff && (buf[1] === 0xfb || buf[1] === 0xfa || buf[1] === 0xf3 || buf[1] === 0xf2))
  ) {
    return { mimeType: 'audio/mpeg', ext: 'mp3', category: 'audio' };
  }

  // WOFF2: 77 4F 46 32 ('wOF2')
  if (buf[0] === 0x77 && buf[1] === 0x4f && buf[2] === 0x46 && buf[3] === 0x32) {
    return { mimeType: 'font/woff2', ext: 'woff2', category: 'font' };
  }

  // WOFF: 77 4F 46 46 ('wOFF')
  if (buf[0] === 0x77 && buf[1] === 0x4f && buf[2] === 0x46 && buf[3] === 0x46) {
    return { mimeType: 'font/woff', ext: 'woff', category: 'font' };
  }

  // TTF: 00 01 00 00 or 'true' (74 72 75 65)
  if (
    (buf[0] === 0x00 && buf[1] === 0x01 && buf[2] === 0x00 && buf[3] === 0x00) ||
    (buf[0] === 0x74 && buf[1] === 0x72 && buf[2] === 0x75 && buf[3] === 0x65)
  ) {
    return { mimeType: 'font/ttf', ext: 'ttf', category: 'font' };
  }

  // OTF: 'OTTO' (4F 54 54 4F)
  if (buf[0] === 0x4f && buf[1] === 0x54 && buf[2] === 0x54 && buf[3] === 0x4f) {
    return { mimeType: 'font/otf', ext: 'otf', category: 'font' };
  }

  return null;
}
