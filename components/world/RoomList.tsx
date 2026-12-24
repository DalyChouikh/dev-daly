import type { RoomProject } from "@/lib/content";
import { listInWords, nameOfLiveLink } from "@/lib/portfolio";

/** The room's projects without the room. It takes over when 3D or JavaScript is not available. */
export function RoomList({ projects }: { projects: readonly RoomProject[] }) {
  return (
    <div className="room-list" id="projects">
      <h2>Projects</h2>
      <ul>
        {projects.map(({ id, name, summary, madeWith, room, liveUrl, githubUrl }) => (
          <li key={id} data-project={id}>
            <h3>{name}</h3>
            <p>{summary}</p>
            {room.numbers.length > 0 ? <p>{room.numbers.map(({ value, label }) => `${value} ${label}`).join(", ")}.</p> : null}
            <p>Made with {listInWords(madeWith)}.</p>
            {liveUrl ? <a href={liveUrl}>{nameOfLiveLink(liveUrl)}</a> : null} {githubUrl ? <a href={githubUrl}>See the code</a> : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
