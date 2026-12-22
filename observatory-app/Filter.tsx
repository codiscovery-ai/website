import { Backdrop } from "./Backdrop";
import { useState, useMemo, useEffect, useRef, useReducer } from "react";
import {
  ArrowLeft,
  Sun,
  Snowflake,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Share2,
  List,
  Eye,
  Search,
  BookOpen,
  Box,
  ChartNoAxesColumn,
} from "lucide-react";
import { Sheet } from "./Shell";
import { Machine } from "./Machine";
import { slots } from "./layout";
import {
  simulate,
  audit,
  encode,
  read,
  initial,
  idText,
  type State,
  type Row,
  type Rule,
  type Light,
} from "./science";
import { Details, Study, Comparison, Repeats, Inspect, pText } from "./Details";
export const rules = {
  agent: "Agent’s report",
  individual: "Individual",
  by: "Control FDR",
};
const lights = { explore: "Exploration", fresh: "Fresh data" };
const targets = [1, 5, 10];
const motion = matchMedia("(prefers-reduced-motion: reduce)");
export default function Filter({ leave }: { leave: () => void }) {
  const [s, change] = useReducer(
    (old: State, a: Partial<State>) => ({ ...old, ...a }),
    read(location.search) ?? initial,
  );
  const [sheet, open] = useState(""),
    [notice, tell] = useState(
      read(location.search)
        ? ""
        : "This version or example is unavailable. Showing demo-01.",
    ),
    [link, setLink] = useState("");
  const [lite, setLite] = useState(sessionStorage.getItem("lite") === "true"),
    [paused, pause] = useState(false),
    [reduced, reduce] = useState(motion.matches);
  const [replay, repeat] = useState(0),
    [skip, settle] = useState(0);
  const [query, search] = useState(""),
    [sort, order] = useState("rank");
  const [before, previous] = useState<number | null>(null);
  const batch = useMemo(() => simulate(s.seed), [s.seed]);
  const result = useMemo(() => audit(batch, s), [batch, s.rule, s.light, s.q]);
  const { rows, n, stats } = result;
  const points = useMemo(() => slots(rows, s.rule === "agent"), [rows, s.rule]);
  const pin = rows.find((c) => c.id === s.pin)!;
  const first = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (document.activeElement?.matches(":focus-visible"))
      first.current?.focus({ preventScroll: true });
    const update = () => reduce(motion.matches);
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    const query = encode(s);
    sessionStorage.setItem("filter", query);
    history.replaceState(history.state, "", location.pathname + query);
    setLink("");
  }, [s]);
  function pick(pin: number) {
    change({ pin });
    open("Inspect claim");
  }
  function configure(a: Partial<State>) {
    previous(n);
    change(a);
    tell("");
  }
  function run(seed: number) {
    change({ seed, pin: 78 });
    previous(null);
    open("");
    tell("Run " + seed + " opened. Focus reset to 078.");
  }
  function playback() {
    pause(false);
    repeat((v) => v + 1);
  }
  async function share() {
    try {
      await navigator.clipboard.writeText(location.href);
      tell("Link copied.");
    } catch {
      setLink(location.href);
    }
  }
  const controls = (
    <div className="controls">
      <fieldset>
        <legend>Evidence</legend>
        {(Object.keys(lights) as Light[]).map((light) => (
          <button
            key={light}
            aria-pressed={s.light === light}
            onClick={() => configure({ light })}
          >
            {light === "fresh" ? <Snowflake /> : <Sun />}
            {lights[light]}
          </button>
        ))}
      </fieldset>
      <fieldset>
        <legend>Report</legend>
        {(Object.keys(rules) as Rule[]).map((rule) => (
          <button
            key={rule}
            aria-pressed={s.rule === rule}
            onClick={() => configure({ rule })}
          >
            {rules[rule]}
          </button>
        ))}
      </fieldset>
      {s.rule === "by" && (
        <div className="target">
          <label>Target</label>
          <input
            aria-label="FDR target"
            aria-valuetext={s.q + " percent"}
            type="range"
            min="0"
            max="2"
            value={targets.indexOf(s.q)}
            onChange={(e) => configure({ q: targets[+e.target.value] })}
          />
          {targets.map((q) => (
            <button
              key={q}
              aria-pressed={q === s.q}
              onClick={() => configure({ q })}
            >
              {q}%
            </button>
          ))}
        </div>
      )}
      <button
        className="reveal"
        aria-pressed={s.truth}
        onClick={() => change({ truth: !s.truth })}
      >
        <Eye />
        {s.truth ? "Hide truth" : "Reveal truth"}
      </button>
    </div>
  );
  const summary = (
    <div className="summary" role="status">
      <b>{n} of 300 reported</b>
      {before != null && before !== n && <small> · previously {before}</small>}
      {s.truth && stats && (
        <div>
          ○ {stats.bad} false · ● {stats.good} true ·{" "}
          {(stats.fdp * 100).toFixed(1)}% false this run
        </div>
      )}
      {s.rule === "by" && s.light === "explore" && (
        <div>Exploration BY is diagnostic only.</div>
      )}
    </div>
  );
  const byRank = s.rule !== "agent";
  const titles = [
    "How it works",
    "Compare methods",
    "Repeat runs",
    "See the study",
  ];
  const list = rows
    .filter((c) =>
      [
        idText(c.id),
        c.inReport ? "reported" : "omitted",
        c.inReport && !c.agent ? "entered" : "",
        c.agent && !c.inReport ? "left" : "",
      ]
        .join(" ")
        .includes(query.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "id"
        ? a.id - b.id
        : sort === "agent"
          ? a.original - b.original
          : sort === "report"
            ? Number(b.inReport) - Number(a.inReport)
            : a.rank - b.rank,
    );
  return (
    <main className={"filter " + s.light}>
      <header className="toolbar">
        <button ref={first} onClick={leave}>
          <ArrowLeft /> Observatory
        </button>
        <button
          title={paused ? "Resume" : "Pause"}
          aria-label={paused ? "Resume" : "Pause"}
          onClick={() => pause(!paused)}
        >
          {paused ? <Play /> : <Pause />}
        </button>
      </header>
      {notice && (
        <div role="status" className="notice">
          {notice} <button onClick={() => tell("")}>Dismiss</button>
        </div>
      )}
      {link && (
        <input
          aria-label="Share URL"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
      )}
      <div className="workbench">
        <section className="intro">
          <h1>The Filter</h1>
          <em>Audited Discovery</em>
          <p>Which findings would you report?</p>
        </section>
        <section className="experiment">
          {lite && <Backdrop detail />}
          <Machine
            frame={{
              points,
              pin: s.pin,
              fresh: s.light === "fresh",
              truth: s.truth,
              paused,
              reduced,
              replay,
              skip,
            }}
            lite={lite}
            fail={() => {
              setLite(true);
              tell("3D unavailable. Lightweight view enabled.");
            }}
            pick={pick}
          />
          <button
            className="crank"
            aria-label="Switch evidence"
            title="Switch evidence"
            onClick={() =>
              configure({ light: s.light === "fresh" ? "explore" : "fresh" })
            }
          />
          <button
            className="glass"
            aria-label={"Inspect claim " + idText(s.pin)}
            onClick={() => pick(s.pin)}
          />
        </section>
        <section className="panel">
          {controls}
          <button className="hint inspect" onClick={() => pick(s.pin)}>
            Claim {idText(s.pin)} ·{" "}
            {s.light === "explore"
              ? "Exploration"
              : pin.fresh.p > pin.explore.p
                ? "Weaker evidence on fresh data"
                : "Stronger evidence on fresh data"}{" "}
            · p = {pText(pin.p)}
          </button>
          {byRank && (
            <div className="rail">
              <div>
                <i style={{ width: n / 3 + "%" }} />
              </div>
              {n > 0 ? (
                <button onClick={() => pick(rows[n - 1].id)}>
                  Last accepted · {n}
                </button>
              ) : (
                <small>No p-value qualifies.</small>
              )}
              {n < 300 && (
                <button onClick={() => pick(rows[n].id)}>
                  First omitted · {n + 1}
                </button>
              )}
            </div>
          )}
          {summary}
        </section>
      </div>
      <footer>
        <div className="tools">
          {" "}
          <div className="captions">
            <button
              onClick={() => {
                search("omitted");
                open("Claims");
              }}
            >
              Omitted · {300 - n}
            </button>
            <button className="claim-link" onClick={() => pick(s.pin)}>
              <Search />
              Claim {idText(s.pin)}
            </button>
            <button
              onClick={() => {
                search("reported");
                open("Claims");
              }}
            >
              Report · {n}
            </button>
          </div>
          <nav>
            {" "}
            <button title="Replay" aria-label="Replay" onClick={playback}>
              <RotateCcw />
            </button>
            <button
              title="Skip motion"
              aria-label="Skip motion"
              onClick={() => settle((v) => v + 1)}
            >
              <SkipForward />
            </button>
            <button
              title={lite ? "Use 3D" : "Lightweight view"}
              aria-label={lite ? "Use 3D" : "Lightweight view"}
              onClick={() => {
                sessionStorage.setItem("lite", String(!lite));
                setLite(!lite);
              }}
            >
              <Box />
              <span>{lite ? "Use 3D" : "Lightweight view"}</span>
            </button>
            <button aria-label="Share this view" onClick={share}>
              <Share2 />
              <span>Share this view</span>
            </button>
          </nav>
        </div>
        <nav>
          <button
            onClick={() => {
              search("");
              open("Claims");
            }}
          >
            <List />
            All claims
          </button>
          <button onClick={() => open(titles[0])}>How it works</button>
          <button onClick={() => open(titles[1])}>Compare methods</button>
          <button
            onClick={() => {
              change({ truth: true });
              open(titles[2]);
            }}
          >
            <ChartNoAxesColumn />
            {s.truth ? "Repeat runs" : "Reveal truth and compare runs"}
          </button>
          <button onClick={() => open(titles[3])}>
            <BookOpen />
            See the study
          </button>
        </nav>
        <div>
          <small>
            Illustrative simulation · {s.seed === 1 ? "demo-01" : s.seed}
          </small>
          <button
            onClick={() => run(2 + Math.floor(Math.random() * 2147483645))}
          >
            New run
          </button>
          <button
            onClick={() => {
              change(initial);
              previous(null);
              tell("");
            }}
          >
            Reset
          </button>
        </div>
      </footer>
      {sheet && (
        <Sheet title={sheet} close={() => open("")}>
          {sheet === "Claims" ? (
            <>
              <div className="search">
                <input
                  type="search"
                  aria-label="Find claim"
                  placeholder="ID, decision, entered or left"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Sort by"
                  value={sort}
                  onChange={(e) => order(e.target.value)}
                >
                  <option value="rank">Rank</option>
                  <option value="id">ID</option>
                  <option value="agent">Agent rank</option>
                  <option value="report">Reported first</option>
                </select>
              </div>
              <p>
                {list.length} claims · {lights[s.light]}
              </p>
              <table>
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Rank</th>
                    <th>p</th>
                    <th>Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((c) => (
                    <tr key={c.id} onClick={() => pick(c.id)}>
                      <td>
                        <button>{idText(c.id)}</button>
                      </td>
                      <td>{c.rank}</td>
                      <td>{pText(c.p)}</td>
                      <td>
                        {c.inReport ? "Reported" : "Omitted"}{" "}
                        {s.truth && (c.truth ? "● True" : "○ False")}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          ) : sheet === "Inspect claim" ? (
            <>
              <Inspect c={pin} s={s} result={result} pick={pick} />
              {controls}
              <button
                onClick={() => {
                  search("");
                  open("Claims");
                }}
              >
                All claims
              </button>
            </>
          ) : sheet === titles[0] ? (
            <Details s={s} result={result} pick={pick} />
          ) : sheet === titles[1] ? (
            <Comparison s={s} batch={batch} choose={configure} />
          ) : sheet === titles[2] ? (
            <>
              {s.truth ? (
                <Repeats s={s} run={run} />
              ) : (
                <p>Reveal truth to compare false fractions.</p>
              )}
              {controls}
            </>
          ) : (
            <Study />
          )}
        </Sheet>
      )}
    </main>
  );
}
