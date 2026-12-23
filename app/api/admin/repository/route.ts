import { z } from "zod";
import { readRepository } from "@/lib/admin/github";
import { requireAdmin } from "@/lib/auth";

const RepositoryRequestSchema = z.object({ url: z.string().regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/) });

/** Reads a repository's facts, to fill in a new project. */
export async function POST(request: Request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;
  const parsed = RepositoryRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Use a link like https://github.com/name/project" }, { status: 400 });
  const [owner, name] = new URL(parsed.data.url).pathname.split("/").filter(Boolean);
  try {
    return Response.json(await readRepository(owner, name.replace(/\.git$/, "")));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "GitHub did not answer" }, { status: 502 });
  }
}
