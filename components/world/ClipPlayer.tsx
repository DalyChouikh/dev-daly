"use client";

import { useRef, useState } from "react";
import { wantsLessMotion } from "@/lib/motion";
import type { RoomClip } from "@/lib/types";

/** A looping clip. It starts silent, and only clips with music offer sound. Rendered after a click, so never on the server. */
export function ClipPlayer({ clip }: { clip: RoomClip }) {
  const video = useRef<HTMLVideoElement>(null);
  const [muted, setMuted] = useState(true);
  const [autoPlay] = useState(() => !wantsLessMotion());
  const { src, poster, alt, width, height, music } = clip;

  function toggleSound() {
    const player = video.current;
    if (!player) return;
    if (muted) {
      player.currentTime = 0;
      player.play().catch(() => undefined);
    }
    setMuted(!muted);
  }

  return (
    <figure className="clip">
      <video
        ref={video}
        src={src}
        poster={poster}
        width={width}
        height={height}
        aria-label={alt}
        muted={muted}
        autoPlay={autoPlay}
        controls
        loop
        playsInline
        onVolumeChange={(event) => setMuted(event.currentTarget.muted)}
      />
      {music ? (
        <figcaption>
          <button type="button" className="button button-yellow" onClick={toggleSound}>
            {muted ? "Play with sound" : "Turn sound off"}
          </button>
          <p>
            Music, shortened: “{music.title}” by{" "}
            <a href={music.artistUrl} target="_blank" rel="noopener">
              {music.artist}
            </a>
            , licensed under{" "}
            <a href={music.licenseUrl} target="_blank" rel="noopener">
              {music.license}
            </a>
          </p>
        </figcaption>
      ) : null}
    </figure>
  );
}
