/**
 * The shape of everything the site shows. Each section is one file in data/.
 * The build, the admin and the publishing API all validate with these schemas.
 */
import { z } from "zod";
import { ROOM_OBJECT_IDS, ROOM_OBJECTS, ROOM_SPOT_IDS } from "@/lib/world/catalogue";
import { STORY_SCENE_IDS } from "@/lib/world/timeline";

/** Where the résumé is served from. Publishing a new one replaces this file. */
export const RESUME_URL = "/resume.pdf";

const TextSchema = z.string().trim().min(1, "Write something here");
const LinkSchema = z.url({ protocol: /^https?$/, error: "Use a full link, like https://example.com" });
const OptionalLinkSchema = LinkSchema.or(z.literal(""));
const IdSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Use small letters, numbers and dashes");
const ListSchema = z.array(TextSchema);

/** A month like "2026-07", or only a year. */
export const MonthSchema = z.string().regex(/^\d{4}(-(0[1-9]|1[0-2]))?$/, "Pick a year");

/** When something started and ended. No end means it is still going on. */
const PeriodFields = { start: MonthSchema, end: MonthSchema.nullable() };
export interface Period {
  start: string;
  end: string | null;
}
const endsAfterStart = ({ start, end }: Period) => end === null || end.slice(0, 7) >= start.slice(0, end.length);
const PERIOD_ERROR = { path: ["end"], error: "The end is before the start" };

/** Music heard in a clip. Free licences usually require the artist and licence to be shown. */
export const MusicCreditSchema = z.object({
  title: TextSchema,
  artist: TextSchema,
  artistUrl: LinkSchema,
  license: TextSchema,
  licenseUrl: LinkSchema,
});
export type MusicCredit = z.infer<typeof MusicCreditSchema>;

/** A short loop of the project in use. `hasSound` adds a button that turns the sound on and off. */
export const RoomClipSchema = z.object({
  src: z.string().regex(/^\/media\/room\/[a-z0-9-]+\.mp4$/, "Add a video"),
  poster: z.string().regex(/^\/media\/room\/[a-z0-9-]+\.jpg$/, "Pick a still picture"),
  /** Read to visitors who cannot see the clip. */
  alt: TextSchema,
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  hasSound: z.boolean(),
  /** Plays its sound from the start. Without it, a clip starts silent. */
  startsWithSound: z.boolean().optional(),
  /** Only for music whose licence asks for credit. */
  music: MusicCreditSchema.optional(),
});
export type RoomClip = z.infer<typeof RoomClipSchema>;

export const MAX_CLIPS = 2;

/** How a project appears in the 3D room: its object, its place and what the opened object shows. */
export const RoomDisplaySchema = z
  .object({
    object: z.enum(ROOM_OBJECT_IDS),
    spot: z.enum(ROOM_SPOT_IDS),
    colour: z.string().regex(/^#[0-9a-f]{6}$/iu, "Use a colour like #ffc83d"),
    numbers: z.array(z.object({ value: TextSchema, label: TextSchema })),
    /** One short text for every part of the object. */
    labels: z.record(z.string(), z.string()),
    clips: z.array(RoomClipSchema).min(1, "Add at least one clip").max(MAX_CLIPS),
  })
  .superRefine(({ object, labels }, context) => {
    const parts: readonly string[] = ROOM_OBJECTS[object];
    for (const part of parts) {
      if (!labels[part]?.trim()) context.addIssue({ code: "custom", path: ["labels", part], message: "Write a label for this part" });
    }
    for (const part of Object.keys(labels)) {
      if (!parts.includes(part)) context.addIssue({ code: "custom", path: ["labels", part], message: `This object only has: ${parts.join(", ")}` });
    }
  });
export type RoomDisplay = z.infer<typeof RoomDisplaySchema>;

const ProjectFields = {
  id: IdSchema,
  name: TextSchema,
  summary: TextSchema,
  madeWith: ListSchema.min(1, "Name at least one tool"),
  year: z.string().regex(/^\d{4}$/, "Use a year like 2026"),
  githubUrl: OptionalLinkSchema,
  liveUrl: OptionalLinkSchema,
};

/**
 * A project stands in the room, is listed below it, or is hidden. The room settings are kept
 * when a project leaves the room, unless they were never finished.
 */
export const ProjectSchema = z.discriminatedUnion("place", [
  z.object({ ...ProjectFields, place: z.literal("room"), room: RoomDisplaySchema }),
  z.object({ ...ProjectFields, place: z.enum(["list", "hidden"]), room: RoomDisplaySchema.optional().catch(undefined) }),
]);
export type Project = z.infer<typeof ProjectSchema>;
export type RoomProject = Extract<Project, { place: "room" }>;
export type ProjectPlace = Project["place"];

/** Two projects can never share an id, an object or a spot. */
export const ProjectsSchema = ProjectSchema.array().superRefine((projects, context) => {
  const owners = new Map<string, string>();
  const claim = (what: string, name: string, path: (string | number)[]) => {
    const owner = owners.get(what);
    if (owner) context.addIssue({ code: "custom", path, message: `${owner} already uses this` });
    else owners.set(what, name);
  };
  projects.forEach(({ id, name, place, room }, index) => {
    claim(`id ${id}`, name, [index, "id"]);
    if (place !== "room") return;
    claim(`object ${room.object}`, name, [index, "room", "object"]);
    claim(`spot ${room.spot}`, name, [index, "room", "spot"]);
  });
});

/** The words of the scrolling story. Every scene of the timeline needs its text. */
export const StorySchema = z.object({
  word: TextSchema.max(10, "Keep it under 10 letters, so it fits on a phone"),
  scenes: z.record(
    z.enum(STORY_SCENE_IDS),
    z.object({ title: z.string().trim(), text: z.string().trim() }).refine(({ title, text }) => title || text, { path: ["title"], error: "This scene needs some words" }),
  ),
});
export type Story = z.infer<typeof StorySchema>;

/** Who the site is about, and how to reach them. */
export const ProfileSchema = z.object({
  /** Full name, used in the footer and in search results. */
  name: TextSchema,
  /** The name people use. */
  displayName: TextSchema,
  title: TextSchema,
  location: TextSchema,
  /** Shown by search engines and when a link to the site is shared. */
  introduction: TextSchema.max(200, "Search engines cut this off after about 160 characters"),
  /** Stands above the contact links. */
  invitation: TextSchema,
  email: z.email("Use a full email address"),
  phone: TextSchema,
  linkedin: LinkSchema,
  github: LinkSchema,
});
export type Profile = z.infer<typeof ProfileSchema>;

/** One job, internship or freelance period. */
export const ExperienceSchema = z
  .object({
    id: IdSchema,
    company: TextSchema,
    companyUrl: OptionalLinkSchema,
    title: TextSchema,
    location: TextSchema,
    ...PeriodFields,
    summary: z.string().trim(),
    bullets: ListSchema,
  })
  .refine(endsAfterStart, PERIOD_ERROR);
export type Experience = z.infer<typeof ExperienceSchema>;

/** One degree. */
export const EducationSchema = z
  .object({ id: IdSchema, degree: TextSchema, institution: TextSchema, ...PeriodFields, coursework: ListSchema })
  .refine(endsAfterStart, PERIOD_ERROR);
export type Education = z.infer<typeof EducationSchema>;

/** One role in a club or community. */
export const CommunitySchema = z
  .object({ id: IdSchema, organization: TextSchema, organizationUrl: OptionalLinkSchema, role: TextSchema, ...PeriodFields, bullets: ListSchema })
  .refine(endsAfterStart, PERIOD_ERROR);
export type Community = z.infer<typeof CommunitySchema>;

export const CertificationSchema = z.object({ name: TextSchema, url: LinkSchema });
export type Certification = z.infer<typeof CertificationSchema>;

export const LanguageSchema = z.object({ name: TextSchema, proficiency: TextSchema });
export type Language = z.infer<typeof LanguageSchema>;

export const SkillGroupSchema = z.object({ category: TextSchema, items: ListSchema.min(1, "Add at least one") });
export type SkillGroup = z.infer<typeof SkillGroupSchema>;

/** The titles of the sections below the room. */
export const HeadingsSchema = z.object({
  experience: TextSchema,
  projects: TextSchema,
  skills: TextSchema,
  background: TextSchema,
  contact: TextSchema,
});
export type Headings = z.infer<typeof HeadingsSchema>;

/** All content. Every key is a file: `projects` is data/projects.json. */
export const ContentSchema = z.object({
  projects: ProjectsSchema,
  story: StorySchema,
  experience: ExperienceSchema.array(),
  education: EducationSchema.array(),
  community: CommunitySchema.array(),
  certifications: CertificationSchema.array(),
  languages: LanguageSchema.array(),
  skills: SkillGroupSchema.array(),
  profile: ProfileSchema,
  headings: HeadingsSchema,
});
export type Content = z.infer<typeof ContentSchema>;
export type SectionId = keyof Content;
export const SECTION_IDS = ContentSchema.keyof().options;
