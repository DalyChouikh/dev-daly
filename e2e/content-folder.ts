import { cpSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const ROOT = process.cwd();

/** The admin under test publishes into this copy, never into the repository. */
export const CONTENT_FOLDER = join(tmpdir(), "portfolio-admin-tests");

/** Starts again with a fresh copy of the content. */
export function resetContent(): void {
  rmSync(CONTENT_FOLDER, { recursive: true, force: true });
  for (const folder of ["data", "public/media/room"]) cpSync(join(ROOT, folder), join(CONTENT_FOLDER, folder), { recursive: true });
}

export const readPublished = (path: string): string => readFileSync(join(CONTENT_FOLDER, path), "utf-8");
