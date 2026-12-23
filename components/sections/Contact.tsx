import { ContactForm } from "@/components/sections/ContactForm";
import type { Profile } from "@/lib/types";

/** The invitation to write, with the contact form and direct links. */
export function Contact({ profile, resumeUrl }: { profile: Profile; resumeUrl: string }) {
  const { bio = [], email, phone, socialLinks } = profile;
  return (
    <section className="block block-blue" id="contact">
      <h2>Got something to open?</h2>
      <div className="columns">
        <div className="contact-intro">
          {bio.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
          <ul>
            <li>
              <a href={`mailto:${email}`}>{email}</a>
            </li>
            <li>
              <a href={`tel:${phone.replace(/[^\d+]/gu, "")}`}>{phone}</a>
            </li>
            <li>
              <a href={socialLinks.linkedin}>LinkedIn</a>
            </li>
            <li>
              <a href={socialLinks.github}>GitHub</a>
            </li>
            <li>
              <a href={resumeUrl}>Résumé (PDF)</a>
            </li>
          </ul>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
