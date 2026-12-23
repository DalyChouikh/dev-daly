import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/admin/LoginForm";
import { BrandLogo } from "@/components/brand/BrandLogo";
import "../admin.css";

export const metadata: Metadata = { title: "Sign in", robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="login">
      <BrandLogo label="Daly" />
      <h1>Admin</h1>
      <Suspense>
        <LoginForm />
      </Suspense>
    </main>
  );
}
