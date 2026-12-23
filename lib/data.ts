import { cache } from "react";
import certifications from "@/data/certifications.json";
import community from "@/data/community.json";
import education from "@/data/education.json";
import experience from "@/data/experience.json";
import headings from "@/data/headings.json";
import languages from "@/data/languages.json";
import profile from "@/data/profile.json";
import projects from "@/data/projects.json";
import skills from "@/data/skills.json";
import story from "@/data/story.json";
import { type Content, ContentSchema } from "@/lib/content";

/** The published content. A mistake in a file stops the build instead of reaching visitors. */
export const getContent = cache(
  (): Content =>
    ContentSchema.parse({ certifications, community, education, experience, headings, languages, profile, projects, skills, story }),
);
