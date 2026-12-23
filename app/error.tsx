"use client";

import Link from "next/link";
import { Notice } from "@/components/layout/Notice";

interface ErrorPageProps {
  /** Loads the broken part of the page again. */
  retry: () => void;
}

/** Shown when a page breaks while it renders. Next.js logs the error itself. */
export default function ErrorPage({ retry }: ErrorPageProps) {
  return (
    <Notice title="Something came loose." text="This page stopped working. Trying again usually fixes it.">
      <button type="button" className="button" onClick={retry}>
        Try again
      </button>
      <Link href="/" className="button">
        Back to the start
      </Link>
    </Notice>
  );
}
