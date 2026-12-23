"use client";

import { useDraft } from "@/components/admin/DraftProvider";
import { ItemList, LinesField, PeriodField, TextField } from "@/components/admin/fields";
import { HeadingField } from "@/components/admin/HeadingField";
import { freshId } from "@/lib/admin/new-content";
import type { Experience } from "@/lib/content";

/** Jobs, internships and freelance work. The site sorts them by date. */
export function ExperienceScreen() {
  const { content, update } = useDraft();
  const entries = content.experience;
  const create = (): Experience => ({
    id: freshId("job", entries),
    company: "",
    companyUrl: "",
    title: "",
    location: "",
    start: "",
    end: null,
    summary: "",
    bullets: [],
  });

  return (
    <>
      <h1>Experience</h1>
      <p className="lead">Current work comes first on the site, then the newest.</p>
      <HeadingField section="experience" />
      <ItemList path="experience" items={entries} onChange={(items) => update("experience", items)} title={({ company }) => company} create={create} addLabel="Add a job">
        {(entry, change, path) => (
          <>
            <TextField label="Company" path={`${path}.company`} value={entry.company} onChange={(company) => change({ company })} />
            <TextField label="Your role" path={`${path}.title`} value={entry.title} onChange={(title) => change({ title })} />
            <PeriodField path={path} start={entry.start} end={entry.end} onChange={change} />
            <TextField label="Where" path={`${path}.location`} hint="A city, or “Remote”." value={entry.location} onChange={(location) => change({ location })} />
            <TextField label="Company website" path={`${path}.companyUrl`} type="url" hint="Leave empty if there is none." value={entry.companyUrl} onChange={(companyUrl) => change({ companyUrl })} />
            <TextField label="In one sentence" path={`${path}.summary`} hint="Stands above the details in bigger letters." value={entry.summary} lines={2} improve={`One sentence that sums up his work as ${entry.title} at ${entry.company}.`} onChange={(summary) => change({ summary })} />
            <LinesField label="What you did" path={`${path}.bullets`} value={entry.bullets} lines={5} improve={`What he did as ${entry.title} at ${entry.company}, as a list for recruiters.`} onChange={(bullets) => change({ bullets })} />
          </>
        )}
      </ItemList>
    </>
  );
}
