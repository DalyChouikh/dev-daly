import { listInWords } from "@/lib/portfolio";
import type { SkillCategory } from "@/lib/types";

/** Tools by area, written out so they can be read and searched. */
export function Skills({ categories }: { categories: readonly SkillCategory[] }) {
  return (
    <section className="block" id="skills">
      <h2>What’s in my toolbox</h2>
      <dl className="toolbox">
        {categories.map(({ category, items }) => (
          <div key={category} data-skills={category}>
            <dt>{category}</dt>
            <dd>{listInWords(items)}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
