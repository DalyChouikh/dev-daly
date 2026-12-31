# Design

The public site looks like a comic: flat colours, thick ink outlines and round hand-drawn letters. Everything on screen is something you can open, because opening things is where Daly's story starts ("felfas").

The admin uses the same ink, yellow and lettering on a calm background (`app/admin/admin.css`), so the live preview stays the loudest thing on the screen.

## Colours

| Name | Value | Used for |
| --- | --- | --- |
| Ink | `#17122b` | Text, outlines, borders |
| Paper | `#ffffff` | Plain sections, buttons, boxes with words |
| Yellow | `#ffc83d` | The opening, main buttons, school section |
| Teal | `#7fd8ca` | More projects |
| Blue | `#1f5fe0` | Contact, focus outline |
| Red | `#e0402b` | Numbers |
| Quiet | `#5c5478` | Dates and side notes |

They are variables on `.site` in `app/portfolio.css`. The colours of the story live in `BACKDROPS` (`lib/world/timeline.ts`), and each project brings its own background in `data/projects.json`.

## Letters

- **Grandstander** for titles, buttons and name tags, weight 800.
- **Hanken Grotesk** for everything you read.

Both are bundled in `app/fonts`, so nothing loads from another company's server.

## Rules

- An outline is ink and 3 to 4 px thick. There are no soft shadows, gradients or glass effects.
- One idea per screen of the story: one title, at most two short sentences.
- Movement follows scrolling or a click. Nothing slides in just because it became visible.
- Visitors who ask for less movement see the same scenes without animation, and clips wait for a click.
- Sound waits for a click. The music follows the picture, and gives way to clips and to reading.
- Words are plain: say what a thing does, not how impressive it is.
- Everything shown in recordings is demo data.

## 3D

- Shapes are simple solids with two tones of shading, an ink outline and ink creases (`lib/world/kit.ts`).
- Every project object opens into real parts, and every part that matters carries a label.
- New objects should be recognisable closed, at the size of a thumb on a phone.
