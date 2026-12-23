"use client";

import { type FormEvent, useState } from "react";
import { useSearchParams } from "next/navigation";

const ADMIN_PAGE = /^\/admin(?:\/[A-Za-z0-9_-]+)*\/?$/;

/** Asks for the password and returns to the admin page that was asked for. */
export function LoginForm() {
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [checking, setChecking] = useState(false);
  const requested = useSearchParams().get("from") ?? "";

  async function signIn(event: FormEvent) {
    event.preventDefault();
    if (checking) return;
    setChecking(true);
    setProblem("");
    try {
      const response = await fetch("/api/admin/auth", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password }) });
      if (response.ok) {
        // A full page load, so redirects from before the sign-in are forgotten.
        window.location.assign(ADMIN_PAGE.test(requested) ? requested : "/admin");
        return;
      }
      const { error }: { error?: string } = await response.json();
      setProblem(error ?? "Signing in failed. Try again.");
    } catch {
      setProblem("The site did not answer. Check your connection and try again.");
    }
    setChecking(false);
  }

  return (
    // With this method, the password cannot end up in the address, whatever happens to the script.
    <form method="post" onSubmit={signIn}>
      <div className="field">
        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={problem ? true : undefined}
          aria-describedby={problem ? "password-problem" : undefined}
        />
        {problem ? (
          <p className="problem" id="password-problem" role="alert">
            {problem}
          </p>
        ) : null}
      </div>
      <button type="submit" className="button button-yellow" disabled={checking}>
        {checking ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
