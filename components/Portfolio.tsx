import { Footer } from "@/components/layout/Footer";
import { Background } from "@/components/sections/Background";
import { Contact } from "@/components/sections/Contact";
import { Experience } from "@/components/sections/Experience";
import { OtherProjects } from "@/components/sections/OtherProjects";
import { Skills } from "@/components/sections/Skills";
import { RoomList } from "@/components/world/RoomList";
import { World } from "@/components/world/World";
import type { Content } from "@/lib/content";
import { getListedProjects, getRoomProjects } from "@/lib/portfolio";
import "@/app/portfolio.css";

/** The whole site for the given content. The page and the admin's live preview both use it. */
export function Portfolio({ content }: { content: Content }) {
  const { profile, story, projects, headings } = content;
  const roomProjects = getRoomProjects(projects);

  return (
    <div className="site">
      <a className="skip-link" href="#experience">
        Skip to experience
      </a>
      <noscript>
        <style>{".world-canvas,.world-tags,.world-stop,.panel,.music-invitation,.music-switch,.caption:not([data-scene=intro]){display:none!important}.world{height:auto!important}.room-list{position:static!important;clip-path:none!important;width:auto!important;height:auto!important}"}</style>
      </noscript>
      <World story={story} projects={roomProjects} profile={profile}>
        <RoomList projects={roomProjects} />
      </World>
      <div className="after-story">
        <main>
          <Experience heading={headings.experience} entries={content.experience} />
          <OtherProjects heading={headings.projects} projects={getListedProjects(projects)} githubUrl={profile.github} />
          <Skills heading={headings.skills} groups={content.skills} />
          <Background
            heading={headings.background}
            education={content.education}
            community={content.community}
            certifications={content.certifications}
            languages={content.languages}
          />
          <Contact heading={headings.contact} profile={profile} />
        </main>
        <Footer profile={profile} />
      </div>
    </div>
  );
}
