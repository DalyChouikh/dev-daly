"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomClip } from "@/lib/content";
import { wantsLessMotion } from "@/lib/motion";

/** A looping clip. If it has sound, a button turns it on and off. Rendered after a click, so never on the server. */
export function ClipPlayer({ clip }: { clip: RoomClip }) {
  const video = useRef<HTMLVideoElement>(null);
  const { src, poster, alt, width, height, hasSound, startsWithSound = false, music } = clip;
  const [autoPlay] = useState(() => !wantsLessMotion());
  const startsLoud = startsWithSound && autoPlay;
  const [muted, setMuted] = useState(!startsLoud);

  useEffect(() => {
    const player = video.current;
    if (!player || !startsLoud) return;
    // Some browsers only allow sound right after a click. There it starts silent, like the other clips.
    player.play().catch(() => {
      player.muted = true;
      player.play().catch(() => undefined);
    });
  }, [startsLoud]);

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
      {hasSound ? (
        <figcaption>
          <button type="button" className="button button-yellow" onClick={toggleSound}>
            {muted ? "Play with sound" : "Turn sound off"}
          </button>
          {music ? (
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
          ) : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
