"use client";

import { useEffect, useRef, useState } from "react";
import type { WritingRequest } from "@/lib/admin/writer";

/** Asks for suggestions. Leaving the field stops the request, so nothing is paid for in vain. */
export function useWriter<Result extends object>() {
  const [result, setResult] = useState<Result | null>(null);
  const [writing, setWriting] = useState(false);
  const [problem, setProblem] = useState("");
  const running = useRef<AbortController | null>(null);

  useEffect(() => () => running.current?.abort(), []);

  async function ask(request: WritingRequest): Promise<Result | null> {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setWriting(true);
    setProblem("");
    try {
      const response = await fetch("/api/admin/write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(request),
        signal: controller.signal,
      });
      const answer: Result & { error?: string } = await response.json();
      if (!response.ok) throw new Error(answer.error ?? "No suggestion came back");
      setResult(answer);
      return answer;
    } catch (error) {
      if (!controller.signal.aborted) setProblem(error instanceof Error ? error.message : "No suggestion came back");
      return null;
    } finally {
      if (running.current === controller) setWriting(false);
    }
  }

  function clear() {
    running.current?.abort();
    setResult(null);
    setProblem("");
    setWriting(false);
  }

  return { ask, clear, result, writing, problem };
}
