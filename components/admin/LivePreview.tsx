"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useDraft } from "@/components/admin/DraftProvider";
import { listenForPreview, type PreviewMessage } from "@/lib/admin/preview-channel";
import type { Content, RoomClip } from "@/lib/content";

const DEVICES = {
  phone: { name: "Phone", width: 390, height: 844 },
  computer: { name: "Computer", width: 1360, height: 850 },
} as const;
type DeviceId = keyof typeof DEVICES;

/** Typing sends one update when it pauses, not one per letter. */
const UPDATE_DELAY = 160;

const COLOUR = /^#[0-9a-f]{6}$/i;

/** Points new clips at the files in this browser, and fills in what the 3D cannot draw while it is half typed. */
function forPreview(content: Content, urls: ReadonlyMap<string, string>): Content {
  const local = (url: string) => urls.get(`public${url}`) ?? url;
  const clip = (original: RoomClip): RoomClip => ({ ...original, src: local(original.src), poster: local(original.poster) });
  return {
    ...content,
    story: { ...content.story, word: content.story.word.trim() || "…" },
    projects: content.projects.map((project) => {
      if (project.place !== "room") return project;
      const { colour, clips } = project.room;
      return { ...project, room: { ...project.room, colour: COLOUR.test(colour) ? colour : "#ffffff", clips: clips.map(clip) } };
    }),
  };
}

/** The real site with the unpublished content, scaled to fit next to the editor. */
export function LivePreview({ visible }: { visible: boolean }) {
  const { content, files, focus } = useDraft();
  const [deviceId, setDeviceId] = useState<DeviceId>("computer");
  /** Counts how often the frame loaded, so it gets the content again after a reload. */
  const [loads, setLoads] = useState(0);
  const [scale, setScale] = useState(0.4);
  const holder = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const device = DEVICES[deviceId];

  const message = useMemo<PreviewMessage>(() => {
    const urls = new Map(Object.entries(files).map(([path, { url }]) => [path, url]));
    return { content: forPreview(content, urls), focus };
  }, [content, files, focus]);

  useEffect(() => listenForPreview(frame.current?.contentWindow, () => setLoads((count) => count + 1)), []);

  useEffect(() => {
    if (loads === 0) return;
    const timer = setTimeout(() => frame.current?.contentWindow?.postMessage(message, window.location.origin), UPDATE_DELAY);
    return () => clearTimeout(timer);
  }, [loads, message]);

  useEffect(() => {
    const element = holder.current;
    if (!element) return;
    const fit = () => setScale(Math.min(element.clientWidth / device.width, element.clientHeight / device.height, 1));
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, [device]);

  return (
    <aside className="preview" aria-label="Live preview" data-visible={visible}>
      <div className="preview-bar">
        <h2>Live preview</h2>
        <div className="segments" role="group" aria-label="Screen size">
          {Object.entries(DEVICES).map(([id, { name }]) => (
            <button key={id} type="button" aria-pressed={id === deviceId} onClick={() => setDeviceId(id as DeviceId)}>
              {name}
            </button>
          ))}
        </div>
      </div>
      <div ref={holder} className="preview-holder">
        <div className="preview-screen" style={{ width: device.width * scale, height: device.height * scale }}>
          <iframe ref={frame} src="/admin/preview" title="Your site with the unpublished changes" style={{ width: device.width, height: device.height, transform: `scale(${scale})` }} />
        </div>
      </div>
    </aside>
  );
}
