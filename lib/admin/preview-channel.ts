/** How the admin and its preview frame talk to each other. Only messages from this site count. */
import type { Content } from "@/lib/content";

const READY = "preview-ready";
const ASK = "preview-are-you-ready";

/** The part of the site the preview should show. */
export type PreviewFocus = { kind: "scene" | "project" | "section"; id: string };

export interface PreviewMessage {
  content: Content;
  focus: PreviewFocus;
}

function listen<Data>(onMessage: (data: Data) => void): () => void {
  const handler = ({ origin, data }: MessageEvent<Data>) => {
    if (origin === window.location.origin) onMessage(data);
  };
  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}

/**
 * Reports every time the preview frame can take content. Either side can load first, so the admin
 * asks once when it starts, and the frame also says so by itself when it loads.
 */
export function listenForPreview(frame: Window | null | undefined, onReady: () => void): () => void {
  const stop = listen<string>((data) => {
    if (data === READY) onReady();
  });
  frame?.postMessage(ASK, window.location.origin);
  return stop;
}

/** Receives content inside the preview frame. */
export function listenForContent(onContent: (message: PreviewMessage) => void): () => void {
  const sayReady = () => window.parent.postMessage(READY, window.location.origin);
  const stop = listen<PreviewMessage | string>((data) => {
    if (data === ASK) sayReady();
    else if (typeof data === "object" && "content" in data) onContent(data);
  });
  sayReady();
  return stop;
}
