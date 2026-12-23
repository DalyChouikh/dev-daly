import { canWrite } from "@/lib/admin/model";
import { suggest, WritingRequestSchema } from "@/lib/admin/writer";
import { requireAdmin } from "@/lib/auth";

/** Suggests texts. It never changes content. */
export async function POST(request: Request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;
  if (!canWrite()) return Response.json({ error: "Writing with AI needs GEMINI_API_KEY or OPENROUTER_API_KEY." }, { status: 503 });
  const parsed = WritingRequestSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "This text is empty or too long." }, { status: 400 });
  try {
    return Response.json(await suggest(parsed.data));
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No suggestion came back" }, { status: 502 });
  }
}
