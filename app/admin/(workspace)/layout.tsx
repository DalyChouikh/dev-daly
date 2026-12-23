import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { DraftProvider } from "@/components/admin/DraftProvider";
import { Workspace } from "@/components/admin/Workspace";
import { Notice } from "@/components/layout/Notice";
import { canWrite } from "@/lib/admin/openrouter";
import { type ContentStore, getContentStore, type Published } from "@/lib/admin/store";
import { ADMIN_COOKIE_NAME, isValidAdminSession } from "@/lib/auth";
import "../admin.css";

export const metadata: Metadata = { title: { template: "%s | Admin", default: "Admin" }, robots: { index: false } };

/** Reads the newest published content, not the content this deployment was built with. */
async function openStore(): Promise<{ branch: ContentStore["branch"]; published: Published } | { problem: string }> {
  try {
    const store = getContentStore();
    return { branch: store.branch, published: await store.read() };
  } catch (error) {
    return { problem: error instanceof Error ? error.message : "The content could not be read." };
  }
}

export default async function WorkspaceLayout({ children }: { children: ReactNode }) {
  const session = (await cookies()).get(ADMIN_COOKIE_NAME)?.value;
  if (!isValidAdminSession(session)) redirect("/admin/login");

  const opened = await openStore();
  if ("problem" in opened) {
    return (
      <Notice title="The content didn’t load." text={opened.problem}>
        <a href="/admin" className="button">
          Try again
        </a>
      </Notice>
    );
  }
  return (
    <DraftProvider canWrite={canWrite()} branch={opened.branch} published={opened.published}>
      <Workspace>{children}</Workspace>
    </DraftProvider>
  );
}
