import { ZodError } from "zod";
import { ConflictError, getContentStore, PublishRequestSchema } from "@/lib/admin/store";
import { requireAdmin } from "@/lib/auth";

/** Publishes the changed sections and files together. Answers 409 with the latest content after a conflict. */
export async function POST(request: Request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;
  try {
    const published = await getContentStore().publish(PublishRequestSchema.parse(await request.json()));
    return Response.json(published);
  } catch (error) {
    if (error instanceof ConflictError) return Response.json({ error: error.message, latest: error.latest }, { status: 409 });
    if (error instanceof ZodError || error instanceof SyntaxError) return Response.json({ error: "Some content is not valid, so nothing was published." }, { status: 400 });
    return Response.json({ error: error instanceof Error ? error.message : "Publishing failed" }, { status: 500 });
  }
}
