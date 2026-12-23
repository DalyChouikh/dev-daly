"use client";

import { useDraft } from "@/components/admin/DraftProvider";
import { TextField } from "@/components/admin/fields";
import type { Story } from "@/lib/content";
import { STORY_SCENE_IDS, type StorySceneId } from "@/lib/world/timeline";

/** What is on the screen while each text shows. */
const SCENES: Record<StorySceneId, string> = {
  intro: "The big word and the remote",
  remotes: "The remote opens",
  phones: "The phone opens",
  desktops: "The desktop computer opens",
  games: "The game on the old screen",
  meeting: "Two players meet",
  question: "You ask him how",
  lesson: "The Java lesson",
  decision: "Leaving the game",
  room: "The room with your projects",
};

/** The words of the scrolling story, scene by scene. */
export function StoryScreen() {
  const { content, update, setFocus } = useDraft();
  const { story } = content;
  const change = (id: StorySceneId, patch: Partial<Story["scenes"][StorySceneId]>) =>
    update("story", { ...story, scenes: { ...story.scenes, [id]: { ...story.scenes[id], ...patch } } });

  return (
    <>
      <h1>Story</h1>
      <p className="lead">The preview follows the scene you are editing.</p>
      <TextField label="The big word" path="story.word" hint="Up to 10 letters." value={story.word} onChange={(word) => update("story", { ...story, word })} />
      {STORY_SCENE_IDS.map((id) => {
        const { title, text } = story.scenes[id];
        return (
          <fieldset key={id} className="card" onFocus={() => setFocus({ kind: "scene", id })}>
            <legend>{SCENES[id]}</legend>
            {id === "intro" ? null : (
              <TextField label="Title" path={`story.scenes.${id}.title`} value={title} lines={title.length > 45 ? 2 : undefined} improve={`Big words on the screen while this shows: ${SCENES[id]}. Part of the story of how he got into computers.`} onChange={(value) => change(id, { title: value })} />
            )}
            <TextField
              label={id === "intro" ? "Introduction" : "Smaller text below, if any"}
              path={id === "intro" ? "story.scenes.intro.title" : `story.scenes.${id}.text`}
              value={text}
              lines={id === "intro" ? 4 : 2}
              improve={`Smaller words on the screen while this shows: ${SCENES[id]}. Part of the story of how he got into computers.`}
              onChange={(value) => change(id, { text: value })}
            />
          </fieldset>
        );
      })}
    </>
  );
}
