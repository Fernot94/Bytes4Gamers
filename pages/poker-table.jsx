import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api, cardImage, chipsChanged } from "../src/client";
import styles from "../styles/games.module.css";

const PHASES = { waiting: "Waiting for players", preflop: "Pre-flop", flop: "Flop", turn: "Turn", river: "River", showdown: "Hand over" };

function Card({ card }) {
  return <div className={styles.card} style={{ backgroundImage: `url(${cardImage(card)})` }} title={card ? `${card.value} of ${card.suit}` : "Hidden card"} />;
}

// Places seats around the table, with me at the bottom
function seatStyle(i, me, total) {
  const angle = Math.PI / 2 + ((i - Math.max(me, 0)) * 2 * Math.PI) / total;
  return { left: `${50 + 44 * Math.cos(angle)}%`, top: `${47 + 46 * Math.sin(angle)}%` };
}

export default function PokerTable() {
  const { query, isReady } = useRouter();
  const id = query.game;
  const [table, setTable] = useState();
  const [error, setError] = useState("");
  const [gone, setGone] = useState("");
  const [buyIn, setBuyIn] = useState();
  const [raise, setRaise] = useState();
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(
    () => api(`/api/table?id=${id}`).then((r) => setTable(r.table)).catch((err) => err.status && setGone(err.message)),
    [id]
  );

  useEffect(() => {
    if (!isReady || gone) return;
    refresh();
    const interval = setInterval(refresh, 1000);
    return () => clearInterval(interval);
  }, [isReady, gone, refresh]);

  // Each new turn starts from the smallest raise
  const minRaiseTo = table?.options?.minRaiseTo;
  useEffect(() => setRaise(minRaiseTo), [minRaiseTo, table?.phase]);
  const seated = table?.seated;
  useEffect(() => chipsChanged(), [seated]);

  const send = async (action, amount) => {
    setBusy(true);
    setError("");
    try {
      setTable((await api("/api/table", "PATCH", { id, action, amount })).table);
      if (action === "leave" || action === "join") chipsChanged();
    } catch (err) {
      setError(err.message);
      if (action === "leave") refresh();
    }
    setBusy(false);
  };

  if (gone || !table)
    return (
      <div className={styles.page}>
        <p>{gone || "Loading..."}</p>
        <Link href="/poker-menu"><a><button className="backButton">Go back</button></a></Link>
      </div>
    );

  const o = table.options;
  const me = table.players.findIndex((p) => p.isMe);
  const chips = buyIn ?? table.bigBlind * 50;

  return (
    <div className={styles.page}>
      <div className={styles.pokerTable}>
        {table.players.map((p, i) => (
          <div
            key={p.username}
            data-testid="seat"
            className={[styles.seat, p.cards[0] && styles.up, p.isTurn && styles.turn, !p.inRound && table.phase !== "waiting" && styles.folded].filter(Boolean).join(" ")}
            style={seatStyle(i, me, table.players.length)}
          >
            <div className={styles.seatCards}>{p.cards.map((c, k) => <Card key={k} card={c} />)}</div>
            <div className={styles.plate}>
              <b>{p.username}</b>
              {p.allIn ? "All in" : p.chips}
              {p.isDealer && <span className={styles.dealer} title="Dealer">D</span>}
            </div>
            <div className={styles.bet}>{p.bet > 0 && `Bet ${p.bet}`}</div>
          </div>
        ))}
        <div className={styles.board}>
          <span className={styles.pot}>{PHASES[table.phase]}{table.pot > 0 && ` · Pot ${table.pot}`}</span>
          <div className={styles.hand}>{table.community.map((c, i) => <Card key={i} card={c} />)}</div>
        </div>
      </div>

      <p className={styles.message} data-testid="message">
        {table.result
          ? table.result.winners.map((w) => `${w.username} wins ${w.amount}${w.hand ? ` with ${w.hand}` : ""}`).join(" · ")
          : o ? `Your turn (${table.secondsLeft}s)`
          : table.phase === "waiting" && "Waiting for at least two players. Add a bot to play now."}
      </p>

      {o && (
        <div className={styles.row}>
          <button className={styles.button} disabled={busy} onClick={() => send("fold")}>Fold</button>
          {o.canCheck
            ? <button className={styles.button} disabled={busy} onClick={() => send("check")}>Check</button>
            : <button className={styles.button} disabled={busy} onClick={() => send("call")}>Call {o.toCall}</button>}
          {o.canRaise && (
            <>
              <input type="range" aria-label="Raise to" min={o.minRaiseTo} max={o.maxRaiseTo} value={raise ?? o.minRaiseTo} onChange={(e) => setRaise(Number(e.target.value))} />
              <button className={styles.button} disabled={busy} onClick={() => send("raise", raise ?? o.minRaiseTo)}>
                {(raise ?? o.minRaiseTo) === o.maxRaiseTo ? "All in" : table.currentBet ? "Raise to" : "Bet"} {raise ?? o.minRaiseTo}
              </button>
            </>
          )}
        </div>
      )}

      <div className={styles.row}>
        {table.seated ? (
          <>
            {table.players.length < table.maxPlayers && <button className={styles.button} disabled={busy} onClick={() => send("bot")}>Add bot</button>}
            <button className={styles.button} disabled={busy} onClick={() => send("leave")}>Leave table</button>
          </>
        ) : (
          <>
            <label htmlFor="chips">Bring {chips} chips</label>
            <input id="chips" type="range" min={table.bigBlind * 10} max={table.bigBlind * 100} step={table.bigBlind} value={chips} onChange={(e) => setBuyIn(Number(e.target.value))} />
            <button className={styles.button} disabled={busy} onClick={() => send("join", chips)}>Join</button>
          </>
        )}
      </div>
      <p className={styles.error} role="alert">{error}</p>
      <Link href="/poker-menu"><a><button className="backButton">Go back</button></a></Link>
    </div>
  );
}
