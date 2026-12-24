import { describe, expect, setSystemTime, test } from "bun:test";
import { type Content, ContentSchema, type Project, type RoomProject } from "@/lib/content";
import { getContent } from "@/lib/data";
import { formatPeriod, getListedProjects, getRoomProjects, insideSentence, listInWords, nameOfLiveLink, newestFirst, signatureOf } from "@/lib/portfolio";
import { ROOM_SPOTS } from "@/lib/world/catalogue";

const content = getContent();
const [first, second] = getRoomProjects(content.projects);

/** Where the problems are when the content changes like this. */
function problemsOf(changes: Partial<Content>): string[] {
  const result = ContentSchema.safeParse({ ...content, ...changes });
  return result.success ? [] : result.error.issues.map(({ path }) => path.join("."));
}

describe("projects on the page", () => {
  test("stand in the room from left to right, and the list starts with the newest", () => {
    const xs: number[] = getRoomProjects(content.projects).map(({ room }) => ROOM_SPOTS[room.spot].position[0]);
    expect(xs[0]).toBe(Math.min(...xs));
    expect(xs.at(-1)).toBeGreaterThan(5);
    const years = getListedProjects(content.projects).map(({ year }) => year);
    expect(years).toEqual(years.toSorted().toReversed());
  });

  test("hidden projects show nowhere", () => {
    const projects = content.projects.map((project): Project => ({ ...project, place: "hidden" }));
    expect([...getRoomProjects(projects), ...getListedProjects(projects)]).toEqual([]);
  });
});

describe("content rules", () => {
  const withRoom = (room: Partial<RoomProject["room"]>): Project[] => [{ ...first, room: { ...first.room, ...room } }];

  test("an object, a spot and an id belong to one project", () => {
    const copy = { ...second, id: first.id, room: { ...second.room, object: first.room.object, labels: first.room.labels, spot: first.room.spot } };
    expect(problemsOf({ projects: [first, copy] })).toEqual(["1.id", "1.room.object", "1.room.spot"].map((path) => `projects.${path}`));
  });

  test("every part of an object needs a label, and unknown parts are refused", () => {
    const [part] = Object.keys(first.room.labels);
    expect(problemsOf({ projects: withRoom({ labels: { ...first.room.labels, [part]: " " } }) })).toEqual([`projects.0.room.labels.${part}`]);
    expect(problemsOf({ projects: withRoom({ labels: { ...first.room.labels, antenna: "x" } }) })).toEqual(["projects.0.room.labels.antenna"]);
  });

  test("clips can only come from the media folder", () => {
    for (const src of ["https://elsewhere.test/a.mp4", "/media/room/../../secret.mp4", "/media/room/a.webm"]) {
      expect(problemsOf({ projects: withRoom({ clips: [{ ...first.room.clips[0], src }] }) })).toEqual(["projects.0.room.clips.0.src"]);
    }
  });

  test("unfinished room settings do not block a project outside the room", () => {
    const parsed = ContentSchema.parse({ ...content, projects: [{ ...first, place: "list", room: { ...first.room, clips: [] } }] });
    expect(parsed.projects[0].room).toBeUndefined();
    expect(ContentSchema.parse({ ...content, projects: [{ ...first, place: "hidden" }] }).projects[0].room).toEqual(first.room);
  });

  test("a period cannot end before it starts", () => {
    const [job] = content.experience;
    const problems = (start: string, end: string | null) => problemsOf({ experience: [{ ...job, start, end }] });
    expect(problems("2026-07", "2026-06")).toEqual(["experience.0.end"]);
    expect(problems("2026-07", "2025")).toEqual(["experience.0.end"]);
    expect(problems("2026-07", "2026")).toEqual([]);
    expect(problems("2026", null)).toEqual([]);
    expect(problems("July", null)).toEqual(["experience.0.start"]);
  });

  test("links must be web links, and empty scenes are noticed", () => {
    const link = ["javascript", "alert(1)"].join(":");
    expect(problemsOf({ profile: { ...content.profile, github: link } })).toEqual(["profile.github"]);
    const scenes = { ...content.story.scenes, phones: { title: "", text: " " } };
    expect(problemsOf({ story: { ...content.story, scenes } })).toEqual(["story.scenes.phones.title"]);
  });
});

describe("plain wording", () => {
  test("writes periods the way people say them", () => {
    setSystemTime(new Date("2026-12-23"));
    expect(formatPeriod({ start: "2024-09", end: null })).toBe("September 2024 to now");
    expect(formatPeriod({ start: "2026-07", end: "2026-08" })).toBe("July to August 2026");
    expect(formatPeriod({ start: "2025-12", end: "2026-02" })).toBe("December 2025 to February 2026");
    expect(formatPeriod({ start: "2021", end: "2024" })).toBe("2021 to 2024");
    expect(formatPeriod({ start: "2024", end: "2027-07" })).toBe("2024 to July 2027 (expected)");
    expect(formatPeriod({ start: "2024-05", end: "2024-05" })).toBe("May 2024");
    setSystemTime();
  });

  test("does not break on dates that are still being typed", () => {
    expect(formatPeriod({ start: "", end: null })).toBe(" to now");
    expect(formatPeriod({ start: "-07", end: "20" })).toBe("-07 to 20");
  });

  test("writes lists and the signature as sentences", () => {
    expect(listInWords(["Go", "React", "PostgreSQL"])).toBe("Go, React and PostgreSQL");
    expect(nameOfLiveLink("https://github.com/DalyChouikh/yeddin/releases/latest")).toBe("Download it");
    expect(nameOfLiveLink("https://tapnshow.tn")).toBe("Open the site");
    expect(["Native", "Intermediate (B1)", "B2"].map(insideSentence)).toEqual(["native", "intermediate (B1)", "B2"]);
    expect(signatureOf({ displayName: "Daly Chouikh", title: "Software & AI Engineer", location: "Monastir, Tunisia" })).toBe(
      "Daly Chouikh, Software and AI engineer in Monastir, Tunisia",
    );
  });

  test("puts current work first, then the newest", () => {
    const periods = [
      { start: "2024-02", end: "2024-06" },
      { start: "2024-09", end: null },
      { start: "2026-07", end: "2026-08" },
      { start: "2025-07", end: "2025-08" },
    ];
    expect(newestFirst(periods).map(({ start }) => start)).toEqual(["2024-09", "2026-07", "2025-07", "2024-02"]);
  });
});
