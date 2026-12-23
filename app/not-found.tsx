import type { Metadata } from "next";
import Link from "next/link";
import { Notice } from "@/components/layout/Notice";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFoundPage() {
  return (
    <Notice title="There’s a part missing." text="This page doesn’t exist, or it moved. Everything else still works.">
      <Link href="/" className="button">
        Back to the start
      </Link>
    </Notice>
  );
}
