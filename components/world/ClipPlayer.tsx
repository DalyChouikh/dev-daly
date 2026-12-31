"use client";

import { useEffect, useRef, useState } from "react";
import type { RoomClip } from "@/lib/content";
import { wantsLessMotion } from "@/lib/motion";

interface ClipPlayerProps {
  clip: RoomClip;
  /** False for visitors who turned the music off. No clip starts with sound for them. */
  mayStartLoud: boolean;
  /** Called with true when its sound begins to be heard, and with false when that ends. */
  onSound: (sounding: boolean) => void;
}

/** A looping clip. If it has sound, a button turns it on and off. Rendered after a click, so never on the server. */
export function ClipPlayer({ clip, mayStartLoud, onSound }: ClipPlayerProps) {
  const video = useRef<HTMLVideoElement>(null);
  const { src, poster, alt, width, height, hasSound, startsWithSound = false, music } = clip;
  const [autoPlay] = useState(() => !wantsLessMotion());
  const [startsLoud] = useState(startsWithSound && autoPlay && mayStartLoud);
  const [muted, setMuted] = useState(!startsLoud);
  const [playing, setPlaying] = useState(false);
  const sounding = hasSound && playing && !muted;

  useEffect(() => {
    const player = video.current;
    if (!player || !startsLoud) return;
    // Some browsers only allow sound right after a click. There it starts silent, like the other clips.
    player.play().catch(() => {
      player.muted = true;
      player.play().catch(() => undefined);
    });
  }, [startsLoud]);

  useEffect(() => {
    if (!sounding) return;
    onSound(true);
    return () => onSound(false);
  }, [sounding, onSound]);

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
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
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
