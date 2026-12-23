const API = "https://api.github.com";

export interface TreeFile {
  path: string;
  sha: string;
}

/** What a commit does with one file: new text, an uploaded file, or removal. */
export type TreeChange = { path: string; content: string } | { path: string; sha: string | null };

export class GitHubError extends Error {
  constructor(
    readonly status: number,
    what: string,
  ) {
    super(
      status === 401 || status === 403
        ? `GitHub refused to ${what}. Check that GITHUB_TOKEN has not expired and may write to this repository.`
        : `GitHub could not ${what} (error ${status}). Try again in a minute.`,
    );
  }
}

interface RequestOptions {
  method?: "POST" | "PATCH";
  body?: object;
  /** Asks for the file itself instead of a description of it. */
  raw?: boolean;
}

function setting(name: "GITHUB_TOKEN" | "GITHUB_REPO_OWNER" | "GITHUB_REPO_NAME"): string {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is not set, so the admin cannot reach the repository.`);
  return value;
}

async function send(path: string, what: string, { method, body, raw }: RequestOptions = {}): Promise<Response> {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${setting("GITHUB_TOKEN")}`,
      Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  if (!response.ok) throw new GitHubError(response.status, what);
  return response;
}

const repository = () => `/repos/${setting("GITHUB_REPO_OWNER")}/${setting("GITHUB_REPO_NAME")}`;

/** The newest commit on a branch. */
export async function readHead(branch: string): Promise<string> {
  const response = await send(`${repository()}/git/ref/heads/${branch}`, `find the branch "${branch}"`);
  const { object }: { object: { sha: string } } = await response.json();
  return object.sha;
}

/** Every file in a commit, with the fingerprint of its content. */
export async function readTree(commit: string): Promise<{ sha: string; files: TreeFile[] }> {
  const commitResponse = await send(`${repository()}/git/commits/${commit}`, "read the latest version");
  const { tree }: { tree: { sha: string } } = await commitResponse.json();
  const response = await send(`${repository()}/git/trees/${tree.sha}?recursive=1`, "list the files");
  const { tree: files }: { tree: TreeFile[] } = await response.json();
  return { sha: tree.sha, files };
}

/** The text of a file, by its fingerprint. */
export async function readText(sha: string): Promise<string> {
  const response = await send(`${repository()}/git/blobs/${sha}`, "read the content", { raw: true });
  return response.text();
}

/** Stores a file without showing it anywhere yet. A commit can then use its fingerprint. */
export async function storeFile(bytes: Buffer): Promise<string> {
  const response = await send(`${repository()}/git/blobs`, "save the file", {
    method: "POST",
    body: { content: bytes.toString("base64"), encoding: "base64" },
  });
  const { sha }: { sha: string } = await response.json();
  return sha;
}

interface Commit {
  branch: string;
  parent: string;
  parentTree: string;
  message: string;
  changes: readonly TreeChange[];
}

/** Makes one commit with all changes. GitHub refuses it if someone else committed in between. */
export async function commit({ branch, parent, parentTree, message, changes }: Commit): Promise<string> {
  const treeResponse = await send(`${repository()}/git/trees`, "prepare the changes", {
    method: "POST",
    body: { base_tree: parentTree, tree: changes.map((change) => ({ mode: "100644", type: "blob", ...change })) },
  });
  const { sha: tree }: { sha: string } = await treeResponse.json();
  const commitResponse = await send(`${repository()}/git/commits`, "save the changes", { method: "POST", body: { message, tree, parents: [parent] } });
  const { sha }: { sha: string } = await commitResponse.json();
  await send(`${repository()}/git/refs/heads/${branch}`, "publish the changes", { method: "PATCH", body: { sha, force: false } });
  return sha;
}

export interface RepositoryFacts {
  name: string;
  description: string;
  year: string;
  /** The main language and the topics. */
  tools: string[];
  website: string;
}

/** Repository names have dashes and often no capitals. "url-shortener" becomes "Url shortener". */
function readableName(repositoryName: string): string {
  const words = repositoryName.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Reads what GitHub knows about a public repository, to start a new project from it. */
export async function readRepository(owner: string, name: string): Promise<RepositoryFacts> {
  const response = await send(`/repos/${owner}/${name}`, `find ${owner}/${name}`);
  const facts: { name: string; description: string | null; created_at: string; language: string | null; topics: string[]; homepage: string | null } =
    await response.json();
  return {
    name: readableName(facts.name),
    description: facts.description ?? "",
    year: facts.created_at.slice(0, 4),
    tools: [...(facts.language ? [facts.language] : []), ...facts.topics],
    website: facts.homepage ?? "",
  };
}

/** The text of a repository's README, or nothing when it has none. */
export async function readReadme(owner: string, name: string): Promise<string> {
  try {
    return await (await send(`/repos/${owner}/${name}/readme`, "read the README", { raw: true })).text();
  } catch (error) {
    if (error instanceof GitHubError && error.status === 404) return "";
    throw error;
  }
}
