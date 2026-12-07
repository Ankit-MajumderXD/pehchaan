// Minimal, local EXIF reader for JPEG, PNG and WebP. Reads only a few descriptive tags.
// GPS: we only note that location data exists. Its values are never read or shown.

import { ascii, type ImageFormat } from "./validate.ts";

export type ImageMetadata = {
  hasExif: boolean;
  make?: string;
  model?: string;
  software?: string;
  dateTaken?: string;
  /** True when the file carries GPS location data. The coordinates are never read. */
  hasLocation: boolean;
};

const EMPTY: ImageMetadata = { hasExif: false, hasLocation: false };

const TAG_MAKE = 0x010f;
const TAG_MODEL = 0x0110;
const TAG_SOFTWARE = 0x0131;
const TAG_DATETIME = 0x0132;
const TAG_EXIF_IFD = 0x8769;
const TAG_GPS_IFD = 0x8825;
const TAG_DATETIME_ORIGINAL = 0x9003;

export function readImageMetadata(bytes: Uint8Array, format: ImageFormat): ImageMetadata {
  try {
    const tiff = findExifBlock(bytes, format);
    return tiff ? parseTiff(tiff) : { ...EMPTY };
  } catch {
    return { ...EMPTY };
  }
}

function findExifBlock(b: Uint8Array, format: ImageFormat): Uint8Array | null {
  if (format === "JPEG") {
    let i = 2;
    while (i + 4 <= b.length) {
      if (b[i] !== 0xff) return null;
      const marker = b[i + 1];
      if (marker === 0xff) { i += 1; continue; }
      if (marker === 0xd9 || marker === 0xda) return null;
      if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue; }
      const len = (b[i + 2] << 8) | b[i + 3];
      if (len < 2) return null;
      if (marker === 0xe1 && ascii(b, i + 4, 6) === "Exif\0\0") return b.subarray(i + 10, Math.min(b.length, i + 2 + len));
      i += 2 + len;
    }
    return null;
  }
  if (format === "PNG") {
    let i = 8;
    while (i + 8 <= b.length) {
      const len = ((b[i] << 24) | (b[i + 1] << 16) | (b[i + 2] << 8) | b[i + 3]) >>> 0;
      const type = ascii(b, i + 4, 4);
      if (type === "eXIf") return b.subarray(i + 8, Math.min(b.length, i + 8 + len));
      if (type === "IEND") return null;
      i += 12 + len;
    }
    return null;
  }
  let i = 12;
  while (i + 8 <= b.length) {
    const type = ascii(b, i, 4);
    const len = (b[i + 4] | (b[i + 5] << 8) | (b[i + 6] << 16) | (b[i + 7] << 24)) >>> 0;
    if (type === "EXIF") {
      const start = ascii(b, i + 8, 6) === "Exif\0\0" ? i + 14 : i + 8;
      return b.subarray(start, Math.min(b.length, i + 8 + len));
    }
    i += 8 + len + (len % 2);
  }
  return null;
}

function parseTiff(t: Uint8Array): ImageMetadata {
  const order = ascii(t, 0, 2);
  if (order !== "II" && order !== "MM") return { ...EMPTY };
  const le = order === "II";
  const u16 = (o: number) => (o + 2 > t.length ? NaN : le ? t[o] | (t[o + 1] << 8) : (t[o] << 8) | t[o + 1]);
  const u32 = (o: number) =>
    o + 4 > t.length
      ? NaN
      : (le ? t[o] | (t[o + 1] << 8) | (t[o + 2] << 16) | (t[o + 3] << 24) : (t[o] << 24) | (t[o + 1] << 16) | (t[o + 2] << 8) | t[o + 3]) >>> 0;
  if (u16(2) !== 42) return { ...EMPTY };

  type Entry = { tag: number; type: number; count: number; at: number };
  const readIfd = (offset: number): Entry[] => {
    const n = u16(offset);
    if (!Number.isFinite(n) || n > 500) return [];
    const out: Entry[] = [];
    for (let k = 0; k < n; k++) {
      const e = offset + 2 + k * 12;
      if (e + 12 > t.length) break;
      out.push({ tag: u16(e), type: u16(e + 2), count: u32(e + 4), at: e + 8 });
    }
    return out;
  };
  const text = (e: Entry): string | undefined => {
    if (e.type !== 2 || !e.count) return undefined;
    const start = e.count <= 4 ? e.at : u32(e.at);
    if (!Number.isFinite(start) || start + e.count > t.length) return undefined;
    return clean(ascii(t, start, e.count));
  };

  const meta: ImageMetadata = { hasExif: true, hasLocation: false };
  const ifd0 = readIfd(u32(4));
  for (const e of ifd0) {
    if (e.tag === TAG_MAKE) meta.make = text(e);
    else if (e.tag === TAG_MODEL) meta.model = text(e);
    else if (e.tag === TAG_SOFTWARE) meta.software = text(e);
    else if (e.tag === TAG_DATETIME) meta.dateTaken ??= text(e);
    else if (e.tag === TAG_GPS_IFD) meta.hasLocation = u32(e.at) > 0;
    else if (e.tag === TAG_EXIF_IFD) {
      for (const x of readIfd(u32(e.at))) {
        if (x.tag === TAG_DATETIME_ORIGINAL) {
          const v = text(x);
          if (v) meta.dateTaken = v;
        }
      }
    }
  }
  return meta;
}

/** Printable characters only, trimmed and capped, so odd file contents cannot break the page. */
function clean(s: string): string | undefined {
  const v = s.replace(/[^\x20-\x7e]/g, "").trim().slice(0, 80);
  return v || undefined;
}

const EDITING_APPS = /photoshop|gimp|canva|picsart|snapseed|lightroom|pixlr|facetune|photoroom|remini|inshot|meitu|affinity|paint\.net|illustrator/i;

/** Name of a known photo-editing app recorded in the file, if any. */
export function editingSoftware(meta: ImageMetadata): string | undefined {
  return meta.software && EDITING_APPS.test(meta.software) ? meta.software : undefined;
}

/** "2024:03:05 14:22:10" -> "5 Mar 2024, 14:22". Returns the raw text if it does not match. */
export function formatExifDate(raw: string): string {
  const m = /^(\d{4}):(\d{2}):(\d{2})[ T](\d{2}):(\d{2})/.exec(raw);
  if (!m) return raw;
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const mi = Number(m[2]) - 1;
  if (mi < 0 || mi > 11) return raw;
  return `${Number(m[3])} ${months[mi]} ${m[1]}, ${m[4]}:${m[5]}`;
}
