"use client";

import { useState } from "react";

interface FilePickerProps {
  label: string;
  /** File types the browser offers, for example "application/pdf". */
  accept: string;
  /** Rejects with a message people can read when the file cannot be used. */
  onPick: (file: File) => Promise<void>;
}

/** A button that asks for one file and says what is wrong with it, if anything. */
export function FilePicker({ label, accept, onPick }: FilePickerProps) {
  const [reading, setReading] = useState(false);
  const [problem, setProblem] = useState("");

  async function pick(file: File) {
    setReading(true);
    setProblem("");
    try {
      await onPick(file);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : "This file could not be read");
    } finally {
      setReading(false);
    }
  }

  return (
    <div className="file-picker">
      <label className="button" data-busy={reading}>
        {reading ? "Reading the file…" : label}
        <input
          type="file"
          accept={accept}
          disabled={reading}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void pick(file);
          }}
        />
      </label>
      {problem ? (
        <p className="problem" role="alert">
          {problem}
        </p>
      ) : null}
    </div>
  );
}
