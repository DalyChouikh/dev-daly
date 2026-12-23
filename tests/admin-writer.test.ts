import { afterEach, beforeEach, describe, expect, mock, spyOn, test } from "bun:test";
import { POST as write } from "@/app/api/admin/write/route";
import { readRepository } from "@/lib/admin/github";
import { checkNumbers, type ProjectSuggestions, readableReadme, type TextSuggestions, type WritingRequest } from "@/lib/admin/writer";
import { createAdminSession } from "@/lib/auth";
import { getContent } from "@/lib/data";

const ENVIRONMENT = { ADMIN_PASSWORD: "test password", GITHUB_TOKEN: "github-token", GITHUB_REPO_OWNER: "owner", GITHUB_REPO_NAME: "repository", OPENROUTER_API_KEY: "openrouter-key" };
const original = Object.fromEntries(Object.keys(ENVIRONMENT).map((key) => [key, process.env[key]]));

const README = `# Gestura
<p align="center"><img src="logo.png"></p>
![build](https://ci.test/badge.svg)
Control your computer with 12 hand signs. See the [docs](https://docs.test/start).
\`\`\`bash
npm install 99
\`\`\``;

interface AskedModel {
  models: string[];
  messages: { role: string; content: string }[];
  response_format: { json_schema: { schema: { properties: Record<string, object> } } };
}

let asked: AskedModel[] = [];

/** GitHub answers with one repository, and the model with the given answer. */
function startServices(answer: object | string, status = 200, usage?: object) {
  asked = [];
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(
      async (input: string | URL | Request, options?: RequestInit) => {
        const url = String(input);
        if (url.endsWith("/chat/completions")) {
          asked.push(JSON.parse(String(options?.body)));
          const content = typeof answer === "string" ? answer : JSON.stringify(answer);
          return status === 200 ? Response.json({ model: "google/gemini-helium", choices: [{ message: { content } }], usage }) : new Response(null, { status });
        }
        if (url.endsWith("/readme")) return new Response(README);
        return Response.json({ name: "gestura", description: "Hand signs", created_at: "2026-01-02", language: "Python", topics: ["opencv"], homepage: null });
      },
      { preconnect: () => undefined },
    ),
  );
}

beforeEach(() => {
  Object.assign(process.env, ENVIRONMENT);
});

afterEach(() => {
  mock.restore();
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete process.env[key];
    else Object.assign(process.env, { [key]: value });
  }
});

const send = (body: object, session = `admin_session=${createAdminSession()}`) =>
  write(new Request("https://portfolio.test/api/admin/write", { method: "POST", headers: { Cookie: session }, body: JSON.stringify(body) }));

const text: WritingRequest = { task: "text", goal: "shorter", purpose: "The summary of Gestura", text: "It has 12 signs.", earlier: ["An older idea"] };
const project: WritingRequest = { task: "project", name: "Gestura", githubUrl: "https://github.com/DalyChouikh/gestura", notes: "I built it with 2 friends.", object: "easel", earlier: [] };

describe("asking for texts", () => {
  test("needs a session, a key and a sensible request, and otherwise costs nothing", async () => {
    startServices({ options: [] });
    expect((await send(text, "")).status).toBe(401);
    expect((await send({ ...text, text: " " })).status).toBe(400);
    expect((await send({ ...text, text: "x".repeat(5000) })).status).toBe(400);
    expect((await send({ ...project, githubUrl: "https://elsewhere.test/a/b" })).status).toBe(400);
    expect((await (await send({ ...project, githubUrl: "", notes: " " })).json()).error).toContain("nothing to write about");
    delete process.env.OPENROUTER_API_KEY;
    expect((await send(text)).status).toBe(503);
    expect(asked).toHaveLength(0);
  });

  test("offers other wordings, and marks numbers that Daly never wrote", async () => {
    startServices({ options: ["12 signs.", " 40 signs for 1,000 people. "] });
    const { options }: TextSuggestions = await (await send(text)).json();
    expect(options).toEqual([
      { text: "12 signs.", unknownNumbers: [] },
      { text: "40 signs for 1,000 people.", unknownNumbers: ["40", "1000"] },
    ]);
    const [{ models, messages }] = asked;
    expect(models[0]).toBe("google/gemini-helium");
    expect(messages[0].content).toContain(getContent().projects[0].summary);
    expect(messages[1].content).toContain("It has 12 signs.");
    expect(messages[1].content).toContain("- An older idea");
  });

  test("reads the code and the notes, and labels exactly the parts of the object", async () => {
    startServices({ summaries: ["Control a computer with 12 hand signs."], madeWith: ["Python", "OpenCV"], labels: { left: "A camera sees 3 hands", right: "Signs become clicks", wire: "Made with friends" } });
    const suggestions: ProjectSuggestions = await (await send(project)).json();
    expect(suggestions.summaries[0].unknownNumbers).toEqual([]);
    expect(suggestions.madeWith).toEqual(["Python", "OpenCV"]);
    expect(suggestions.labels?.left).toEqual({ text: "A camera sees 3 hands", unknownNumbers: ["3"] });
    const [{ messages, response_format }] = asked;
    expect(messages[1].content).toContain("I built it with 2 friends.");
    expect(messages[1].content).toContain("Control your computer with 12 hand signs. See the docs.");
    expect(response_format.json_schema.schema.properties.labels).toMatchObject({ required: ["left", "right", "wire"], additionalProperties: false });
  });

  test("learns the voice from the other projects, not from the one it writes about", async () => {
    const [first, second] = getContent().projects;
    startServices({ summaries: ["Something new."], madeWith: ["Go"] });
    await send({ ...project, name: first.name, object: null });
    expect(asked[0].messages[0].content).not.toContain(first.summary);
    expect(asked[0].messages[0].content).toContain(second.summary);
  });

  test("a project outside the room gets no labels", async () => {
    startServices({ summaries: ["Hand signs."], madeWith: ["Python"] });
    const suggestions: ProjectSuggestions = await (await send({ ...project, object: null })).json();
    expect(suggestions.labels).toBeNull();
    expect(asked[0].response_format.json_schema.schema.properties).not.toHaveProperty("labels");
  });

  test.each([
    [{ is_byok: true }, "Written by gemini-helium, with your own Google key."],
    [{ is_byok: false }, "Written by gemini-helium, paid from your OpenRouter credit."],
    [undefined, "Written by gemini-helium."],
    [{ cost: 0 }, "Written by gemini-helium."],
  ])("says who wrote it and who paid", async (usage, expected) => {
    startServices({ options: ["Short."] }, 200, usage);
    const { note }: TextSuggestions = await (await send(text)).json();
    expect(note).toBe(expected);
  });

  test.each([
    [401, "refused the key"],
    [402, "no credit"],
    [429, "limit is reached"],
    [500, "error 500"],
  ])("explains answer %d", async (status, words) => {
    startServices({}, status);
    const response = await send(text);
    expect(response.status).toBe(502);
    const { error }: { error: string } = await response.json();
    expect(error).toContain(words);
    expect(error).not.toContain(ENVIRONMENT.OPENROUTER_API_KEY);
  });

  test.each(["not json", { something: "else" }])("does not show an answer in the wrong shape", async (answer) => {
    startServices(answer);
    expect((await (await send(text)).json()).error).toBe("The answer was not usable. Try again.");
  });
});

test("a README keeps its words and loses its code, badges and links", () => {
  expect(readableReadme(README)).toBe("# Gestura\n\nControl your computer with 12 hand signs. See the docs.");
  expect(readableReadme("a".repeat(20_000)).length).toBeLessThan(8_000);
});

test("numbers are compared by value", () => {
  expect(checkNumbers("1,000 links and 3.5 seconds", "1000 links, 3.5 s").unknownNumbers).toEqual([]);
  expect(checkNumbers("23+ tools", "tools").unknownNumbers).toEqual(["23"]);
});

test.each([
  ["gestura", "Gestura"],
  ["url-shortener", "Url shortener"],
  ["TapNShow", "TapNShow"],
])("a repository called %s starts as %s", async (repositoryName, expected) => {
  spyOn(globalThis, "fetch").mockImplementation(
    Object.assign(async () => Response.json({ name: repositoryName, description: null, created_at: "2026-01-02", language: null, topics: [], homepage: null }), { preconnect: () => undefined }),
  );
  expect((await readRepository("owner", repositoryName)).name).toBe(expected);
});
