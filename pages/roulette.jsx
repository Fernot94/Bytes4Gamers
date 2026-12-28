import { useEffect, useRef, useState } from "react";
import { api, chipsChanged } from "../src/client";
import ChipPicker from "../src/components/chip-picker";
import { colorOf, WHEEL } from "../src/roulette";
import styles from "../styles/games.module.css";

const SLICE = 360 / 37;
const SPIN_MS = 4000;
const FILL = { red: "#b3151b", black: "#161616", green: "#0a7d3b" };
const OUTSIDE = [["low", "1-18"], ["even", "Even"], ["red", "Red"], ["black", "Black"], ["odd", "Odd"], ["high", "19-36"]];
const at = (deg, r) => [Math.sin((deg * Math.PI) / 180) * r, -Math.cos((deg * Math.PI) / 180) * r].map((v) => v.toFixed(3)).join(" ");

function Wheel({ angle }) {
  return (
    <div className={styles.wheel}>
      <div className={styles.pointer} />
      <svg viewBox="-100 -100 200 200" style={{ transform: `rotate(${angle}deg)`, transition: `transform ${SPIN_MS}ms cubic-bezier(.15,.7,.2,1)` }} aria-hidden="true">
        {WHEEL.map((n, i) => (
          <g key={n}>
            <path d={`M0 0 L${at((i - 0.5) * SLICE, 98)} A98 98 0 0 1 ${at((i + 0.5) * SLICE, 98)}Z`} fill={FILL[colorOf(n)]} stroke="#c9a227" strokeWidth="0.6" />
            <text transform={`rotate(${i * SLICE}) translate(0 -84)`} textAnchor="middle" fill="white" fontSize="9">{n}</text>
          </g>
        ))}
        <circle r="62" fill="#4a2612" stroke="#c9a227" strokeWidth="2" />
      </svg>
    </div>
  );
}

export default function Roulette() {
  const [chip, setChip] = useState(100);
  const [bets, setBets] = useState({});
  const [lastBets, setLastBets] = useState({});
  const [angle, setAngle] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const total = Object.values(bets).reduce((a, b) => a + b, 0);

  const place = (id) => {
    setResult(null);
    setBets((b) => ({ ...b, [id]: (b[id] || 0) + chip }));
  };

  const spin = async () => {
    setSpinning(true);
    setError("");
    setResult(null);
    try {
      const r = await api("/api/roulette", "POST", { bets });
      // Five full turns, ending with the number under the pointer
      const target = 360 - WHEEL.indexOf(r.number) * SLICE;
      setAngle((a) => a - (a % 360) + 5 * 360 + target);
      timer.current = setTimeout(() => {
        setResult(r);
        setLastBets(bets);
        setBets({});
        setSpinning(false);
        chipsChanged();
      }, SPIN_MS + 100);
    } catch (err) {
      setError(err.message);
      setSpinning(false);
    }
  };

  const spot = (id, label, style, color = "") => (
    <button key={id} style={style} disabled={spinning} aria-label={`Bet on ${label}`} onClick={() => place(id)}
      className={[styles.spot, styles[color], result && id === `n${result.number}` && styles.hit].filter(Boolean).join(" ")}>
      {label}
      {bets[id] && <span className={styles.stake}>{bets[id]}</span>}
    </button>
  );

  return (
    <div className={styles.page}>
      <h2>Roulette</h2>
      <div className={styles.roulette}>
        <Wheel angle={angle} />
        <div className={styles.felt}>
          <div className={styles.layout}>
            {spot("n0", "0", { gridColumn: 1, gridRow: "1 / 4" }, "green")}
            {Array.from({ length: 36 }, (_, i) => i + 1).map((n) =>
              spot(`n${n}`, String(n), { gridColumn: Math.ceil(n / 3) + 1, gridRow: 3 - ((n - 1) % 3) }, colorOf(n)))}
            {[1, 2, 3].map((c) => spot(`column${c}`, `2:1 ${"ABC"[c - 1]}`, { gridColumn: 14, gridRow: 4 - c, fontSize: "0.75rem" }))}
            {[1, 2, 3].map((d) => spot(`dozen${d}`, `${d * 12 - 11}-${d * 12}`, { gridColumn: `${d * 4 - 2} / span 4`, gridRow: 4 }))}
            {OUTSIDE.map(([id, label], i) => spot(id, label, { gridColumn: `${i * 2 + 2} / span 2`, gridRow: 5 }, ["red", "black"].includes(id) ? id : ""))}
          </div>
        </div>
      </div>
      <p className={styles.message} data-testid="message">
        {spinning ? "No more bets..." : result
          ? `${result.number} ${colorOf(result.number)}. ${result.won ? `You collect ${result.won} on ${result.total} staked.` : `You lose ${result.total}.`}`
          : total ? `Total bet: ${total}` : "Pick a chip, then click the table to bet"}
      </p>
      <ChipPicker value={chip} onChange={setChip} disabled={spinning} />
      <div className={styles.row}>
        <button className={styles.button} disabled={spinning || !total} onClick={spin}>Spin</button>
        <button className={styles.button} disabled={spinning || !total} onClick={() => setBets({})}>Clear</button>
        <button className={styles.button} disabled={spinning || !Object.keys(lastBets).length} onClick={() => { setResult(null); setBets(lastBets); }}>Repeat bet</button>
      </div>
      <p className={styles.error} role="alert">{error}</p>
    </div>
  );
}
