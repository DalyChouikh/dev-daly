import type { SkillGroup } from "@/lib/content";
import { listInWords } from "@/lib/portfolio";

/** Tools by area, written out so they can be read and searched. */
export function Skills({ heading, groups }: { heading: string; groups: readonly SkillGroup[] }) {
  return (
    <section className="block" id="skills">
      <h2>{heading}</h2>
      <dl className="toolbox">
        {groups.map(({ category, items }) => (
          <div key={category} data-skills={category}>
            <dt>{category}</dt>
            <dd>{listInWords(items)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
