import { ContactForm } from "@/components/sections/ContactForm";
import { type Profile, RESUME_URL } from "@/lib/content";

/** The invitation to write, with the contact form and direct links. */
export function Contact({ heading, profile }: { heading: string; profile: Profile }) {
  const { invitation, email, phone, linkedin, github } = profile;
  return (
    <section className="block block-blue" id="contact">
      <h2>{heading}</h2>
      <div className="columns">
        <div className="contact-intro">
          <p>{invitation}</p>
          <ul>
            <li>
              <a href={`mailto:${email}`}>{email}</a>
            </li>
            <li>
              <a href={`tel:${phone.replace(/[^\d+]/gu, "")}`}>{phone}</a>
            </li>
            <li>
              <a href={linkedin}>LinkedIn</a>
            </li>
            <li>
              <a href={github}>GitHub</a>
            </li>
            <li>
              <a href={RESUME_URL}>Résumé (PDF)</a>
            </li>
          </ul>
        </div>
        <ContactForm />
      </div>
    </section>
  );
}
