"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useDraft } from "@/components/admin/DraftProvider";
import { describeChange } from "@/lib/admin/changes";
import { RESUME_FILE } from "@/lib/admin/files";
import { screenOfProblem } from "@/lib/admin/screens";

const PROGRESS = {
  uploading: "Uploading files…",
  saving: "Saving the changes…",
  building: "Published. Vercel is building the site, which usually takes about a minute. You can close this.",
  live: "Your changes are live.",
  slow: "Published, but the build is taking longer than usual. Check the deployment in Vercel.",
};

/** Shows what will change, says what still needs fixing, and publishes everything together. */
export function PublishDialog({ onClose }: { onClose: () => void }) {
  const { branch, base, content, files, changes, hasChanges, problems, revealProblems, status, publish, discard } = useDraft();
  const dialog = useRef<HTMLDialogElement>(null);
  const [discarding, setDiscarding] = useState(false);
  const working = status.step === "uploading" || status.step === "saving";
  const done = !hasChanges && status.step !== "idle" && status.step !== "failed";

  useEffect(() => {
    dialog.current?.showModal();
    revealProblems();
  }, [revealProblems]);

  const toFix = new Map([...problems.keys()].map((path) => screenOfProblem(path, content.projects)).map((screen) => [screen.href, screen.name]));

  return (
    <dialog ref={dialog} className="dialog" aria-labelledby="publish-title" onClose={onClose} onCancel={(event) => working && event.preventDefault()}>
      <h2 id="publish-title">{done ? "Published" : toFix.size > 0 ? "Not ready yet" : "Publish these changes?"}</h2>
      {done ? null : toFix.size > 0 ? (
        <>
          <p>Something is missing or wrong here:</p>
          <ul>
            {[...toFix].map(([href, name]) => (
              <li key={href}>
                <Link href={href} onClick={() => dialog.current?.close()}>
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <>
          <ul>
            {changes.map((id) => (
              <li key={id}>{describeChange(id, base, content)}</li>
            ))}
            {RESUME_FILE in files ? <li>A new résumé</li> : null}
          </ul>
          <p className="hint">{branch === "main" ? "They go to your live site." : branch ? `They go to the branch ${branch}, not to your live site.` : "They are written to the files on this computer."}</p>
        </>
      )}
      <p role="status" className={status.step === "failed" ? "problem" : undefined}>
        {status.step === "failed" ? status.message : status.step === "idle" ? "" : PROGRESS[status.step]}
      </p>
      <div className="dialog-actions">
        {done ? null : (
          <>
            <button type="button" className="button button-yellow" disabled={working || toFix.size > 0 || !hasChanges} onClick={publish}>
              Publish
            </button>
            <button
              type="button"
              className="button"
              disabled={working}
              onClick={() => {
                if (!discarding) {
                  setDiscarding(true);
                  return;
                }
                discard();
                dialog.current?.close();
              }}
            >
              {discarding ? "Yes, throw them away" : "Throw the changes away"}
            </button>
          </>
        )}
        <button type="button" className="quiet-button" disabled={working} onClick={() => dialog.current?.close()}>
          {done ? "Close" : "Keep editing"}
        </button>
      </div>
    </dialog>
  );
}
