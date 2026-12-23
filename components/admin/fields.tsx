"use client";

import { type ReactNode, useId, useState } from "react";
import { useDraft } from "@/components/admin/DraftProvider";

interface FieldProps {
  label: string;
  /** Where the value lives in the content, for example "profile.email". Problems are found by this path. */
  path: string;
  hint?: string;
}

/** The problem of one field, once it was touched or publishing was tried. */
function useProblem(path: string): { problem: string | undefined; touch: () => void } {
  const { problems, showProblems } = useDraft();
  const [touched, setTouched] = useState(false);
  return { problem: touched || showProblems ? problems.get(path) : undefined, touch: () => setTouched(true) };
}

/** Everything a control needs to be named, described and marked as wrong. */
function useField({ path, hint }: Pick<FieldProps, "path" | "hint">) {
  const id = useId();
  const { problem, touch } = useProblem(path);
  const describedBy = [hint ? `${id}-hint` : "", problem ? `${id}-problem` : ""].filter(Boolean).join(" ") || undefined;
  return { id, problem, control: { id, onBlur: touch, "aria-invalid": problem ? true : undefined, "aria-describedby": describedBy } as const };
}

function Field({ id, label, hint, problem, children }: Pick<FieldProps, "label" | "hint"> & { id: string; problem?: string; children: ReactNode }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {hint ? (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      ) : null}
      {children}
      {problem ? (
        <p className="problem" id={`${id}-problem`}>
          {problem}
        </p>
      ) : null}
    </div>
  );
}

/** Shows the problem of something that is not a single input, such as a list or a picker. */
export function Problem({ path }: { path: string }) {
  const { problem } = useProblem(path);
  return problem ? <p className="problem">{problem}</p> : null;
}

interface TextFieldProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url" | "email" | "tel";
  placeholder?: string;
  /** Shows a box for longer text with this many lines. */
  lines?: number;
}

export function TextField({ label, path, hint, value, onChange, type = "text", placeholder, lines }: TextFieldProps) {
  const { id, problem, control } = useField({ path, hint });
  return (
    <Field id={id} label={label} hint={hint} problem={problem}>
      {lines ? (
        <textarea {...control} rows={lines} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      ) : (
        <input {...control} type={type} value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
      )}
    </Field>
  );
}

interface LinesFieldProps extends FieldProps {
  value: readonly string[];
  onChange: (value: string[]) => void;
  lines: number;
}

/** A list of short texts, one per line. */
export function LinesField({ label, path, hint = "One per line.", value, onChange, lines }: LinesFieldProps) {
  const { id, problem, control } = useField({ path, hint });
  // Keeps empty lines while typing. The content only gets the lines with words.
  const [text, setText] = useState(value.join("\n"));
  return (
    <Field id={id} label={label} hint={hint} problem={problem}>
      <textarea
        {...control}
        rows={Math.max(lines, value.length + 1)}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          onChange(event.target.value.split("\n").filter((line) => line.trim()));
        }}
      />
    </Field>
  );
}

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

interface MonthFieldProps extends FieldProps {
  /** "2026-07", or only "2026" when the month does not matter. */
  value: string;
  onChange: (value: string) => void;
}

/** A year with an optional month. */
function MonthField({ label, path, value, onChange }: MonthFieldProps) {
  const { id, problem, control } = useField({ path });
  const [year, month = ""] = value.split("-");
  const join = (nextYear: string, nextMonth: string) => onChange(nextMonth ? `${nextYear}-${nextMonth}` : nextYear);
  return (
    <Field id={id} label={label} problem={problem}>
      <div className="month">
        <select aria-label={`${label}, month`} value={month} onChange={(event) => join(year, event.target.value)}>
          <option value="">No month</option>
          {MONTHS.map((name, index) => (
            <option key={name} value={String(index + 1).padStart(2, "0")}>
              {name}
            </option>
          ))}
        </select>
        <input {...control} inputMode="numeric" maxLength={4} placeholder="Year" value={year} onChange={(event) => join(event.target.value.replace(/\D/g, ""), month)} />
      </div>
    </Field>
  );
}

interface PeriodFieldProps {
  path: string;
  start: string;
  end: string | null;
  onChange: (period: { start: string; end: string | null }) => void;
}

/** When something began and ended, or that it is still going on. */
export function PeriodField({ path, start, end, onChange }: PeriodFieldProps) {
  return (
    <div className="period">
      <MonthField label="From" path={`${path}.start`} value={start} onChange={(value) => onChange({ start: value, end })} />
      {end === null ? null : <MonthField label="Until" path={`${path}.end`} value={end} onChange={(value) => onChange({ start, end: value })} />}
      <Toggle label="Still going on" checked={end === null} onChange={(ongoing) => onChange({ start, end: ongoing ? null : start })} />
    </div>
  );
}

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <label className="toggle">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      {label}
    </label>
  );
}

interface ColourFieldProps extends FieldProps {
  value: string;
  onChange: (value: string) => void;
}

export function ColourField({ label, path, hint, value, onChange }: ColourFieldProps) {
  const { id, problem, control } = useField({ path, hint });
  return (
    <Field id={id} label={label} hint={hint} problem={problem}>
      <div className="colour">
        <input type="color" aria-label={`${label}, picker`} value={value} onChange={(event) => onChange(event.target.value)} />
        <input {...control} value={value} maxLength={7} onChange={(event) => onChange(event.target.value)} />
      </div>
    </Field>
  );
}

interface ItemListProps<Item> {
  path: string;
  items: readonly Item[];
  onChange: (items: Item[]) => void;
  /** Named after the entry, for example "Savagesse". */
  title: (item: Item) => string;
  create: () => Item;
  addLabel: string;
  /** Lists the site sorts by itself do not need arrows. */
  sortable?: boolean;
  max?: number;
  children: (item: Item, change: (patch: Partial<Item>) => void, path: string) => ReactNode;
}

/** Entries that open one at a time, and can be added, moved and removed. */
export function ItemList<Item extends object>({ path, items, onChange, title, create, addLabel, sortable = false, max = Infinity, children }: ItemListProps<Item>) {
  const { problems, showProblems } = useDraft();
  // Fields remember what was typed, so every entry keeps its own key when others move or go.
  const [keys, setKeys] = useState(() => items.map((_, index) => index));
  const [openKey, setOpenKey] = useState<number | null>(null);
  const nextKey = Math.max(-1, ...keys) + 1;

  const reorder = (order: readonly number[]) => {
    setKeys(order.map((index) => keys[index]));
    onChange(order.map((index) => items[index]));
  };
  const swap = (index: number, other: number) => {
    const order = items.map((_, position) => position);
    [order[index], order[other]] = [order[other], order[index]];
    reorder(order);
  };
  const add = () => {
    setKeys([...keys, nextKey]);
    setOpenKey(nextKey);
    onChange([...items, create()]);
  };

  return (
    <div className="items">
      {items.map((item, index) => {
        const itemPath = `${path}.${index}`;
        const key = keys[index];
        const isOpen = key === openKey;
        const name = title(item) || "New entry";
        const isWrong = showProblems && [...problems.keys()].some((problem) => problem.startsWith(`${itemPath}.`));
        return (
          <section key={key} className="item" data-open={isOpen} data-wrong={isWrong}>
            <h3>
              <button type="button" aria-expanded={isOpen} onClick={() => setOpenKey(isOpen ? null : key)}>
                {name}
              </button>
            </h3>
            <div className="item-actions">
              {sortable && index > 0 ? (
                <button type="button" className="quiet-button" aria-label={`Move ${name} up`} onClick={() => swap(index, index - 1)}>
                  Up
                </button>
              ) : null}
              {sortable && index < items.length - 1 ? (
                <button type="button" className="quiet-button" aria-label={`Move ${name} down`} onClick={() => swap(index, index + 1)}>
                  Down
                </button>
              ) : null}
              <button type="button" className="quiet-button" aria-label={`Remove ${name}`} onClick={() => reorder(items.flatMap((_, position) => (position === index ? [] : [position])))}>
                Remove
              </button>
            </div>
            {isOpen ? (
              <div className="item-fields">{children(item, (patch) => onChange(items.map((other, position) => (position === index ? { ...item, ...patch } : other))), itemPath)}</div>
            ) : null}
          </section>
        );
      })}
      {items.length < max ? (
        <button type="button" className="button" onClick={add}>
          {addLabel}
        </button>
      ) : null}
    </div>
  );
}
