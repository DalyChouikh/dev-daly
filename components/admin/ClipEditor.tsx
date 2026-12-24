"use client";

import { useRef, useState } from "react";
import { useDraft } from "@/components/admin/DraftProvider";
import { FilePicker } from "@/components/admin/FilePicker";
import { TextField, Toggle } from "@/components/admin/fields";
import { captureStill, prepareClip } from "@/lib/admin/clips";
import type { MusicCredit, RoomClip } from "@/lib/content";

const EMPTY_CREDIT: MusicCredit = { title: "", artist: "", artistUrl: "", license: "CC BY 4.0", licenseUrl: "https://creativecommons.org/licenses/by/4.0/" };

interface ClipEditorProps {
  projectId: string;
  clip: RoomClip;
  path: string;
  /** Takes the whole clip, so clearing the music credit removes it. */
  onChange: (clip: RoomClip) => void;
  onRemove: () => void;
}

/** One clip: the video, its still picture, its description and its music. */
export function ClipEditor({ projectId, clip, path, onChange, onRemove }: ClipEditorProps) {
  const { files, addFiles } = useDraft();
  const video = useRef<HTMLVideoElement>(null);
  const [stillTaken, setStillTaken] = useState(false);
  const local = (url: string) => files[`public${url}`]?.url ?? url;
  const { music, hasSound, startsWithSound } = clip;
  const changeMusic = (patch: Partial<MusicCredit>) => onChange({ ...clip, music: { ...EMPTY_CREDIT, ...music, ...patch } });
  const musicField = (key: keyof MusicCredit) => ({ path: `${path}.music.${key}`, value: music?.[key] ?? "", onChange: (value: string) => changeMusic({ [key]: value }) });

  async function replace(file: File) {
    const prepared = await prepareClip(file, projectId);
    addFiles(prepared.files);
    onChange({ ...clip, ...prepared.clip, music: prepared.clip.hasSound ? music : undefined, startsWithSound: prepared.clip.hasSound ? startsWithSound : undefined });
    setStillTaken(false);
  }

  async function takeStill() {
    if (!video.current) return;
    const { poster, file } = await captureStill(video.current, projectId);
    addFiles([file]);
    onChange({ ...clip, poster });
    setStillTaken(true);
  }

  return (
    <section className="card clip-editor">
      <video ref={video} src={local(clip.src)} poster={local(clip.poster)} controls muted playsInline preload="metadata" />
      <div className="row">
        <FilePicker label="Replace the video" accept="video/mp4" onPick={replace} />
        <button type="button" className="button" onClick={takeStill}>
          {stillTaken ? "Still picture saved" : "Use this moment as the still picture"}
        </button>
        <button type="button" className="quiet-button" onClick={onRemove}>
          Remove
        </button>
      </div>
      <p className="hint">The still picture shows while the video loads. Pause where you want it first.</p>
      <TextField label="What the video shows" path={`${path}.alt`} hint="Read aloud to people who cannot see it." value={clip.alt} onChange={(alt) => onChange({ ...clip, alt })} />
      {hasSound ? (
        <>
          <p>This video has sound, so visitors get a button that turns it on and off.</p>
          <Toggle label="Start with the sound on" checked={startsWithSound === true} onChange={(on) => onChange({ ...clip, startsWithSound: on || undefined })} />
          <Toggle label="The music needs a credit" checked={music !== undefined} onChange={(credited) => onChange({ ...clip, music: credited ? EMPTY_CREDIT : undefined })} />
          {music ? (
            <div className="card">
              <TextField label="Song" {...musicField("title")} />
              <TextField label="Artist" {...musicField("artist")} />
              <TextField label="Artist’s website" type="url" {...musicField("artistUrl")} />
              <TextField label="Licence" {...musicField("license")} />
              <TextField label="Link to the licence" type="url" {...musicField("licenseUrl")} />
            </div>
          ) : null}
        </>
      ) : (
        <p className="hint">This video has no sound.</p>
      )}
    </section>
  );
}
