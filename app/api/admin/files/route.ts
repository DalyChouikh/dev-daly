import { fileProblem, MAX_FILE_BYTES } from "@/lib/admin/files";
import { getContentStore } from "@/lib/admin/store";
import { requireAdmin } from "@/lib/auth";

/** Takes one file as the request body and keeps it until it is published. */
export async function POST(request: Request) {
  const unauthorized = requireAdmin(request);
  if (unauthorized) return unauthorized;
  if (Number(request.headers.get("content-length")) > MAX_FILE_BYTES) return Response.json({ error: "This file is too big" }, { status: 413 });
  const path = new URL(request.url).searchParams.get("path") ?? "";
  const bytes = Buffer.from(await request.arrayBuffer());
  const problem = fileProblem(path, bytes);
  if (problem) return Response.json({ error: problem }, { status: 400 });
  try {
    return Response.json({ id: await getContentStore().upload(path, bytes) });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "The upload failed" }, { status: 500 });
  }
}
