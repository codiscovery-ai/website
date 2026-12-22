import { useEffect, useState } from "react";
import { paper } from "./catalog";
import {
  audit,
  idText,
  simulate,
  type Claim,
  type Row,
  type Result,
  type State,
} from "./science";
export const pText = (p: number) => String(+p.toPrecision(4));
type Props = { s: State; result: Result; pick: (id: number) => void };
const percent = (x: number) => (x * 100).toFixed(1) + "%";
const decision = (b: boolean) => (b ? "Reported" : "Omitted");
export function Inspect({ c, s, result, pick }: Props & { c: Row }) {
  const { rows, cut } = result;
  const extent = Math.max(
    4,
    Math.ceil(Math.max(...[...c.fresh.dots, ...c.explore.dots].map(Math.abs))),
  );
  const x = (v: number) => 100 + (v * 87) / extent;
  return (
    <>
      <nav className="between">
        <button onClick={() => pick(rows[(c.rank + 298) % 300].id)}>
          Previous
        </button>
        <h3>{idText(c.id)}</h3>
        <button onClick={() => pick(rows[c.rank % 300].id)}>Next</button>
      </nav>
      <p>
        Prediction for comparison {idText(c.id)}
        <br />
        <b>Group B has a higher mean than group A.</b>
      </p>
      <div className="plots">
        {(["explore", "fresh"] as const).map((l) => {
          const { dots, mean, p } = c[l];
          return (
            <div key={l}>
              <b>{l === "fresh" ? "Fresh data" : "Exploration"}</b>
              <svg
                viewBox="0 0 200 116"
                role="img"
                aria-label="50 paired differences and mean with nominal 95% interval"
              >
                <path d="M100 5V94 M13 94H187" stroke="#baa583" />
                {l === "explore" &&
                  c.means.map((m, i) => (
                    <path
                      key={i}
                      d={"M" + x(m) + " 7v63"}
                      stroke="#865739"
                      opacity=".1"
                    />
                  ))}
                {dots.map((v, i) => (
                  <circle
                    key={i}
                    cx={x(v)}
                    cy={11 + (i % 10) * 6}
                    r="2.2"
                    fill="#342116"
                  />
                ))}
                <g
                  stroke={l === "fresh" ? "#166c95" : "#ba5015"}
                  strokeWidth="3"
                >
                  <line
                    x1={x(mean - 1.96 / Math.sqrt(50))}
                    x2={x(mean + 1.96 / Math.sqrt(50))}
                    y1="82"
                    y2="82"
                  />
                  <circle cx={x(mean)} cy="82" r="3" />
                </g>
                {[-extent, 0, extent].map((n) => (
                  <text key={n} x={x(n)} y="110" textAnchor="middle">
                    {n}
                  </text>
                ))}
              </svg>
              Mean {mean.toFixed(3)}
              <br />p = {pText(p)}
            </div>
          );
        })}
      </div>
      <p>
        Each dot is one paired difference (B − A) in standard deviation units.
        Bars show nominal 95% intervals (±0.277). Exploration kept the strongest
        of 24 attempts. Faint lines show their means. Selection can exaggerate
        the estimate and invalidate its interval.
      </p>
      <p>
        Agent rank {c.original} · {decision(c.agent)}
        <br />
        Current rank {c.rank} · {decision(c.inReport)}
        <br />
        {cut === null
          ? "Agent cutoff · top 60"
          : "p = " + pText(c.p) + " · cutoff " + pText(cut)}
        <br />
        {s.truth &&
          (c.truth ? "● True · planted effect" : "○ False · no effect")}
      </p>
    </>
  );
}
export function Details({ s, result: r, pick }: Props) {
  const entered = r.rows.filter((c) => c.inReport && !c.agent),
    left = r.rows.filter((c) => !c.inReport && c.agent);
  const y = (p: number) =>
    145 - (130 * Math.log10(1 + p * 1e6)) / Math.log10(1000001);
  return (
    <>
      <h3>One light, one sample</h3>
      <p>
        The back screen holds omitted claims. The front screen holds the report.
        Turn the orange crank to switch samples. Each bead is one prediction. A
        smaller one-sided p-value makes it brighter. The white rim tracks the
        agent’s original top 60. Tap a bead to see its paired differences.
      </p>
      <p>
        The agent chose the largest z-score from 24 trials per slot. Each slot
        had a 26% chance of a planted mean shift of 0.58 in one trial. Every
        trial used 50 independent normal differences with unit standard
        deviation.
      </p>
      <p>
        {s.light === "fresh"
          ? "Fresh data tests all 300 frozen winners independently, including omissions."
          : "Exploration reuses the data that chose each winner. Even noise can look convincing."}{" "}
        {s.rule === "agent"
          ? "The agent keeps its original 60 under both lights."
          : s.rule === "individual"
            ? "Individual testing accepts p ≤ 0.05. Across many tests, some null claims can pass by chance."
            : "Benjamini–Yekutieli (BY) keeps the entire prefix through the last passing rank, even when earlier ranks fail their own comparison."}
      </p>
      {s.rule === "by" && (
        <>
          <h3>BY boundary · {s.q}%</h3>
          <svg
            viewBox="0 0 360 178"
            aria-label="Sorted p-values and BY boundary by rank"
          >
            <path d="M44 10V145H345" stroke="black" fill="none" />
            {[0, 0.0001, 0.01, 1].map((n) => (
              <text x="40" textAnchor="end" key={n} y={y(n) + 4}>
                {n}
              </text>
            ))}
            <polyline
              fill="none"
              stroke="#3e5766"
              strokeWidth="2"
              points={r.rows
                .map((c) => [44 + c.rank, y(c.p)].join(","))
                .join(" ")}
            />
            <polyline
              fill="none"
              stroke="#bf4314"
              strokeWidth="2"
              points={r.rows
                .map((c) => [44 + c.rank, y(c.rank * r.slope)].join(","))
                .join(" ")}
            />
            {r.k > 0 && (
              <circle
                cx={44 + r.k}
                cy={y(r.rows[r.k - 1].p)}
                r="4"
                fill="black"
              />
            )}
            <text x="44" y="164">
              1
            </text>
            <text x="177" y="164">
              Rank
            </text>
            <text x="319" y="164">
              300
            </text>
          </svg>
          <p>
            Blue shows sorted p-values. Orange shows rank × {s.q}% / (300 ×
            H₃₀₀), where H sums reciprocals from 1 to 300. Both use a log(1 +
            10⁶p) scale. {r.k ? "Last passing rank " + r.k + "." : "None pass."}
          </p>
        </>
      )}
      <p>
        {s.truth && r.stats && r.stats.missed + " true candidates omitted. "}
        Compared with the original agent report
      </p>
      {(
        [
          ["Entered", entered],
          ["Left", left],
        ] as const
      ).map(([label, group]) => (
        <details key={label}>
          <summary>
            {label} · {group.length}
          </summary>
          {group.map((c) => (
            <button key={c.id} onClick={() => pick(c.id)}>
              {idText(c.id)}
            </button>
          ))}
        </details>
      ))}
      <Limits />
    </>
  );
}
function Limits() {
  return (
    <p>
      The false discovery proportion is false reports divided by all reports, or
      zero for an empty report. FDR is its expectation across runs. A single run
      can exceed the target. BY requires valid null p-values conditional on the
      frozen list and a target chosen in advance. Reusing exploration data or
      tuning after seeing results removes that assurance.
    </p>
  );
}
export function Comparison({
  batch,
  s,
  choose,
}: {
  batch: Claim[];
  s: State;
  choose: (a: Partial<State>) => void;
}) {
  const cell = (state: State) => {
    const { n, stats } = audit(batch, state);
    return (
      <button
        aria-pressed={
          s.rule === state.rule &&
          (s.rule === "agent" || s.light === state.light)
        }
        onClick={() => choose(state)}
      >
        {n} reported
        {s.truth && stats && (
          <small>
            {stats.good} true · {percent(stats.fdp)} false
          </small>
        )}
      </button>
    );
  };
  return (
    <>
      <p>Agent’s fixed report</p>
      {cell({ ...s, rule: "agent" })}
      <table>
        <thead>
          <tr>
            <th>Sample</th>
            <th>Individual</th>
            <th>BY {s.q}%</th>
          </tr>
        </thead>
        <tbody>
          {(["explore", "fresh"] as const).map((light) => (
            <tr key={light}>
              <td>{light === "fresh" ? "Fresh" : "Exploration"}</td>
              <td>{cell({ ...s, light, rule: "individual" })}</td>
              <td>{cell({ ...s, light, rule: "by" })}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>
        Choose any result to apply it. Reusing exploratory evidence rewards
        lucky fluctuations. Even BY on the winners misses selection among the 24
        attempts.
      </p>
      <p>
        Fresh tests remove that advantage. Individual tests still allow false
        positives across many claims. BY also accounts for the size of the
        collection.
      </p>
      <Limits />
    </>
  );
}
const bank: Claim[][] = [];
export function Repeats({ s, run }: { s: State; run: (seed: number) => void }) {
  const [count, set] = useState(bank.length);
  useEffect(() => {
    if (count >= 24) return;
    const t = setTimeout(() => {
      bank.push(simulate(1001 + bank.length));
      set(bank.length);
    }, 8);
    return () => clearTimeout(t);
  }, [count]);
  const stats = bank.slice(0, count).map((b) => audit(b, s).stats!);
  return (
    <>
      {count < 24 ? (
        <p>Simulating {count} of 24…</p>
      ) : (
        <>
          <p>
            24 runs · mean false fraction{" "}
            <b>{percent(stats.reduce((a, b) => a + b.fdp, 0) / count)}</b> ·
            mean true yield{" "}
            <b>{(stats.reduce((a, b) => a + b.good, 0) / count).toFixed(1)}</b>
          </p>
          <div className="scroll">
            <div className="dots">
              {s.rule === "by" && <i style={{ bottom: s.q + "%" }} />}
              {stats.map(({ fdp, good }, i) => (
                <button
                  key={i}
                  title={percent(fdp) + " false, " + good + " true"}
                  onClick={() => run(1001 + i)}
                >
                  <b style={{ bottom: fdp * 100 + "%" }}>●</b>
                  <span>{i + 1}</span>
                </button>
              ))}
            </div>
          </div>
          <p>
            False fraction from 0% to 100%.{" "}
            {s.rule === "by" && "Orange marks " + s.q + "%. "}Select a column to
            open its run. All methods use seeds 1001–1024 and exclude demo-01.
          </p>
          <Limits />
        </>
      )}
    </>
  );
}
const table = [
  [
    "Claude Code · Opus",
    "17.9 / 77.7",
    "51.2 / 94.5",
    "24.4 / 86.9",
    "1.0 / 73.4",
  ],
  [
    "Claude Code · Sonnet",
    "44.8 / 63.4",
    "35.7 / 67.3",
    "29.5 / 69.4",
    "0.7 / 55.9",
  ],
  ["Antigravity", "63.5 / 64.1", "38.5 / 53.5", "35.9 / 52.0", "0.4 / 41.5"],
  ["ShinkaEvolve", "45.0 / 22.3", "10.3 / 40.2", "39.8 / 46.4", "1.3 / 36.4"],
  ["AutoDiscovery", "66.3 / 19.0", "2.3 / 14.8", "49.1 / 21.1", "0.9 / 14.2"],
];
export function Study() {
  return (
    <>
      <h3>Audited Discovery</h3>
      <a href={paper}>
        Controlling False Discoveries via Auditing Scientific Agents · Table 16
      </a>
      <p>
        Published measurements on the original holdout at 5%. Each cell gives
        FDR (%) / mean true discoveries per run.
      </p>
      <div className="scroll">
        <table className="results">
          <thead>
            <tr>
              {[
                "Agent",
                "Own report",
                "Exploration BY",
                "Fresh individual",
                "Fresh BY",
              ].map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.map((row) => (
              <tr key={row[0]}>
                {row.map((n) => (
                  <td key={n}>{n}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        Only fresh BY kept measured FDR below 5% for all five agents here. For
        Opus, true yield fell from 77.7 to 73.4 while FDR fell from 17.9% to
        1.0%.
      </p>
      <p>
        The playable example uses simulated paired differences. These study
        averages cannot reconstruct individual claims.
      </p>
      <Limits />
    </>
  );
}
