/** Reads new clips in the browser: size, sound and a still picture. */
import { fileProblem, hasSoundTrack, MEDIA_FOLDER } from "@/lib/admin/files";
import type { RoomClip } from "@/lib/content";

const STILL_QUALITY = 0.82;
/** The still of a new clip is taken here, or in the middle of shorter clips. */
const STILL_AT_SECONDS = 1;

export interface PreparedFile {
  path: string;
  blob: Blob;
}

export interface PreparedClip {
  clip: Pick<RoomClip, "src" | "poster" | "width" | "height" | "hasSound">;
  files: PreparedFile[];
}

const urlOf = (path: string) => path.replace(/^public/, "");

/** A short name for the content, so a changed file never hides behind an old copy in someone's browser. */
async function fingerprint(blob: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return [...new Uint8Array(digest).subarray(0, 4)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function once(video: HTMLVideoElement, event: "loadeddata" | "seeked"): Promise<void> {
  return new Promise((resolve, reject) => {
    video.addEventListener(event, () => resolve(), { once: true });
    video.addEventListener("error", () => reject(new Error("This browser cannot play the video. Export it as H.264 MP4.")), { once: true });
  });
}

/** Saves the frame a video is showing as a JPEG. */
export async function captureStill(video: HTMLVideoElement, projectId: string): Promise<{ poster: string; file: PreparedFile }> {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  canvas.getContext("2d")?.drawImage(video, 0, 0);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", STILL_QUALITY));
  if (!blob) throw new Error("The still picture could not be made");
  const path = `${MEDIA_FOLDER}/${projectId}-${await fingerprint(blob)}.jpg`;
  return { poster: urlOf(path), file: { path, blob } };
}

/** Checks a chosen video and reads everything the site needs to know about it. */
export async function prepareClip(file: File, projectId: string): Promise<PreparedClip> {
  const path = `${MEDIA_FOLDER}/${projectId}-${await fingerprint(file)}.mp4`;
  const bytes = new Uint8Array(await file.arrayBuffer());
  const problem = fileProblem(path, bytes);
  if (problem) throw new Error(problem);

  const video = document.createElement("video");
  const url = URL.createObjectURL(file);
  try {
    video.muted = true;
    video.preload = "auto";
    video.src = url;
    await once(video, "loadeddata");
    video.currentTime = Math.min(STILL_AT_SECONDS, video.duration / 2);
    await once(video, "seeked");
    const still = await captureStill(video, projectId);
    return {
      clip: { src: urlOf(path), poster: still.poster, width: video.videoWidth, height: video.videoHeight, hasSound: hasSoundTrack(bytes) },
      files: [{ path, blob: file }, still.file],
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
