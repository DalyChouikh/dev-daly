"use client";

import { useState } from "react";
import { useWriter } from "@/components/admin/useWriter";
import type { Suggestion, TextSuggestions, WritingGoal } from "@/lib/admin/writer";

/** Warns about numbers that came from the model and not from Daly or his code. */
function NumberWarning({ numbers }: { numbers: readonly string[] }) {
  if (numbers.length === 0) return null;
  return <p className="problem">Not in your text or your code: {numbers.join(", ")}. Check it before you use it.</p>;
}

interface SuggestionListProps {
  suggestions: readonly Suggestion[];
  /** The text in the field now. A suggestion that is already used has no button. */
  current: string;
  onUse: (text: string) => void;
}

/** Texts to choose from. Choosing one puts it in the field. */
export function SuggestionList({ suggestions, current, onUse }: SuggestionListProps) {
  return (
    <ul className="suggestions">
      {suggestions.map(({ text, unknownNumbers }) => (
        <li key={text}>
          <p className="suggestion">{text}</p>
          <NumberWarning numbers={unknownNumbers} />
          {text === current ? (
            <span className="hint">In use</span>
          ) : (
            <button type="button" className="button" onClick={() => onUse(text)}>
              Use this
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

const GOALS: readonly { goal: WritingGoal; name: string }[] = [
  { goal: "correct", name: "Fix the English" },
  { goal: "clearer", name: "Make it clearer" },
  { goal: "shorter", name: "Make it shorter" },
];

interface ImproveTextProps {
  /** What the text is for, so the model knows who reads it and where. */
  purpose: string;
  text: string;
  onUse: (text: string) => void;
}

/** Other wordings for one text. The text before the first change can always be put back. */
export function ImproveText({ purpose, text, onUse }: ImproveTextProps) {
  const { ask, clear, result, writing, problem } = useWriter<TextSuggestions>();
  const [original] = useState(text);
  const [earlier, setEarlier] = useState<string[]>([]);
  const isUnchanged = result?.options.length === 1 && result.options[0].text === text;

  async function improve(goal: WritingGoal) {
    clear();
    const answer = await ask({ task: "text", goal, purpose, text, earlier: goal === "correct" ? [] : earlier });
    if (answer) setEarlier((seen) => [...seen, ...answer.options.map((option) => option.text)].slice(-6));
  }

  return (
    <div className="writer">
      <div className="row">
        {GOALS.map(({ goal, name }) => (
          <button key={goal} type="button" className="button" disabled={writing || !text.trim()} onClick={() => improve(goal)}>
            {name}
          </button>
        ))}
        {text === original ? null : (
          <button type="button" className="quiet-button" onClick={() => onUse(original)}>
            Put my text back
          </button>
        )}
      </div>
      <div role="status">
        {writing ? <p className="hint">Writing…</p> : null}
        {problem ? <p className="problem">{problem}</p> : null}
        {isUnchanged ? <p className="hint">Nothing to fix.</p> : null}
      </div>
      {result && !isUnchanged ? <SuggestionList suggestions={result.options} current={text} onUse={onUse} /> : null}
      {result ? <p className="hint">{result.note}</p> : null}
    </div>
  );
}
