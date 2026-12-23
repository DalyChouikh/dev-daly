import type { Metadata } from "next";
import { Portfolio } from "@/components/Portfolio";
import { getContent } from "@/lib/data";

export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Everything except the 3D is rendered on the server. */
export default function HomePage() {
  return <Portfolio content={getContent()} />;
}
