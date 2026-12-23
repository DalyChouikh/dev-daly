"use client";

import { useDraft } from "@/components/admin/DraftProvider";
import { TextField } from "@/components/admin/fields";
import type { Headings } from "@/lib/content";

/** The title a section has on the site. */
export function HeadingField({ section }: { section: keyof Headings }) {
  const { content, update } = useDraft();
  return (
    <TextField
      label="Title of this section"
      path={`headings.${section}`}
      value={content.headings[section]}
      onChange={(value) => update("headings", { ...content.headings, [section]: value })}
    />
  );
}
