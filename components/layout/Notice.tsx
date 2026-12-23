import type { ReactNode } from "react";
import { BrandLogo } from "@/components/brand/BrandLogo";
import "@/app/portfolio.css";

interface NoticeProps {
  title: string;
  text: string;
  /** Buttons that lead somewhere useful. */
  children: ReactNode;
}

/** A whole page with one short message, for missing pages and errors. */
export function Notice({ title, text, children }: NoticeProps) {
  return (
    <main className="site notice">
      <BrandLogo label="Daly" />
      <h1>{title}</h1>
      <p>{text}</p>
      <div className="notice-actions">{children}</div>
    </main>
  );
}
