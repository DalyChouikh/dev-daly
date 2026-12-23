/** Which files the admin may add to the site. The browser and the server both check them. */

/** Vercel refuses requests over 4.5 MB, and visitors should not download more than this for one clip. */
export const MAX_FILE_BYTES = 4 * 1024 * 1024;
export const RESUME_FILE = "public/resume.pdf";
export const MEDIA_FOLDER = "public/media/room";

interface FileKind {
  path: RegExp;
  /** The letters a real file of this kind has near its start. */
  mark: string;
  markAt: number;
  name: string;
}

const FILE_KINDS: readonly FileKind[] = [
  { path: /^public\/media\/room\/[a-z0-9-]+\.mp4$/, mark: "ftyp", markAt: 4, name: "an MP4 video" },
  { path: /^public\/media\/room\/[a-z0-9-]+\.jpg$/, mark: "\xff\xd8\xff", markAt: 0, name: "a JPEG picture" },
  { path: /^public\/resume\.pdf$/, mark: "%PDF-", markAt: 0, name: "a PDF" },
];

const lettersAt = (bytes: Uint8Array, start: number, length: number) => String.fromCharCode(...bytes.subarray(start, start + length));

/** Says what is wrong with a file, or returns null when it can be published at this path. */
export function fileProblem(path: string, bytes: Uint8Array): string | null {
  const kind = FILE_KINDS.find((candidate) => candidate.path.test(path));
  if (!kind) return "Files cannot be published there";
  if (bytes.length > MAX_FILE_BYTES) {
    const megabytes = (bytes.length / 1024 / 1024).toFixed(1);
    return `This file is ${megabytes} MB, and the limit is ${MAX_FILE_BYTES / 1024 / 1024} MB. Make it shorter or export it smaller.`;
  }
  if (lettersAt(bytes, kind.markAt, kind.mark.length) !== kind.mark) return `This is not ${kind.name}`;
  return null;
}

/** Whether an MP4 has sound: its audio track is always described by an "mp4a" box. */
export function hasSoundTrack(bytes: Uint8Array): boolean {
  const mark = [0x6d, 0x70, 0x34, 0x61];
  for (let at = bytes.indexOf(mark[0]); at !== -1; at = bytes.indexOf(mark[0], at + 1)) {
    if (mark.every((byte, offset) => bytes[at + offset] === byte)) return true;
  }
  return false;
}
