"use client";

import { useDraft } from "@/components/admin/DraftProvider";
import { FilePicker } from "@/components/admin/FilePicker";
import { TextField } from "@/components/admin/fields";
import { HeadingField } from "@/components/admin/HeadingField";
import { fileProblem, RESUME_FILE } from "@/lib/admin/files";
import { type Profile, RESUME_URL } from "@/lib/content";

function Resume() {
  const { files, addFiles } = useDraft();
  const chosen = files[RESUME_FILE];

  async function choose(file: File) {
    const problem = fileProblem(RESUME_FILE, new Uint8Array(await file.arrayBuffer()));
    if (problem) throw new Error(problem);
    addFiles([{ path: RESUME_FILE, blob: file }]);
  }

  return (
    <section className="card">
      <h2>Résumé</h2>
      <p>
        <a href={chosen?.url ?? RESUME_URL} target="_blank" rel="noopener">
          {chosen ? "Open the new résumé" : "Open the current résumé"}
        </a>
        {chosen ? ", which is not published yet." : ""}
      </p>
      <FilePicker label="Choose a new PDF" accept="application/pdf" onPick={choose} />
    </section>
  );
}

/** Who the site is about, how to reach them, and the résumé. */
export function ContactScreen() {
  const { content, update } = useDraft();
  const { profile } = content;
  const field = (key: keyof Profile) => ({ path: `profile.${key}`, value: profile[key], onChange: (value: string) => update("profile", { ...profile, [key]: value }) });

  return (
    <>
      <h1>Contact and résumé</h1>
      <Resume />
      <HeadingField section="contact" />
      <TextField label="Invitation" hint="Stands above your contact links." lines={3} improve="An invitation to write to him, above his contact links." {...field("invitation")} />
      <div className="pair">
        <TextField label="Email" type="email" {...field("email")} />
        <TextField label="Phone" type="tel" {...field("phone")} />
      </div>
      <TextField label="LinkedIn" type="url" {...field("linkedin")} />
      <TextField label="GitHub" type="url" {...field("github")} />

      <h2>About you</h2>
      <div className="pair">
        <TextField label="Name people use" {...field("displayName")} />
        <TextField label="Full name" hint="In the footer and in search results." {...field("name")} />
      </div>
      <div className="pair">
        <TextField label="Job title" {...field("title")} />
        <TextField label="Location" {...field("location")} />
      </div>
      <TextField label="Text for search engines" hint="People see this on Google and when they share your link. About 160 characters." lines={3} improve="One or two sentences about him for Google results and shared links. At most 160 characters." {...field("introduction")} />
    </>
  );
}
