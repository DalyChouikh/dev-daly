"use client";

import { useDraft } from "@/components/admin/DraftProvider";
import { ItemList, LinesField, TextField } from "@/components/admin/fields";
import { HeadingField } from "@/components/admin/HeadingField";

/** Tools by area, in the order they appear on the site. */
export function SkillsScreen() {
  const { content, update } = useDraft();
  return (
    <>
      <h1>Skills</h1>
      <HeadingField section="skills" />
      <ItemList
        path="skills"
        items={content.skills}
        onChange={(items) => update("skills", items)}
        title={({ category }) => category}
        create={() => ({ category: "", items: [] })}
        addLabel="Add an area"
        sortable
      >
        {(group, change, path) => (
          <>
            <TextField label="Area" path={`${path}.category`} value={group.category} onChange={(category) => change({ category })} />
            <LinesField label="Tools" path={`${path}.items`} value={group.items} lines={5} onChange={(items) => change({ items })} />
          </>
        )}
      </ItemList>
    </>
  );
}
