import type { Metadata } from "next";
import { PreviewFrame } from "@/components/admin/PreviewFrame";

export const metadata: Metadata = { title: "Preview", robots: { index: false } };

/** The frame next to the editor. It stays empty until the admin sends it content. */
export default function PreviewPage() {
  return <PreviewFrame />;
}
