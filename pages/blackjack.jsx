import { useEffect, useState } from "react";
import { api, cardImage, chipsChanged } from "../src/client";
import ChipPicker from "../src/components/chip-picker";
import styles from "../styles/games.module.css";

const RESULTS = {
  blackjack: "Blackjack! You win", win: "You win", push: "Push, your bet is returned:", lose: "Dealer wins", bust: "Bust! You went over 21",
};

function Hand({ name, cards, total }) {
  return (
    <>
      <h3>{name}{cards.length > 0 && `: ${total}`}</h3>
      <div className={styles.hand}>
        {cards.map((c, i) => <div key={i} className={styles.card} style={{ backgroundImage: `url(${cardImage(c)})` }} title={c ? `${c.value} of ${c.suit}` : "Hidden card"} />)}
      </div>
    </>
  );
}

export default function Blackjack() {
  const [game, setGame] = useState(null);
  const [bet, setBet] = useState(100);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  // Pick up an unfinished hand after a reload
  useEffect(() => {
    api("/api/blackjack").then((r) => setGame(r.game?.status === "playing" ? r.game : null)).catch((err) => setError(err.message)).finally(() => setBusy(false));
  }, []);

  const send = async (action) => {
    setBusy(true);
    setError("");
    try {
      setGame((await api("/api/blackjack", "POST", { action, bet })).game);
      chipsChanged();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const playing = game?.status === "playing";
  return (
    <div className={styles.page}>
      <h2>Blackjack</h2>
      <div className={`${styles.felt} ${styles.blackjack}`}>
        <Hand name="Dealer" cards={game?.dealer ?? []} total={game?.dealerTotal} />
        <Hand name="You" cards={game?.player ?? []} total={game?.playerTotal} />
      </div>
      <p className={styles.message} data-testid="message">
        {playing ? `Your bet: ${game.bet}` : game ? `${RESULTS[game.result]}${game.payout ? ` ${game.result === "push" ? game.payout : game.payout - game.bet}` : ""}` : "Choose your bet"}
      </p>
      {playing ? (
        <div className={styles.row}>
          <button className={styles.button} disabled={busy} onClick={() => send("hit")}>Hit</button>
          <button className={styles.button} disabled={busy} onClick={() => send("stand")}>Stand</button>
          <button className={styles.button} disabled={busy || !game.canDouble} onClick={() => send("double")}>Double</button>
        </div>
      ) : (
        <>
          <ChipPicker value={bet} onChange={setBet} disabled={busy} />
          <button className={styles.button} disabled={busy} onClick={() => send("deal")}>Deal</button>
        </>
      )}
      <p className={styles.error} role="alert">{error}</p>
      <p className={styles.hint}>Dealer stands on 17. Blackjack pays 3 to 2.</p>
    </div>
  );
}
