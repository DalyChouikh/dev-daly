import type { Metadata } from "next";
import { Footer } from "@/components/layout/Footer";
import { Background } from "@/components/sections/Background";
import { Contact } from "@/components/sections/Contact";
import { Experience } from "@/components/sections/Experience";
import { OtherProjects } from "@/components/sections/OtherProjects";
import { Skills } from "@/components/sections/Skills";
import { RoomList } from "@/components/world/RoomList";
import { World } from "@/components/world/World";
import {
  getCertifications,
  getEducation,
  getExperience,
  getLanguages,
  getLeadership,
  getProfile,
  getProjects,
  getSiteConfig,
  getSkills,
  getStory,
} from "@/lib/data";
import { getOtherProjects, getRoomProjects } from "@/lib/portfolio";
import "./portfolio.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** The story and the room come first, the facts follow. Everything except the 3D is rendered on the server. */
export default function HomePage() {
  const profile = getProfile();
  const { navItems, resumeUrl } = getSiteConfig();
  const projects = getProjects();
  const roomProjects = getRoomProjects(projects);
  const name = profile.displayName ?? profile.name;
  const signature = `${name}, ${profile.title.replace("&", "and").toLowerCase().replace(/\bai\b/u, "AI")} in ${profile.location}`;

  return (
    <div className="site">
      <a className="skip-link" href="#experience">
        Skip to experience
      </a>
      <noscript>
        <style>{".world-canvas,.world-tags,.panel,.caption:not([data-scene=intro]){display:none!important}.world{height:auto!important}.room-list{position:static!important;clip-path:none!important;width:auto!important;height:auto!important}"}</style>
      </noscript>
      <World story={getStory()} projects={roomProjects} navItems={navItems} resumeUrl={resumeUrl} name={name} signature={signature}>
        <RoomList projects={roomProjects} />
      </World>
      <main>
        <Experience entries={getExperience()} />
        <OtherProjects projects={getOtherProjects(projects)} githubUrl={profile.socialLinks.github} />
        <Skills categories={getSkills()} />
        <Background education={getEducation()} leadership={getLeadership()} certifications={getCertifications()} languages={getLanguages()} />
        <Contact profile={profile} resumeUrl={resumeUrl} />
      </main>
      <Footer profile={profile} />
    </div>
  );
}
