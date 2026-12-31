/** Plays the song in the browser and follows the visitor through the page. What plays where is decided in score.ts. */
import {
  BAR,
  BEAT,
  LOOP_IDS,
  LOOPS,
  type LoopId,
  loopsOf,
  loudnessOf,
  MARGIN,
  MUSIC_FOLDER,
  nextStep,
  type PartId,
  partAt,
  type Place,
  silenceIsOver,
  startsWithSilence,
} from "./score";

export interface Surroundings {
  /** An open project moves the music into the room next door. */
  projectOpen: boolean;
  /** The music makes room for a clip while its sound can be heard. */
  clipSounding: boolean;
}

export interface Player {
  /** Starts the music where the visitor is, or lets it continue. Call it from a click, browsers insist on that. */
  play: () => Promise<void>;
  pause: () => void;
  setSurroundings: (surroundings: Surroundings) => void;
  dispose: () => void;
}

/** The last chord comes this many seconds after the start of its file. Before it, a short fill leads there. */
const CHORD_AT = BEAT;
/** Sounds are planned this many seconds ahead, so none starts late. */
const AHEAD = 0.04;
/** Seconds after which a change of loudness is about two thirds done. */
const GLIDE = { cut: 0.012, layer: 0.06, room: 0.12, back: 0.3, settle: 2.5 };
/** Next to the facts the music starts at full size and then makes room for reading. */
const FACTS = { fullFor: 2 * BAR, whileReading: 0.55 };
const OUTDOORS = 20_000;
const NEXT_DOOR = { frequency: 700, loudness: 0.5 };
/** Milliseconds after which a faded player also stops working in the background. */
const REST_AFTER = 300;

interface Loop {
  gain: GainNode;
  buffer: AudioBuffer | null;
  source: AudioBufferSourceNode | null;
}

export function createPlayer(whereIsTheVisitor: () => Place): Player {
  const context = new AudioContext({ latencyHint: "playback" });
  const now = () => context.currentTime;
  const createGain = (loudness: number, output: AudioNode) => {
    const node = context.createGain();
    node.gain.value = loudness;
    node.connect(output);
    return node;
  };
  const master = createGain(0, context.destination);
  const room = createGain(1, master);
  const wall = context.createBiquadFilter();
  wall.type = "lowpass";
  wall.frequency.value = OUTDOORS;
  wall.connect(room);
  const song = createGain(1, wall);
  const lastChord = createGain(1, wall);
  const loops = Object.fromEntries(LOOP_IDS.map((id): [string, Loop] => [id, { gain: createGain(0, song), buffer: null, source: null }])) as Record<LoopId, Loop>;
  const files = new Map<string, Promise<AudioBuffer>>();

  /** When the first bar of all loops began. */
  let start = 0;
  let part: PartId | null = null;
  /** Since when the music is silent before the desk. */
  let silentSince: number | null = null;
  /** Somebody who turns the music on next to the contact form wants to hear some of it first. */
  let endingWaits = false;
  let ending: { source: AudioBufferSourceNode; chordAt: number } | null = null;
  let endingFile: AudioBuffer | null = null;
  let wanted = false;
  let frame = 0;
  let disposed = false;

  const load = (name: string): Promise<AudioBuffer> => {
    const known = files.get(name);
    if (known) return known;
    const file = fetch(`${MUSIC_FOLDER}/${name}.mp3`).then(async (response) => {
      if (!response.ok) throw new Error(`The music file ${name} answered with ${response.status}`);
      return context.decodeAudioData(await response.arrayBuffer());
    });
    files.set(name, file);
    // A file that failed is asked for again the next time.
    file.catch(() => files.delete(name));
    return file;
  };

  const glide = (param: AudioParam, value: number, at: number, seconds: number) => {
    param.cancelScheduledValues(now());
    param.setTargetAtTime(value, at, seconds);
  };

  const startLoop = (id: LoopId) => {
    const loop = loops[id];
    loop.source?.stop();
    loop.source = null;
    if (!loop.buffer) return;
    const length = LOOPS[id] * BAR;
    const at = Math.max(start, now() + AHEAD);
    const source = context.createBufferSource();
    source.buffer = loop.buffer;
    source.loop = true;
    source.loopStart = MARGIN;
    source.loopEnd = MARGIN + length;
    source.connect(loop.gain);
    source.start(at, MARGIN + ((at - start) % length));
    loop.source = source;
  };

  const loadLoop = async (id: LoopId) => {
    if (loops[id].buffer) return;
    const buffer = await load(id);
    if (disposed || loops[id].buffer) return;
    loops[id].buffer = buffer;
    startLoop(id);
  };

  /** Everything the visitor may still need, one file after the other. A missing one only leaves its layer out. */
  const loadTheRest = async () => {
    for (const id of LOOP_IDS) await loadLoop(id).catch(() => undefined);
    endingFile = await load("ending").catch(() => null);
  };

  const mixFor = (next: PartId, at: number, seconds: number) => {
    LOOP_IDS.forEach((id) => glide(loops[id].gain.gain, loudnessOf(id, next), at, seconds));
    glide(song.gain, 1, at, seconds);
    if (next === "facts") song.gain.setTargetAtTime(FACTS.whileReading, at + FACTS.fullFor, GLIDE.settle);
  };

  /** Starts all loops again at their first bar. Only while nothing can be heard. */
  const beginAt = (next: PartId, seconds: number) => {
    silentSince = null;
    start = now() + AHEAD;
    LOOP_IDS.forEach(startLoop);
    mixFor(next, start, seconds);
  };

  const fallSilent = () => {
    silentSince = now();
    LOOP_IDS.forEach((id) => glide(loops[id].gain.gain, 0, now(), GLIDE.cut));
  };

  /** A short fill, the last chord on the next bar, and nothing after it. */
  const finish = () => {
    silentSince = null;
    const chordAt = nextStep(start, now() + CHORD_AT + AHEAD, BAR);
    LOOP_IDS.forEach((id) => glide(loops[id].gain.gain, 0, chordAt, GLIDE.cut));
    if (!endingFile) return;
    const source = context.createBufferSource();
    source.buffer = endingFile;
    source.connect(lastChord);
    lastChord.gain.cancelScheduledValues(now());
    lastChord.gain.setValueAtTime(1, now());
    source.start(chordAt - CHORD_AT);
    ending = { source, chordAt };
  };

  const comeBack = (next: PartId) => {
    const chordHasPlayed = !ending || now() >= ending.chordAt;
    glide(lastChord.gain, 0, now(), GLIDE.room);
    ending?.source.stop(now() + 1);
    ending = null;
    if (chordHasPlayed) beginAt(next, GLIDE.back);
    else mixFor(next, now(), GLIDE.layer);
  };

  const change = (next: PartId) => {
    const previous = part;
    part = next;
    if (previous === null) beginAt(next, GLIDE.back);
    else if (next === "ending") finish();
    else if (previous === "ending") comeBack(next);
    else if (startsWithSilence(previous, next)) fallSilent();
    // On the way past the desk, the silence still ends the same way.
    else if (silentSince === null || next !== "facts") {
      silentSince = null;
      mixFor(next, nextStep(start, now() + AHEAD, BEAT), GLIDE.layer);
    }
  };

  const placeNow = (): { place: Place; next: PartId } => {
    const place = whereIsTheVisitor();
    const next = partAt(place, part);
    if (part === null) endingWaits = next === "ending";
    else if (next !== "ending") endingWaits = false;
    return { place, next: endingWaits ? "facts" : next };
  };

  const follow = () => {
    frame = requestAnimationFrame(follow);
    const { place, next } = placeNow();
    if (next !== part) change(next);
    if (part && silentSince !== null && silenceIsOver(place, now() - silentSince)) beginAt(part, GLIDE.cut / 4);
  };

  const isAudible = () => wanted && part !== null && !document.hidden;

  const update = () => {
    cancelAnimationFrame(frame);
    if (isAudible()) {
      context.resume().catch(() => undefined);
      glide(master.gain, 1, now(), GLIDE.layer);
      follow();
      return;
    }
    glide(master.gain, 0, now(), GLIDE.layer);
    setTimeout(() => {
      if (!disposed && !isAudible() && part !== null) context.suspend().catch(() => undefined);
    }, REST_AFTER);
  };

  document.addEventListener("visibilitychange", update);

  return {
    async play() {
      wanted = true;
      // The song was over. Whoever starts it again hears it again.
      if (part === "ending") {
        ending?.source.stop();
        ending = null;
        part = null;
      }
      const resumed = context.resume();
      if (part === null) {
        await Promise.all([resumed, ...loopsOf(placeNow().next).map(loadLoop)]);
        if (disposed || !wanted) return;
        change(placeNow().next);
        void loadTheRest();
      }
      update();
    },
    pause() {
      wanted = false;
      update();
    },
    setSurroundings({ projectOpen, clipSounding }) {
      glide(wall.frequency, projectOpen ? NEXT_DOOR.frequency : OUTDOORS, now(), GLIDE.room);
      glide(room.gain, clipSounding ? 0 : projectOpen ? NEXT_DOOR.loudness : 1, now(), GLIDE.room);
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", update);
      context.close().catch(() => undefined);
    },
  };
}
