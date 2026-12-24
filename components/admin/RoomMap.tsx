"use client";

import type { CSSProperties } from "react";
import Link from "next/link";
import type { Project } from "@/lib/content";
import { ROOM_SPOT_IDS, ROOM_SPOTS, type RoomObjectId, type RoomSpotId } from "@/lib/world/catalogue";

/** The small picture of an object. scripts/object-pictures.ts draws them from the 3D models. */
export function ObjectPicture({ id }: { id: RoomObjectId }) {
  // eslint-disable-next-line @next/next/no-img-element -- already small and in the right size
  return <img src={`/media/objects/${id}.webp`} width={120} height={120} alt="" />;
}

/** The part of the 3D room the map covers, in its own units. */
const ROOM = { left: -6.7, width: 13.4, bottom: -1.35, height: 6.35 };

const place = ([x, y]: readonly [number, number, ...number[]]): CSSProperties => ({
  left: `${((x - ROOM.left) / ROOM.width) * 100}%`,
  bottom: `${((y - ROOM.bottom) / ROOM.height) * 100}%`,
});

/** Names hang as far below their object as in the real room, which keeps neighbours apart. Only the drawer has its name in front. */
const hang = (spot: RoomSpotId): CSSProperties => {
  const { position, tag } = ROOM_SPOTS[spot];
  return { marginTop: `${(Math.max(0, position[1] - tag[1]) / ROOM.width) * 100}cqw` };
};

interface RoomMapProps {
  projects: readonly Project[];
  /** The project being placed. Without it, every project on the map links to its page. */
  movingId?: string;
  onMove?: (spot: RoomSpotId) => void;
}

/** The room from the front, with every place where a project can stand. */
export function RoomMap({ projects, movingId, onMove }: RoomMapProps) {
  const standing = new Map(projects.flatMap((project) => (project.place === "room" ? [[project.room.spot, project] as const] : [])));
  return (
    <div className="map-scroller">
      <div className="map">
        <div className="map-shelf" data-side="left" />
        <div className="map-shelf" data-side="right" />
        <div className="map-tower" />
        <div className="map-monitor" />
        <div className="map-desk" />
        <div className="map-drawer" />
        <ul>
          {ROOM_SPOT_IDS.map((spot) => {
            const project = standing.get(spot);
            const content = (
              <>
                {project ? <ObjectPicture id={project.room.object} /> : <span className="map-free" />}
                <span className="map-name" style={hang(spot)}>{project ? project.name || "New project" : "Free"}</span>
              </>
            );
            const isMoving = project !== undefined && project.id === movingId;
            return (
              <li key={spot} style={place(ROOM_SPOTS[spot].position)}>
                {onMove ? (
                  <button
                    type="button"
                    aria-pressed={isMoving}
                    aria-label={isMoving ? `${project.name} stands here` : project ? `Change places with ${project.name}` : "Move to this free place"}
                    onClick={() => onMove(spot)}
                  >
                    {content}
                  </button>
                ) : project ? (
                  <Link href={`/admin/projects/${project.id}`}>{content}</Link>
                ) : (
                  content
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
