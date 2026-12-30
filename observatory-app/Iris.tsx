import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  ideas,
  lift,
  luck,
  middle,
  openFor,
  passes,
  rank,
  seat,
  seated,
  spots,
  stands,
  swept,
  through,
  world,
} from "./science";
import { mount, type State } from "./scene";

const words = "None One Two Three Four Five Six Seven Eight Nine Ten".split(
  " ",
);
const say = (n: number) => words[n] ?? String(n);
const enough = 40;

const all = world(),
  real = all.map((c) => c.real),
  two = all.map((c) => c.second),
  bright = two.map(lift),
  limit = passes(two, 0.05, true),
  shining = passes(two, 0.05, false);

const research = {
  href: "/audited-discovery/#research",
  target: "_top",
  // Reached from the home page, the address is already the paper's, and a link
  // that adds only a hash would not load it.
  onClick() {
    if (top === self)
      history.replaceState(history.state, "", "/observatory/iris/");
  },
};

export default function Iris({ leave }: { leave: () => void }) {
  // 0 arrive, 1 one sphere, 2 all of them, 3 open, 4 daylight,
  // 5 a second lamp, 6 open, 7 daylight,
  // 8 the same lamp with the audit, 9 open to its limit, 10 daylight,
  // 11 all three trays
  const [step, go] = useState(0),
    [seen, see] = useState<number[]>([]),
    [auto, setAuto] = useState(false),
    [second, light] = useState(false),
    [open, setOpen] = useState(0),
    [held, hold] = useState(false),
    [still, settle] = useState(false),
    [trays, fill] = useState<number[][]>([]),
    [flat, setFlat] = useState(false);
  const round = step < 5 ? 0 : step < 8 ? 1 : 2,
    gathered = ![0, 1, 2, 5, 8].includes(step),
    one = useMemo(() => swept(all, seen).map(lift), [seen]),
    orders = useMemo(() => {
      const first = seat(rank(one), one, spots),
        then = seat(rank(bright), bright, seated(first));
      return [first, then, seat(rank(two), two, seated(then))];
    }, [one]),
    order = gathered ? orders[round] : null;
  const grip = step === 3 || step === 6 || step === 9,
    top = round === 2 ? limit : ideas,
    kept = Math.min(top, through(open)),
    day = [0, 4, 7, 10, 11].includes(step),
    lamp = day ? 0 : step < 4 ? 1 : step > 5 || second ? 2 : 0;

  function sweep(x: number, y: number) {
    if (step === 1 && Math.hypot(x, y) < 0.3) see(middle);
    if (step !== 2) return;
    const near = stands.flatMap(([a, b], i) =>
      Math.hypot(a - x, b - y) < 0.17 && !seen.includes(i) ? [i] : [],
    );
    if (near.length) see((s) => [...new Set([...s, ...near])]);
  }
  function to(n: number) {
    setAuto(false);
    settle(false);
    if (grip) fill([...trays, order!.slice(0, kept)]);
    else if (n < 11) setOpen(0);
    go(n);
  }

  function again() {
    see([]);
    light(false);
    fill([]);
    to(1);
  }

  const state: State = {
    view: [1, 2, 3, 3, 4, 3, 3, 4, 3, 3, 5, 6][step],
    balls: step === 0 ? 0 : step === 1 ? 1 : ideas,
    round,
    out: [4, 7, 10].includes(step),
    row: step === 11,
    z: round ? bright : one,
    real,
    order,
    kept,
    open,
    max: openFor(top),
    stop: step === 9 || step === 10,
    lamp,
    sweep: step === 1 || step === 2,
    auto,
    grip,
    day,
  };
  const host = useRef<HTMLDivElement>(null),
    stage = useRef<HTMLDivElement>(null),
    tags = useRef<HTMLOListElement>(null),
    heading = useRef<HTMLHeadingElement>(null),
    api = useRef<ReturnType<typeof mount> | null>(null);
  // The scene is mounted once, so it reads the newest state and handlers.
  const latest = useRef({ state, sweep });
  latest.current = { state, sweep };
  const turn = (v: number) => setOpen((o) => Math.max(o, v));
  // Before the first paint, so the room hands its picture straight over.
  useLayoutEffect(() => {
    const fail = () => setFlat(true);
    try {
      api.current = mount(
        host.current!,
        stage.current!,
        tags.current!,
        latest.current.state,
        {
          sweep: (x, y) => latest.current.sweep(x, y),
          open: turn,
          hold,
          still: settle,
          fail,
        },
      );
    } catch {
      fail();
    }
    return () => {
      api.current?.dispose();
      api.current = null;
    };
  }, []);
  const { z, real: _, order: __, ...rest } = state;
  useEffect(() => api.current?.set(state), [z, order, JSON.stringify(rest)]);
  useEffect(() => {
    if (flat && auto) see(step === 1 ? middle : stands.map((_, i) => i));
  }, [flat, auto]);

  const calm = still || flat;
  const act = (label: string, onClick: () => void, ready = true) => (
    <button className="next" onClick={onClick} disabled={!ready}>
      {label}
    </button>
  );
  const quiet = (label: string, onClick: () => void) => (
    <button className="quiet" onClick={onClick}>
      {label}
    </button>
  );
  const read = (
    <a className="next" {...research}>
      Read the research <ArrowRight />
    </a>
  );
  const opener = (goal: number, ready: boolean) => (
    <>
      <input
        type="range"
        min="0"
        max={top}
        aria-label="Open the iris"
        aria-valuetext={kept + " kept"}
        value={kept}
        onChange={(e) => turn(openFor(+e.target.value))}
      />
      {round < 2 && kept
        ? quiet("Start again", () => setOpen(0))
        : kept < goal && quiet("Open it for me", () => turn(openFor(goal)))}
      {act("See which are real", () => to(step + 1), ready && !held && calm)}
    </>
  );
  const caught = trays.map((ids) => [luck(all, ids), ids.length]);
  const verdict = ([bad, n]: number[] = [0, 0]) =>
    (bad ? bad + " of " + n : "None") +
    (bad === 1 ? " was luck" : " were luck");
  const left = ([bad, n]: number[] = [0, 0]) =>
    say(real.filter(Boolean).length - n + bad).toLowerCase() + " real ideas";
  const scenes: [string, string, React.ReactNode][] = [
    [
      "The Iris",
      "Test enough ideas and some will look real by luck. See how to sort them out.",
      <>
        {act("Begin", () => to(1))}
        <a className="next plain" {...research}>
          Go straight to the research
        </a>
      </>,
    ],
    seen.length
      ? [
          "It lights up",
          "The data supports this idea. But is it real, or just luck?",
          act("Pour in the rest", () => to(2)),
        ]
      : [
          "Each glass ball is an idea",
          "The lamp is your data. Move it over the ball to test the idea.",
          quiet("Move it for me", () => setAuto(true)),
        ],
    seen.length < enough
      ? [
          "Now test " + ideas + " ideas",
          "Move the lamp over all of them. Every pass tests them again.",
          !auto && quiet("Move it for me", () => setAuto(true)),
        ]
      : [
          "Some are bright, some faint",
          "The brighter it is, the more real it looks. But with this many tests, some light up by luck.",
          act("Gather the brightest", () => to(3)),
        ],
    [
      "Which do you believe?",
      "Drag the orange tab clockwise to keep the brightest.",
      opener(28, kept > 0),
    ],
    [
      verdict(caught[0]),
      caught[0]?.[0]
        ? "The red ones are real. The clear ones only looked real."
        : "The red ones are real. But the lamp could not tell you that.",
      act("Add a second lamp", () => to(5)),
    ],
    second
      ? [
          "Fewer light up",
          "Most ideas that were only lucky fade. But some still glow.",
          act("Gather the brightest", () => to(6), calm),
        ]
      : [
          "Test again on new data",
          "The second lamp is new data. It tests each idea only once.",
          act("Switch it on", () => light(true)),
        ],
    [
      "Which do you believe now?",
      "Drag the tab again to keep the ones you believe.",
      opener(shining, kept > 0),
    ],
    [
      verdict(caught[1]),
      caught[1]?.[0]
        ? "Even on new data, a lucky idea can shine as brightly as a real one."
        : "But by keeping so few, you left out " + left(caught[1]) + ".",
      act("Let the iris decide", () => to(8)),
    ],
    [
      "Now the iris sets the limit",
      "The more ideas you test, the brighter each one must be to count.",
      act("Gather the brightest", () => to(9), calm),
    ],
    [
      kept < limit ? "The circle is the limit" : "It stops at " + limit,
      kept < limit
        ? "Only the balls inside it are bright enough. Drag the tab until it stops."
        : "Past this point, luck is too likely.",
      opener(limit, kept === limit),
    ],
    [
      "Only " + verdict(caught[2]),
      "The limit keeps out most of the luck, but it also left out " +
        left(caught[2]) +
        ".",
      act("Compare the trays", () => to(11)),
    ],
    [
      "How to keep luck low",
      "Test every idea again on new data. Then set a stricter limit the more ideas you test.",
      <>
        {read}
        {quiet("Play again", again)}
      </>,
    ],
  ];
  const [title, text, action] = scenes[step];
  const beat = [step, step === 1 && !!seen.length, second].join();
  useEffect(() => {
    if (step) heading.current?.focus({ preventScroll: true });
  }, [beat]);
  return (
    <main className={"iris" + (flat ? " flat" : "") + (day ? "" : " dusk")}>
      <div className="scene" ref={host} />
      <div className="stage" ref={stage} />
      <header className="mast">
        <button onClick={leave}>
          <ArrowLeft /> CoDiscovery
        </button>
        {!step && (
          <a {...research}>
            Controlling False Discoveries <br />
            via Auditing Scientific Agents
          </a>
        )}
      </header>
      <section
        key={beat}
        className={"beat" + (step ? "" : " opening")}
        aria-live="polite"
      >
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <p>{text}</p>
        <div className="act">{action}</div>
      </section>
      <ol
        className={"tags" + (state.row ? " row" : state.out ? " key" : "")}
        ref={tags}
      >
        {[
          "First data, you decide",
          "New data, you decide",
          "New data, iris decides",
        ].map((name, i) => (
          <li key={name} aria-hidden={!state.row}>
            <b>
              <span>{(caught[i]?.[1] ?? 0) - (caught[i]?.[0] ?? 0)} real</span>
              <span>{caught[i]?.[0] ?? 0} luck</span>
            </b>
            {name}
          </li>
        ))}
        <li aria-hidden={!state.out}>Real</li>
        <li aria-hidden={!state.out}>Luck</li>
        <li className={grip ? "count on" : "count"} aria-hidden={!grip}>
          <output>
            <b>{kept}</b> kept
          </output>
        </li>
      </ol>
      <footer className="foot">
        {step > 0 && (
          <ol className="steps" aria-label={"Round " + (round + 1) + " of 3"}>
            {[0, 1, 2].map((i) => (
              <li key={i} className={i <= round ? "on" : ""} />
            ))}
          </ol>
        )}
        {step > 0 && step < 11 && <a {...research}>Skip to the research</a>}
      </footer>
    </main>
  );
}
