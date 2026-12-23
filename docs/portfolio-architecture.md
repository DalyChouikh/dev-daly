# How the portfolio works

## The page

`app/page.tsx` reads validated content through `lib/data.ts` and renders it on the server. From top to bottom:

1. `components/world/World.tsx`: the scrolling story and the room with the projects.
2. `components/sections/`: experience, other projects, skills, school and community, contact.

`lib/portfolio.ts` decides which projects stand in the room (they have a `room` entry), which ones go to "More things I built", and the order of the jobs.

## Two halves: words and picture

- **React owns the words**: titles, captions, name tags, buttons and the project panel. They are normal HTML, so search engines, screen readers and the keyboard can use them.
- **`lib/world` owns the picture**: plain TypeScript with three.js and no React. `createWorld()` receives the elements, follows the scroll position by itself, and only moves the HTML it was given.

They meet in one place, `World.tsx`: React calls `open(id)`, `jumpTo(moment)` and `dispose()`, and the world calls `onPick(id)` when someone clicks an object.

The 3D code is a separate download that starts after the page is readable. If the browser has no WebGL or no JavaScript, `RoomList` shows the same projects as a plain list.

## `lib/world`

| File | What it does |
| --- | --- |
| `timeline.ts` | When everything happens. One unit is one screen of scrolling. |
| `catalogue.ts` | The objects and the places in the room. No 3D code, so tests and validation can import it. |
| `kit.ts` | The comic look: solids, ink, creases, and parts that open. |
| `objects/` | One file per project object. |
| `story/` | The remote, the phone, the desktop, the monitor, the town and the two characters. |
| `room.ts` | Desk, wall, shelves, window. |
| `showcase.ts` | Places, picks and opens the project objects. |
| `labels.ts`, `overlay.ts` | Where the HTML goes on top of the picture. |
| `quality.ts` | Lowers the sharpness when a device cannot keep up. |

### Add a project to the room

1. Add the clip and its poster to `public/media/room/`. Use demo data only.
2. Give the project a `room` entry in `data/projects.json`: object, spot, colour, labels, summary, numbers, clips, made with.
3. Every label must belong to a part listed for that object in `ROOM_OBJECTS`. The tests check this, and that the files exist.

### Add a new object

1. Add its id and the parts that carry labels to `ROOM_OBJECTS` in `catalogue.ts`.
2. Build it in `objects/<id>.ts` with `defineObject` and register it in `objects/index.ts`.
3. Give it a free spot from `ROOM_SPOTS`, or add a spot.

## Content

Content lives in `data/*.json` and every file has a schema in `lib/types.ts`. A wrong file stops the build instead of reaching visitors. The words of the story are in `data/story.json`.

These older project and site fields are still accepted because the admin uses them, but the page ignores them: `category`, `engineeringIntro`, `featured`, `media`, `gallery`, `featuredProjectIds`, `sectionOrder` and `theme`. They go away with the admin rework.

The music in the Delify clip is licensed under CC BY 4.0, which asks for visible credit. The credit is part of the clip's data and shows next to its sound button. Do not remove it.

## Admin and email

Signed sessions, authorisation on every route, validation before publishing, and GitHub revisions that stop two edits from overwriting each other are unchanged. `/api/contact` sends the contact form.

## Checks

```bash
bun run typecheck
bun run lint
bun run test
bun run build
bun run test:e2e
bun audit
```

The browser tests open the page at four sizes, open projects with the mouse and the keyboard, follow the navigation, play a clip with sound, and check the page without 3D and without JavaScript. They never send email or publish content.
