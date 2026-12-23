"use client";

import { ClipEditor } from "@/components/admin/ClipEditor";
import { useDraft } from "@/components/admin/DraftProvider";
import { ColourField, ItemList, Problem, TextField } from "@/components/admin/fields";
import { FilePicker } from "@/components/admin/FilePicker";
import { ObjectPicture, RoomMap } from "@/components/admin/RoomMap";
import { prepareClip } from "@/lib/admin/clips";
import { moveToSpot, occupied, relabel } from "@/lib/admin/new-content";
import { MAX_CLIPS, type RoomDisplay, type RoomProject } from "@/lib/content";
import { ROOM_OBJECT_IDS, ROOM_OBJECTS } from "@/lib/world/catalogue";

/** "pencil-cup" becomes "Pencil cup". */
const readable = (id: string) => `${id[0].toUpperCase()}${id.slice(1).replaceAll("-", " ")}`;

interface RoomSettingsProps {
  project: RoomProject;
  path: string;
  onChange: (room: RoomDisplay) => void;
}

/** Everything about how a project stands in the room and what its opened object shows. */
export function RoomSettings({ project, path, onChange }: RoomSettingsProps) {
  const { content, update, addFiles } = useDraft();
  const { room } = project;
  const { objects } = occupied(content.projects, project.id);

  async function addClip(file: File) {
    const prepared = await prepareClip(file, project.id);
    addFiles(prepared.files);
    onChange({ ...room, clips: [...room.clips, { ...prepared.clip, alt: "" }] });
  }

  return (
    <>
      <h2>In the room</h2>
      <h3>Object</h3>
      <div className="objects" role="group" aria-label="Object">
        {ROOM_OBJECT_IDS.map((object) => {
          const owner = objects.get(object);
          return (
            <button
              key={object}
              type="button"
              aria-pressed={object === room.object}
              disabled={owner !== undefined}
              onClick={() => onChange({ ...room, object, labels: relabel(room.labels, room.object, object) })}
            >
              <ObjectPicture id={object} />
              {readable(object)}
              {owner ? <small>{owner.name}</small> : null}
            </button>
          );
        })}
      </div>

      <h3>Place</h3>
      <p className="hint">Choose a place. If a project already stands there, the two change places.</p>
      <RoomMap projects={content.projects} movingId={project.id} onMove={(spot) => update("projects", moveToSpot(content.projects, project.id, spot))} />

      <h3>Labels</h3>
      <p className="hint">Each part of the open object gets a few words about how the project works.</p>
      <div className="labels">
        {ROOM_OBJECTS[room.object].map((part) => (
          <TextField
            key={part}
            label={readable(part)}
            path={`${path}.labels.${part}`}
            value={room.labels[part] ?? ""}
            onChange={(value) => onChange({ ...room, labels: { ...room.labels, [part]: value } })}
          />
        ))}
      </div>

      <h3>Video</h3>
      <p className="hint">MP4, up to 4 MB, with demo data only. It plays in a loop and starts silent.</p>
      {room.clips.map((clip, index) => (
        <ClipEditor
          key={index}
          projectId={project.id}
          clip={clip}
          path={`${path}.clips.${index}`}
          onChange={(changed) => onChange({ ...room, clips: room.clips.map((other, position) => (position === index ? changed : other)) })}
          onRemove={() => onChange({ ...room, clips: room.clips.filter((_, position) => position !== index) })}
        />
      ))}
      {room.clips.length < MAX_CLIPS ? <FilePicker label={room.clips.length === 0 ? "Add a video" : "Add a second video"} accept="video/mp4" onPick={addClip} /> : null}
      <Problem path={`${path}.clips`} />

      <h3>Numbers</h3>
      <p className="hint">Only numbers you can explain in an interview.</p>
      <ItemList
        path={`${path}.numbers`}
        items={room.numbers}
        onChange={(numbers) => onChange({ ...room, numbers })}
        title={({ value, label }) => `${value} ${label}`.trim()}
        create={() => ({ value: "", label: "" })}
        addLabel="Add a number"
        sortable
      >
        {(number, change, numberPath) => (
          <div className="pair">
            <TextField label="Number" path={`${numberPath}.value`} value={number.value} placeholder="~40" onChange={(value) => change({ value })} />
            <TextField label="Of what" path={`${numberPath}.label`} value={number.label} placeholder="club members use it" onChange={(label) => change({ label })} />
          </div>
        )}
      </ItemList>

      <ColourField label="Background when it is open" path={`${path}.colour`} value={room.colour} onChange={(colour) => onChange({ ...room, colour })} />
    </>
  );
}
