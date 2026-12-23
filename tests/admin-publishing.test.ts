import { afterEach, beforeEach, describe, expect, mock, test } from "bun:test";
import { changedSections, describeChange, isSame, rebaseDraft } from "@/lib/admin/changes";
import { enterRoom, freshId, moveToSpot, relabel } from "@/lib/admin/new-content";
import { isScreenChanged, SCREENS, screenOfPath, screenOfProblem } from "@/lib/admin/screens";
import { ConflictError, getContentStore } from "@/lib/admin/store";
import { type Content, ContentSchema, type Project, type RoomProject, SECTION_IDS } from "@/lib/content";
import { getContent } from "@/lib/data";
import { startFakeGitHub } from "./fake-github";

const BRANCH = "feat/something";
const ENVIRONMENT = { GITHUB_TOKEN: "test-token", GITHUB_REPO_OWNER: "test-owner", GITHUB_REPO_NAME: "test-repo", NODE_ENV: "production", VERCEL_GIT_COMMIT_REF: BRANCH };
const original = Object.fromEntries(Object.keys(ENVIRONMENT).map((key) => [key, process.env[key]]));

const content = getContent();
const projectNamed = (name: string, { projects }: Content = content): Project => {
  const project = projects.find((candidate) => candidate.name === name);
  if (!project) throw new Error(`${name} is missing`);
  return project;
};
const inRoom = (name: string): RoomProject => {
  const project = projectNamed(name);
  if (project.place !== "room") throw new Error(`${name} is not in the room`);
  return project;
};
const withProject = (name: string, change: (project: Project) => Project): Project[] => content.projects.map((project) => (project.name === name ? change(project) : project));

describe("publishing to GitHub", () => {
  let github: ReturnType<typeof startFakeGitHub>;

  beforeEach(() => {
    Object.assign(process.env, ENVIRONMENT);
    github = startFakeGitHub(BRANCH);
  });
  afterEach(() => {
    mock.restore();
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else Object.assign(process.env, { [key]: value });
    }
  });

  test("reads the newest content of this deployment's own branch", async () => {
    const published = await getContentStore().read();
    expect(published).toEqual({ revision: github.head(), content });
  });

  test("puts every change into one commit and leaves other files alone", async () => {
    const store = getContentStore();
    const { revision } = await store.read();
    const before = github.paths();
    const story = { ...content.story, word: "Tinkerer" };
    const profile = { ...content.profile, location: "Sousse, Tunisia" };
    const published = await store.publish({ revision, sections: { story, profile }, files: [] });
    expect(github.message()).toBe("content: update story and contact details");
    expect(published).toEqual({ revision: github.head(), content: { ...content, story, profile } });
    expect(JSON.parse(github.read("data/story.json") ?? "")).toEqual(story);
    expect(github.paths()).toEqual(before);
    expect(github.requests.mock.calls.filter(([, options]) => options?.method === "PATCH")).toHaveLength(1);
  });

  test("adds an uploaded clip and removes the one it replaces", async () => {
    const store = getContentStore();
    const { revision } = await store.read();
    const [clip] = inRoom("Within").room.clips;
    const id = await store.upload("public/media/room/within-new.mp4", Buffer.from("....ftyp new video"));
    const projects = withProject("Within", (project) => ({ ...project, room: { ...project.room, clips: [{ ...clip, src: "/media/room/within-new.mp4" }] } }) as Project);
    await store.publish({ revision, sections: { projects }, files: [{ path: "public/media/room/within-new.mp4", id }] });
    expect(github.read("public/media/room/within-new.mp4")).toBe("....ftyp new video");
    expect(github.paths()).not.toContain(`public${clip.src}`);
    expect(github.paths()).toContain(`public${clip.poster}`);
  });

  test("refuses a clip that was never uploaded", async () => {
    const store = getContentStore();
    const { revision } = await store.read();
    const projects = withProject("Within", (project) => ({ ...project, room: { ...project.room, clips: [{ ...inRoom("Within").room.clips[0], src: "/media/room/lost.mp4" }] } }) as Project);
    await expect(store.publish({ revision, sections: { projects }, files: [] })).rejects.toThrow("lost.mp4 was never uploaded");
  });

  test("keeps newer changes to other sections, and stops when the same section changed", async () => {
    const store = getContentStore();
    const { revision } = await store.read();
    const skills = [{ category: "Everything", items: ["Go"] }];
    github.commitElsewhere("data/skills.json", JSON.stringify(skills));

    const story = { ...content.story, word: "Tinkerer" };
    const published = await store.publish({ revision, sections: { story }, files: [] });
    expect(published.content.skills).toEqual(skills);

    const late = store.publish({ revision, sections: { skills: [] }, files: [] });
    await expect(late).rejects.toBeInstanceOf(ConflictError);
    expect(JSON.parse(github.read("data/skills.json") ?? "")).toEqual(skills);
  });

  test("goes to main without a branch, but never from a preview that does not know its branch", () => {
    delete process.env.VERCEL_GIT_COMMIT_REF;
    expect(getContentStore().branch).toBe("main");
    Object.assign(process.env, { VERCEL_ENV: "preview" });
    expect(() => getContentStore()).toThrow("does not know its branch");
    delete process.env.VERCEL_ENV;
  });
});

describe("changes", () => {
  test("compares by value, ignoring the order of keys and missing options", () => {
    expect(isSame({ a: 1, b: [1, 2] }, { b: [1, 2], a: 1, c: undefined })).toBe(true);
    expect(isSame([1, 2], [2, 1])).toBe(false);
    expect(isSame([], {})).toBe(false);
    expect(changedSections(content, structuredClone(content))).toEqual([]);
  });

  test("names the projects that changed", () => {
    const [first, ...others] = content.projects;
    const added: Project = { ...first, id: "made-up-project", name: "Made-up project", place: "hidden" };
    const after = { ...content, projects: [...others.map((project) => (project.name === "Drawly" ? { ...project, year: "2020" } : project)), added] };
    expect(describeChange("projects", content, after)).toBe(`Projects: Drawly, Made-up project added, ${first.name} removed`);
  });

  test("moves a draft onto newer content and reports sections changed on both sides", () => {
    const draft = { ...content, languages: [], skills: [] };
    const latest = { ...content, skills: [{ category: "New", items: ["Go"] }], certifications: [] };
    const { content: moved, conflicts } = rebaseDraft(content, latest, draft);
    expect(moved).toEqual({ ...content, languages: [], skills: [], certifications: [] });
    expect(conflicts).toEqual(["skills"]);
  });
});

describe("projects", () => {
  test("new ids are short, plain and unique", () => {
    expect(freshId("Gestura 2.0!", [])).toBe("gestura-2-0");
    expect(freshId("Résumé", [{ id: "resume" }, { id: "resume-2" }])).toBe("resume-3");
    expect(freshId("مشروع", [])).toBe("entry");
  });

  test("changing the object keeps the label texts in order", () => {
    expect(relabel({ left: "one", right: "two", wire: "three" }, "easel", "phone")).toEqual({ screen: "one", envelope: "two", storage: "three", calendar: "" });
  });

  test("two projects change places, and the room stays valid", () => {
    const [drawly, delify] = [inRoom("Drawly"), inRoom("Delify")];
    const projects = moveToSpot(content.projects, drawly.id, delify.room.spot);
    expect(projectNamed("Drawly", { ...content, projects }).room?.spot).toBe(delify.room.spot);
    expect(projectNamed("Delify", { ...content, projects }).room?.spot).toBe(drawly.room.spot);
    expect(ContentSchema.safeParse({ ...content, projects }).success).toBe(true);
  });

  test("a project enters a full room only after another one leaves, and takes its place", () => {
    const newcomer = projectNamed("Shooply");
    expect(enterRoom(newcomer, content.projects)).toBeNull();
    const { room } = inRoom("Within");
    const projects = withProject("Within", (project) => ({ ...project, place: "list" }));
    expect(enterRoom(newcomer, projects)?.room).toMatchObject({ object: room.object, spot: room.spot, clips: [] });
    expect(enterRoom(projectNamed("Within", { ...content, projects }), projects)?.room).toEqual(room);
  });
});

describe("screens", () => {
  test("every section can be edited somewhere", () => {
    const parts = SCREENS.flatMap((screen) => screen.parts.map(String));
    const headings = Object.keys(content.headings).map((key) => `headings.${key}`);
    expect([...SECTION_IDS.filter((id) => id !== "headings"), ...headings].filter((part) => !parts.includes(part))).toEqual([]);
  });

  test("problems lead to the screen that fixes them", () => {
    expect(screenOfProblem("projects.0.room.labels.case", content.projects)).toEqual({ href: `/admin/projects/${content.projects[0].id}`, name: content.projects[0].name });
    expect(screenOfProblem("headings.skills", content.projects).name).toBe("Skills");
    expect(screenOfProblem("education.1.end", content.projects).name).toBe("School and community");
  });

  test("marks only the screen whose part changed, and previews the open project", () => {
    const after = { ...content, headings: { ...content.headings, skills: "Tools" } };
    expect(SCREENS.filter((screen) => isScreenChanged(screen, content, after)).map(({ name }) => name)).toEqual(["Skills"]);
    expect(screenOfPath("/admin/projects/delify")).toMatchObject({ href: "/admin", focus: { kind: "project", id: "delify" } });
  });
});
