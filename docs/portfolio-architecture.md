# How the portfolio works

## The page

`app/page.tsx` reads validated content through `lib/data.ts` and renders `components/Portfolio.tsx` on the server. From top to bottom:

1. `components/world/World.tsx`: the scrolling story and the room with the projects.
2. `components/sections/`: experience, other projects, skills, school and community, contact.

`lib/portfolio.ts` puts the projects of the room in order from left to right, sorts the rest by date, and writes dates and lists as words.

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
| `desk.ts`, `pulling.ts` | Walking along the desk on portrait screens, and the finger that pulls it. |
| `showcase.ts` | Places, picks and opens the project objects. |
| `labels.ts`, `overlay.ts` | Where the HTML goes on top of the picture. |
| `quality.ts` | Lowers the sharpness when a device cannot keep up. |

### Scrolling

With a mouse, the scroll position is the moment of the story: one screen of scrolling is one unit in `lib/world/timeline.ts`.

Phones, tablets and other narrow screens move from stop to stop instead. A stop is a moment when a scene is finished and its words can be read (`STOPS` in `timeline.ts`). All stops are equally far apart, and on touch screens every swipe ends at one of them, with scroll snapping from `app/portfolio.css`. Below the story the page scrolls freely.

- The desk is the last stop. Portrait screens see it in three parts, side by side, and start in the middle, where the camera comes out of the computer. Swiping left and right walks along it (`desk.ts`), and so do the two arrows under it and pulling with a mouse. Up and down always belong to the page: from every part, up goes on to the facts and down goes back to the story.
- The page's scroll position knows nothing about the parts. `pulling.ts` reads the finger, and the stage's `touch-action` tells the browser to keep only up and down for itself.
- `lib/world/scrolling.ts` translates between moments and scroll positions. Nothing else should calculate them.
- The number of steps stands in the styles and in the timeline. A test keeps them the same.
- After a swipe the picture follows at its own pace (`PACE`), so a scene is seen even when the page jumps.
- The stage is as tall as the screen without the address bar, and words keep `--under-bar` away from the bottom.

### Add a new object

Projects are added in the admin. Objects are drawn in code:

1. Add its id and its parts to `ROOM_OBJECTS` in `catalogue.ts`. Every part gets a label.
2. Build it in `objects/<id>.ts` with `defineObject` and register it in `objects/index.ts`.
3. Give the room one more spot in `ROOM_SPOTS`, so there is a place for it.
4. Run `bun run pictures` to draw its small picture for the admin. It draws all of them again, so only commit the ones you changed.

An object can have an idle movement (`animate`). When nothing happens, the room only draws about ten times a second. `isBusy` says when a movement is quick enough to need every frame.

### The drawer

A spot with `inDrawer` lies in the desk's middle drawer. The drawer opens when the desk is reached (`drawerAt` in `timeline.ts`), and the object springs up instead of falling from above. Without a project at that spot, the drawer stays closed. The hand is made for it: its quilt fills the drawer, and is too wide for a shelf.

## Content

Content lives in `data/*.json`, one file per section. `lib/content.ts` describes all of it: the build, the admin and the publishing API use the same rules. A wrong file stops the build instead of reaching visitors.

A project has a `place`: `room`, `list` or `hidden`. Its `room` settings are kept when it leaves the room, so it can come back.

A clip starts silent and offers its sound with a button. With `startsWithSound` it plays the sound right away. Browsers only allow that after a click, which opening a project is. If one still refuses, the clip starts silent like the others. It also starts silent for visitors who turned the music off.

The button to `liveUrl` says "Download it" when the link leads to GitHub releases (`nameOfLiveLink`).

The music in the Delify clip is licensed under CC BY 4.0, which asks for visible credit. The credit is part of the clip's data and shows next to its sound button. Do not remove it.

## Music

The page has its own song. It only plays for visitors who ask for it, with "Play with music" on the first screen, the red button of the remote, or the switch in the corner. Browsers do not let a page make sound because somebody scrolled. Nothing of it is downloaded before that, and then about 2 MB, starting with what is needed first.

- `lib/music/score.ts` says what plays where. It has no sound in it, only rules: which loops belong to which moment of the story, how loud they are, and when one part gives way to the next.
- `lib/music/player.ts` plays it. All loops run on one clock, 120 beats a minute, and follow the same four chords. A change waits for the next beat, so every part fits the one before.
- `components/world/Music.tsx` has the buttons, and tells the player when a project is open or a clip has sound.

The parts follow the picture. A melody plays while things are taken apart, and gets a bass and a beat. A chip tune plays inside the computer. When the projects fall onto the desk, the band rises from under the chip tune and takes over on the next bar, on the same beat and chord, so nothing stops. Next to the facts it gets bigger, then quieter for reading. At the contact form it ends with one chord.

With a project open, the music sounds as if it came from the next room. It stops completely while a clip's sound is on, and in a hidden tab.

The files are in `public/media/music`. A loop's file holds a quarter of a second more on both sides (`MARGIN`), because MP3 blurs the edges. To change a loop, keep its length, its speed and its chords.

## Admin

`/admin` edits everything the site shows, except the 3D objects.

- **A draft, then one publish.** `DraftProvider` holds every change, keeps it in the browser (IndexedDB, including new videos), and publishes everything together as one commit.
- **The preview is the real site.** `/admin/preview` renders the same `Portfolio` component in a frame, with the draft sent to it by `preview-channel.ts`.
- **Screens** are listed in `lib/admin/screens.ts`, with the content each one edits. That list also decides which screen gets the "changed" dot and where a problem can be fixed.
- **Fields** come from `components/admin/fields.tsx`. A field knows its path in the content, and finds its problem by that path.

### Publishing

`lib/admin/store.ts` has two ways to read and publish:

- **On Vercel:** GitHub. A deployment edits the branch it was built from, so a preview never changes the live site. New files are uploaded first, then one commit has the changed sections, the new files, and the removal of videos nothing shows any more.
- **While developing:** the files on your computer.

If a section changed on GitHub after the draft began, nothing is overwritten: the server answers with the newer content, the draft moves on top of it, and the admin asks which version to keep.

### Writing with AI

With `OPENROUTER_API_KEY` set, text fields that have an `improve` purpose offer other wordings, and a project can be written from its README and a few notes. Nothing changes until a suggestion is chosen.

- `lib/admin/model.ts` talks to OpenRouter: one function that asks a question and only accepts an answer in the given shape. It lists the models in the order they are tried. To move to a newer one, change its name there.
- OpenRouter uses the Google key saved in its settings first, which is free until Google's limit, and then its own credit. Every suggestion says which model wrote it and which of the two was used.
- Google may use what it receives on the free plan to improve its products, and people may read it. Only send texts that are meant for the site.
- `lib/admin/writer.ts` has the jobs and the rules. The current project texts are sent along as examples of the voice, so the suggestions follow the site as it changes.
- Numbers that are not in the text, the notes or the README are marked, because models make them up.

### Security

Every API route checks the signed session by itself, and so does the workspace page. Uploads are limited to MP4, JPEG and the résumé PDF, in fixed folders, up to 4 MB, and their first bytes must match their type.

## Search engines and shared links

- `lib/site.ts` holds the main address. `dev-daly.tn` forwards to it, so the canonical link, the sitemap and shared links all name it.
- The title and description come from the profile. The description is "Text for search engines" in the admin.
- `lib/structured-data.ts` says who the page is about, in the schema.org vocabulary. It is built from the content, so it changes with every publish.
- `app/robots.ts` and `app/sitemap.ts` are served as `/robots.txt` and `/sitemap.xml`. The admin's pages carry "noindex".
- `public/brand/social-card.png` is the picture shown when the link is shared.

## Email

`/api/contact` sends the contact form with the provider from the environment variables. `lib/email-template.ts` writes the email. Its picture, `public/brand/email-mailbox.gif`, plays once, and is loaded from the address in `NEXT_PUBLIC_APP_URL`.

## Checks

```bash
bun run typecheck
bun run lint
bun run test
bun run build
bun run test:e2e
bun audit
```

The browser tests open the site and the admin at several sizes, open projects with the mouse and the keyboard, play a clip with sound, listen to the music, check the page without 3D and without JavaScript, and publish into a throwaway copy of the content (`ADMIN_CONTENT_DIR`). They never send email or reach GitHub.
