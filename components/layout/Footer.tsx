import { BrandLogo } from "@/components/brand/BrandLogo";
import type { Profile } from "@/lib/types";

/** Closes the page with the logo and a way back to the start. */
export function Footer({ profile }: { profile: Profile }) {
  return (
    <footer className="footer">
      <BrandLogo label={profile.displayName ?? profile.name} />
      <p>
        {profile.name}, {profile.location}
      </p>
      <a className="button" href="#story">
        Back to the start
      </a>
    </footer>
  );
}
