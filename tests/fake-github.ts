import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spyOn } from "bun:test";

const ROOT = join(import.meta.dir, "..");
const MEDIA = "public/media/room";

type Files = Map<string, string>;
interface TreeEntry {
  path: string;
  content?: string;
  sha?: string | null;
}

/** A repository in memory that answers the GitHub calls the admin makes. It starts with this repository's content. */
export function startFakeGitHub(branch: string) {
  const blobs = new Map<string, string>();
  const trees = new Map<string, Files>();
  const commits = new Map<string, { tree: string; parent?: string; message: string }>();
  let head = "";

  const store = (text: string) => {
    const sha = createHash("sha1").update(text).digest("hex");
    blobs.set(sha, text);
    return sha;
  };
  const storeTree = (files: Files) => {
    const sha = store(JSON.stringify([...files]));
    trees.set(sha, files);
    return sha;
  };
  const addCommit = (files: Files, message: string) => {
    const tree = storeTree(files);
    const sha = store(`${tree} ${head} ${message}`);
    commits.set(sha, { tree, parent: head, message });
    return sha;
  };
  const filesAtHead = () => trees.get(commits.get(head)?.tree ?? "") ?? new Map<string, string>();
  const read = (folder: string, name: string) => [`${folder}/${name}`, store(readFileSync(join(ROOT, folder, name), "latin1"))] as const;

  head = addCommit(
    new Map([
      ...readdirSync(join(ROOT, "data")).map((name) => [`data/${name}`, store(readFileSync(join(ROOT, "data", name), "utf-8"))] as const),
      ...readdirSync(join(ROOT, MEDIA)).map((name) => read(MEDIA, name)),
    ]),
    "start",
  );

  const answer = (method: string, path: string, body: string): Response => {
    const input = body ? JSON.parse(body) : {};
    const [, kind, id = ""] = /\/git\/(refs|ref|commits|trees|blobs)\/?([^?]*)/.exec(path) ?? [];
    if (method === "GET" && kind === "ref") return id === `heads/${branch}` ? Response.json({ object: { sha: head } }) : new Response(null, { status: 404 });
    if (method === "GET" && kind === "commits") return Response.json({ tree: { sha: commits.get(id)?.tree } });
    if (method === "GET" && kind === "trees") return Response.json({ tree: [...(trees.get(id) ?? [])].map(([file, sha]) => ({ path: file, sha })) });
    if (method === "GET" && kind === "blobs") return new Response(blobs.get(id));
    if (method === "POST" && kind === "blobs") return Response.json({ sha: store(Buffer.from(input.content, "base64").toString("latin1")) });
    if (method === "POST" && kind === "trees") {
      const files: Files = new Map(trees.get(input.base_tree));
      for (const { path: file, content, sha } of input.tree as TreeEntry[]) {
        if (sha === null) files.delete(file);
        else files.set(file, sha ?? store(content ?? ""));
      }
      return Response.json({ sha: storeTree(files) });
    }
    if (method === "POST" && kind === "commits") {
      const sha = store(`${input.tree} ${input.parents[0]} ${input.message}`);
      commits.set(sha, { tree: input.tree, parent: input.parents[0], message: input.message });
      return Response.json({ sha });
    }
    if (method === "PATCH" && kind === "refs") {
      if (commits.get(input.sha)?.parent !== head) return new Response(null, { status: 422 });
      head = input.sha;
      return Response.json({});
    }
    return new Response(null, { status: 404 });
  };

  const requests = spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, options?: RequestInit) => answer(options?.method ?? "GET", String(input), typeof options?.body === "string" ? options.body : ""),
      { preconnect: () => undefined },
    ),
  );

  return {
    requests,
    head: () => head,
    message: () => commits.get(head)?.message,
    paths: () => [...filesAtHead().keys()],
    read: (path: string) => blobs.get(filesAtHead().get(path) ?? ""),
    /** Someone else commits a change to one file. */
    commitElsewhere(path: string, text: string) {
      head = addCommit(new Map([...filesAtHead(), [path, store(text)]]), "made elsewhere");
    },
  };
}
