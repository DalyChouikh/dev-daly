import { afterEach, beforeEach, describe, expect, mock, setSystemTime, spyOn, test } from "bun:test";
import { addHours, addMinutes } from "date-fns";
import { NextRequest } from "next/server";
import { DELETE as signOut, POST as signIn } from "@/app/api/admin/auth/route";
import { POST as uploadFile } from "@/app/api/admin/files/route";
import { POST as publish } from "@/app/api/admin/publish/route";
import { POST as readRepository } from "@/app/api/admin/repository/route";
import { GET as readVersion } from "@/app/api/admin/version/route";
import { MAX_FILE_BYTES } from "@/lib/admin/files";
import { createAdminSession, isValidAdminSession } from "@/lib/auth";
import { proxy } from "@/proxy";

const PASSWORD = "test:password-with-colon";
const SITE = "https://portfolio.test";
const ENVIRONMENT = { ADMIN_PASSWORD: PASSWORD, GITHUB_TOKEN: "test-token", GITHUB_REPO_OWNER: "test-owner", GITHUB_REPO_NAME: "test-repo", NODE_ENV: "production" };
const original = Object.fromEntries(Object.keys(ENVIRONMENT).map((key) => [key, process.env[key]]));

const restoreEnvironment = (values: Record<string, string | undefined>) => {
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else Object.assign(process.env, { [key]: value });
  }
};

let requests: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;

beforeEach(() => {
  restoreEnvironment(ENVIRONMENT);
  // No test may ever reach GitHub.
  requests = spyOn(globalThis, "fetch").mockImplementation(Object.assign(async () => new Response(null, { status: 500 }), { preconnect: () => undefined }));
});

afterEach(() => {
  mock.restore();
  setSystemTime();
  restoreEnvironment(original);
});

const cookie = () => `admin_session=${createAdminSession()}`;
const post = (path: string, body: BodyInit, session?: string) =>
  new Request(`${SITE}${path}`, { method: "POST", headers: session ? { Cookie: session } : {}, body });

describe("every admin route", () => {
  const routes = [
    ["publish", (session?: string) => publish(post("/api/admin/publish", "{", session))],
    ["files", (session?: string) => uploadFile(post("/api/admin/files?path=public/resume.pdf", "%PDF-", session))],
    ["repository", (session?: string) => readRepository(post("/api/admin/repository", "{}", session))],
    ["version", (session?: string) => readVersion(new Request(`${SITE}/api/admin/version`, { headers: session ? { Cookie: session } : {} }))],
  ] as const;

  test.each(routes)("%s refuses visitors without a valid session", async (_, call) => {
    expect((await call()).status).toBe(401);
    expect((await call(`admin_session=${PASSWORD}`)).status).toBe(401);
    expect(requests).not.toHaveBeenCalled();
  });

  test("the pages send visitors to the sign-in", () => {
    const visit = (path: string, session = "") => proxy(new NextRequest(`${SITE}${path}`, { headers: { Cookie: session } }));
    expect(visit("/admin/story").headers.get("location")).toBe(`${SITE}/admin/login?from=%2Fadmin%2Fstory`);
    expect(visit("/admin/preview").status).toBe(307);
    expect(visit("/admin/login").headers.get("location")).toBeNull();
    expect(visit("/admin/story", cookie()).headers.get("location")).toBeNull();
  });
});

describe("sessions", () => {
  test("signing in sets a strict cookie without the password in it", async () => {
    const response = await signIn(post("/api/admin/auth", JSON.stringify({ password: PASSWORD })));
    const header = response.headers.get("set-cookie") ?? "";
    expect(response.status).toBe(200);
    expect(header).toMatch(/HttpOnly/i);
    expect(header).toMatch(/Secure/i);
    expect(header).toMatch(/SameSite=strict/i);
    expect(decodeURIComponent(header)).not.toContain(PASSWORD);
  });

  test("wrong passwords, broken requests and a missing password setting are refused", async () => {
    expect((await signIn(post("/api/admin/auth", JSON.stringify({ password: "wrong" })))).status).toBe(401);
    expect((await signIn(post("/api/admin/auth", "{"))).status).toBe(400);
    delete process.env.ADMIN_PASSWORD;
    expect((await signIn(post("/api/admin/auth", JSON.stringify({ password: "" })))).status).toBe(400);
    expect((await signIn(post("/api/admin/auth", JSON.stringify({ password: PASSWORD })))).status).toBe(500);
  });

  test("a session ends after a day, when it is changed, and when the password changes", () => {
    const session = createAdminSession();
    expect(isValidAdminSession(session)).toBe(true);
    expect(isValidAdminSession(`${session.slice(0, -1)}${session.endsWith("A") ? "B" : "A"}`)).toBe(false);
    setSystemTime(addMinutes(addHours(new Date(), 24), 1));
    expect(isValidAdminSession(session)).toBe(false);
    setSystemTime();
    process.env.ADMIN_PASSWORD = "another password";
    expect(isValidAdminSession(session)).toBe(false);
  });

  test("signing out clears the cookie", async () => {
    expect((await signOut()).headers.get("set-cookie")).toMatch(/admin_session=;.*Max-Age=0/i);
  });
});

describe("uploads", () => {
  const upload = (path: string, body: BodyInit) => uploadFile(post(`/api/admin/files?path=${encodeURIComponent(path)}`, body, cookie()));

  test.each([
    ["a page in the résumé's place", "public/resume.pdf", "<html>"],
    ["a script", "public/media/room/a.js", "ftyp"],
    ["a file outside the media folder", "public/media/room/../../../lib/auth.mp4", "....ftyp"],
    ["a renamed picture", "public/media/room/a.mp4", "\xff\xd8\xff"],
  ])("refuses %s", async (_, path, body) => {
    expect((await upload(path, Buffer.from(body, "latin1"))).status).toBe(400);
    expect(requests).not.toHaveBeenCalled();
  });

  test("refuses files that are too big, and says how big they are", async () => {
    const file = new Uint8Array(MAX_FILE_BYTES + 1024 * 1024);
    file.set(Buffer.from("....ftyp"));
    const response = await upload("public/media/room/a.mp4", file);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toContain("5.0 MB");
  });
});

test("broken content and foreign links never reach GitHub", async () => {
  expect((await publish(post("/api/admin/publish", "{", cookie()))).status).toBe(400);
  const wrong = { revision: "a".repeat(40), sections: { profile: { name: "" } }, files: [] };
  expect((await publish(post("/api/admin/publish", JSON.stringify(wrong), cookie()))).status).toBe(400);
  for (const url of ["https://github.com.evil.test/a/b", "http://github.com/a/b", "https://github.com/a/b/../../../user"]) {
    expect((await readRepository(post("/api/admin/repository", JSON.stringify({ url }), cookie()))).status).toBe(400);
  }
  expect(requests).not.toHaveBeenCalled();
});
