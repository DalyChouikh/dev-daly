import { requireAdmin } from "@/lib/auth";

/** The commit this deployment was built from. The admin asks until its own commit answers. */
export function GET(request: Request) {
  return requireAdmin(request) ?? Response.json({ commit: process.env.VERCEL_GIT_COMMIT_SHA ?? null });
}
