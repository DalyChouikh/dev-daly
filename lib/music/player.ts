/** Plays the song in the browser and follows the visitor through the page. What plays where is decided in score.ts. */
import {
  BAR,
  bandArrives,
  bandStartFor,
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

/** Sounds that play once, and how many seconds after the start of their file the moment comes that they lead to. */
const SINGLES = { swell: BAR, ending: BEAT };
type SingleId = keyof typeof SINGLES;
/**
 * The band's way to the desk. It begins muffled under the music before it, and opens up on a bar.
 * `shortest` is the least time in seconds that this takes. The longest is one bar more.
 */
const ARRIVAL = { shortest: BEAT, from: 260, to: 3_200, band: 0.6, others: 0.6 };
/** Sounds are planned this many seconds ahead, so none starts late. */
const AHEAD = 0.04;
/** Seconds after which a change of loudness is about two thirds done. */
const GLIDE = { cut: 0.012, layer: 0.06, room: 0.12, handover: 0.22, back: 0.3, settle: 2.5 };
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
  /** When its first bar began, or would have. */
  start: number;
}

/** A sound that plays once and leads to `moment`. */
interface Single {
  source: AudioBufferSourceNode;
  gain: GainNode;
  moment: number;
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
  /** The band comes through this door when it arrives. */
  const door = context.createBiquadFilter();
  door.type = "lowpass";
  door.frequency.value = OUTDOORS;
  door.connect(song);
  const loops = Object.fromEntries(
    LOOP_IDS.map((id): [string, Loop] => [id, { gain: createGain(0, id === "band" ? door : song), buffer: null, source: null, start: 0 }]),
  ) as Record<LoopId, Loop>;
  const singles = new Map<SingleId, AudioBuffer>();
  const files = new Map<string, Promise<AudioBuffer>>();

  /** When the first bar of the song began. All bars and beats are counted from here. */
  let start = 0;
  let part: PartId | null = null;
  let swell: Single | null = null;
  /** Until then the band is on its way to the desk. */
  let arrivedAt = 0;
  /** Somebody who turns the music on next to the contact form wants to hear some of it first. */
  let endingWaits = false;
  let ending: Single | null = null;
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
    const at = now() + AHEAD;
    const position = (((at - loop.start) % length) + length) % length;
    const source = context.createBufferSource();
    source.buffer = loop.buffer;
    source.loop = true;
    source.loopStart = MARGIN;
    source.loopEnd = MARGIN + length;
    source.connect(loop.gain);
    source.start(at, MARGIN + position);
    loop.source = source;
  };

  const loadLoop = async (id: LoopId) => {
    if (loops[id].buffer) return;
    const buffer = await load(id);
    if (disposed || loops[id].buffer) return;
    loops[id].buffer = buffer;
    startLoop(id);
  };

  const loadSingle = async (id: SingleId) => {
    singles.set(id, await load(id));
  };

  /** Everything the visitor may still need, one file after the other. A part without its files is skipped. */
  const loadTheRest = async () => {
    for (const id of LOOP_IDS) await loadLoop(id).catch(() => undefined);
    await loadSingle("swell").catch(() => undefined);
    await loadSingle("ending").catch(() => undefined);
  };

  /** Plays a single so that its moment comes at `moment`. With less time left, it starts further in. */
  const playSingle = (id: SingleId, moment: number): Single | null => {
    const buffer = singles.get(id);
    if (!buffer) return null;
    const at = Math.max(now(), moment - SINGLES[id]);
    const gain = createGain(0, wall);
    gain.gain.setTargetAtTime(1, at, GLIDE.cut);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.connect(gain);
    source.start(at, SINGLES[id] - (moment - at));
    source.onended = () => gain.disconnect();
    return { source, gain, moment };
  };

  const fadeSingle = (single: Single | null) => {
    if (!single) return;
    glide(single.gain.gain, 0, now(), GLIDE.room);
    single.source.stop(now() + 1);
  };

  const mixFor = (next: PartId, at: number, seconds: number) => {
    LOOP_IDS.forEach((id) => glide(loops[id].gain.gain, loudnessOf(id, next), at, seconds));
    glide(song.gain, 1, at, seconds);
    glide(door.frequency, OUTDOORS, at, seconds);
    if (next === "facts") song.gain.setTargetAtTime(FACTS.whileReading, at + FACTS.fullFor, GLIDE.settle);
  };

  /** Starts all loops again at their first bar. Only while nothing can be heard. */
  const beginAt = (next: PartId, seconds: number) => {
    start = now() + AHEAD;
    LOOP_IDS.forEach((id) => {
      loops[id].start = start;
      startLoop(id);
    });
    mixFor(next, start, seconds);
  };

  /** The band rises from under the music that plays now, and takes over on the next bar. Nothing ever stops. */
  const letTheBandArrive = (previous: PartId) => {
    const at = nextStep(start, now() + ARRIVAL.shortest, BAR);
    const way = at - now();
    for (const id of ["band", "bigger"] as const) {
      loops[id].start = bandStartFor(start, at);
      startLoop(id);
    }
    LOOP_IDS.forEach((id) => {
      const { gain } = loops[id].gain;
      glide(gain, id === "band" ? ARRIVAL.band : loudnessOf(id, previous) * ARRIVAL.others, now(), way / 2);
      gain.setTargetAtTime(loudnessOf(id, "desk"), at, id === "band" ? GLIDE.layer : GLIDE.handover);
    });
    glide(song.gain, 1, now(), GLIDE.layer);
    door.frequency.cancelScheduledValues(now());
    door.frequency.setValueAtTime(ARRIVAL.from, now());
    door.frequency.exponentialRampToValueAtTime(ARRIVAL.to, at);
    door.frequency.exponentialRampToValueAtTime(OUTDOORS, at + BEAT / 2);
    swell = playSingle("swell", at);
    arrivedAt = at + BEAT;
  };

  /** A short fill, the last chord on the next bar, and nothing after it. */
  const finish = () => {
    const chordAt = nextStep(start, now() + SINGLES.ending + AHEAD, BAR);
    LOOP_IDS.forEach((id) => glide(loops[id].gain.gain, 0, chordAt, GLIDE.cut));
    ending = playSingle("ending", chordAt);
  };

  const comeBack = (next: PartId) => {
    const chordHasPlayed = !ending || now() >= ending.moment;
    fadeSingle(ending);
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
    else if (bandArrives(previous, next)) letTheBandArrive(previous);
    else {
      if (now() < arrivedAt) fadeSingle(swell);
      arrivedAt = 0;
      mixFor(next, nextStep(start, now() + AHEAD, BEAT), GLIDE.layer);
    }
  };

  const partHere = (): PartId => {
    const next = partAt(whereIsTheVisitor(), part);
    if (part === null) endingWaits = next === "ending";
    else if (next !== "ending") endingWaits = false;
    return endingWaits ? "facts" : next;
  };

  const follow = () => {
    frame = requestAnimationFrame(follow);
    const next = partHere();
    if (next === part) return;
    // The last part goes on until the next one is loaded, and the band arrives before it can get bigger.
    const canChange = loopsOf(next).every((id) => loops[id].buffer) && !(next === "facts" && now() < arrivedAt);
    if (canChange) change(next);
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
        await Promise.all([resumed, ...loopsOf(partHere()).map(loadLoop)]);
        if (disposed || !wanted) return;
        change(partHere());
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
