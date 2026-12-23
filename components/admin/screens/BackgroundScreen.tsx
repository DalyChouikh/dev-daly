"use client";

import { useDraft } from "@/components/admin/DraftProvider";
import { ItemList, LinesField, PeriodField, TextField } from "@/components/admin/fields";
import { HeadingField } from "@/components/admin/HeadingField";
import { freshId } from "@/lib/admin/new-content";

/** Degrees, community work, certificates and spoken languages. */
export function BackgroundScreen() {
  const { content, update } = useDraft();
  const { education, community, certifications, languages } = content;
  return (
    <>
      <h1>School and community</h1>
      <HeadingField section="background" />

      <h2>School</h2>
      <ItemList
        path="education"
        items={education}
        onChange={(items) => update("education", items)}
        title={({ degree }) => degree}
        create={() => ({ id: freshId("degree", education), degree: "", institution: "", start: "", end: null, coursework: [] })}
        addLabel="Add a degree"
      >
        {(entry, change, path) => (
          <>
            <TextField label="Degree" path={`${path}.degree`} value={entry.degree} onChange={(degree) => change({ degree })} />
            <TextField label="School" path={`${path}.institution`} value={entry.institution} onChange={(institution) => change({ institution })} />
            <PeriodField path={path} start={entry.start} end={entry.end} onChange={change} />
            <LinesField label="Subjects" path={`${path}.coursework`} value={entry.coursework} lines={4} onChange={(coursework) => change({ coursework })} />
          </>
        )}
      </ItemList>

      <h2>Community</h2>
      <ItemList
        path="community"
        items={community}
        onChange={(items) => update("community", items)}
        title={({ organization }) => organization}
        create={() => ({ id: freshId("club", community), organization: "", organizationUrl: "", role: "", start: "", end: null, bullets: [] })}
        addLabel="Add a club"
      >
        {(entry, change, path) => (
          <>
            <TextField label="Club or community" path={`${path}.organization`} value={entry.organization} onChange={(organization) => change({ organization })} />
            <TextField label="Your role" path={`${path}.role`} value={entry.role} onChange={(role) => change({ role })} />
            <PeriodField path={path} start={entry.start} end={entry.end} onChange={change} />
            <TextField label="Website" path={`${path}.organizationUrl`} type="url" hint="Leave empty if there is none." value={entry.organizationUrl} onChange={(organizationUrl) => change({ organizationUrl })} />
            <LinesField label="What you did" path={`${path}.bullets`} value={entry.bullets} lines={3} improve={`What he did as ${entry.role} at ${entry.organization}, as a list for recruiters.`} onChange={(bullets) => change({ bullets })} />
          </>
        )}
      </ItemList>

      <h2>Certificates</h2>
      <ItemList
        path="certifications"
        items={certifications}
        onChange={(items) => update("certifications", items)}
        title={({ name }) => name}
        create={() => ({ name: "", url: "" })}
        addLabel="Add a certificate"
        sortable
      >
        {(entry, change, path) => (
          <>
            <TextField label="Name" path={`${path}.name`} value={entry.name} onChange={(name) => change({ name })} />
            <TextField label="Link to the certificate" path={`${path}.url`} type="url" value={entry.url} onChange={(url) => change({ url })} />
          </>
        )}
      </ItemList>

      <h2>Languages</h2>
      <ItemList
        path="languages"
        items={languages}
        onChange={(items) => update("languages", items)}
        title={({ name }) => name}
        create={() => ({ name: "", proficiency: "" })}
        addLabel="Add a language"
        sortable
      >
        {(entry, change, path) => (
          <>
            <TextField label="Language" path={`${path}.name`} value={entry.name} onChange={(name) => change({ name })} />
            <TextField label="How well you speak it" path={`${path}.proficiency`} value={entry.proficiency} onChange={(proficiency) => change({ proficiency })} />
          </>
        )}
      </ItemList>
    </>
  );
}
