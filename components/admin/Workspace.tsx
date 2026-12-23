"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandLogo } from "@/components/brand/BrandLogo";
import { useDraft } from "@/components/admin/DraftProvider";
import { LivePreview } from "@/components/admin/LivePreview";
import { PublishDialog } from "@/components/admin/PublishDialog";
import { SECTION_NAMES } from "@/lib/admin/changes";
import { RESUME_FILE } from "@/lib/admin/files";
import { isScreenChanged, SCREENS, screenOfPath } from "@/lib/admin/screens";

function Conflicts() {
  const { conflicts, acceptPublished } = useDraft();
  if (conflicts.length === 0) return null;
  return (
    <section className="notice-box" role="status">
      <p>Someone published newer versions of these while you were editing. Yours are shown here, and publishing replaces theirs.</p>
      <ul>
        {conflicts.map((id) => (
          <li key={id}>
            {SECTION_NAMES[id]}{" "}
            <button type="button" className="quiet-button" onClick={() => acceptPublished(id)}>
              Use the published version
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SignOut() {
  const [failed, setFailed] = useState(false);
  async function signOut() {
    const response = await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => null);
    // A full page load, so nothing of the workspace stays in memory.
    if (response?.ok) window.location.assign(new URL("/admin/login", window.location.origin).href);
    else setFailed(true);
  }
  return (
    <button type="button" className="quiet-button" onClick={signOut}>
      {failed ? "Try signing out again" : "Sign out"}
    </button>
  );
}

/** The frame around every screen: navigation, the unpublished changes, and the live preview. */
export function Workspace({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { base, content, files, hasChanges, generation, status, setFocus } = useDraft();
  const [publishing, setPublishing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const screen = useMemo(() => screenOfPath(pathname), [pathname]);
  const navigation = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!screen) return;
    setFocus(screen.focus);
    // On phones the navigation is a strip that scrolls sideways.
    navigation.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [screen, setFocus]);

  const state = { building: "Building the site…", live: "Your changes are live", slow: "Still building. Check Vercel." };
  const summary = hasChanges ? "Unpublished changes, saved in this browser" : status.step in state ? state[status.step as keyof typeof state] : "Everything is published";

  return (
    <div className="admin" data-previewing={previewing}>
      <a className="skip-link" href="#editor">
        Skip to the editor
      </a>
      <header className="bar">
        <Link href="/admin" className="bar-logo" aria-label="Admin start">
          <BrandLogo label="" />
        </Link>
        <p className="bar-state" role="status" data-waiting={hasChanges}>
          {summary}
        </p>
        <div className="bar-actions">
          <button type="button" className="button preview-toggle" aria-pressed={previewing} onClick={() => setPreviewing(!previewing)}>
            {previewing ? "Back to editing" : "Preview"}
          </button>
          <button type="button" className="button button-yellow" disabled={!hasChanges} onClick={() => setPublishing(true)}>
            Publish
          </button>
        </div>
      </header>

      <nav ref={navigation} className="screens" aria-label="Admin">
        <ul>
          {SCREENS.map((item) => (
            <li key={item.href}>
              <Link href={item.href} aria-current={screen?.href === item.href ? "page" : undefined}>
                {item.name}
                {isScreenChanged(item, base, content) || (item.parts.includes(RESUME_FILE) && RESUME_FILE in files) ? <span className="changed" title="Has unpublished changes" /> : null}
              </Link>
            </li>
          ))}
        </ul>
        <div className="screens-end">
          <a href="/" target="_blank" rel="noopener" className="quiet-button">
            Open the site
          </a>
          <SignOut />
        </div>
      </nav>

      <main id="editor" className="editor">
        <Conflicts />
        {/* A new key makes every field start again after the content was replaced. */}
        <div key={generation}>{children}</div>
      </main>

      <LivePreview visible={previewing} />
      {publishing ? <PublishDialog onClose={() => setPublishing(false)} /> : null}
    </div>
  );
}
