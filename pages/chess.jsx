import { useEffect, useState } from "react";
import { Chess } from "chess.js";
import { bestMove } from "../src/chess-ai";
import styles from "../styles/games.module.css";

const PIECES = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
const NAMES = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
// [name, search depth]; two players has no computer
const MODES = [["Two players", 0], ["Easy", 1], ["Medium", 2], ["Hard", 5]];

function status(chess) {
  const side = chess.turn() === "w" ? "White" : "Black";
  if (chess.isCheckmate()) return `Checkmate! ${side === "White" ? "Black" : "White"} wins.`;
  if (chess.isStalemate()) return "Draw by stalemate.";
  if (chess.isThreefoldRepetition()) return "Draw by repetition.";
  if (chess.isInsufficientMaterial()) return "Draw: not enough pieces to win.";
  if (chess.isDraw()) return "Draw by the fifty-move rule.";
  return `${side} to move${chess.isCheck() ? ", check!" : "."}`;
}

export default function ChessGame() {
  const [chess, setChess] = useState(() => new Chess());
  const [, redraw] = useState(0);
  const [depth, setDepth] = useState(2);
  const [picked, setPicked] = useState(null);
  const [promotion, setPromotion] = useState(null);

  const over = chess.isGameOver();
  const computerTurn = depth > 0 && chess.turn() === "b" && !over;
  const fen = chess.fen();

  useEffect(() => {
    if (!computerTurn) return;
    const timer = setTimeout(() => {
      chess.move(bestMove(chess, depth));
      redraw((n) => n + 1);
    }, 300);
    return () => clearTimeout(timer);
  }, [chess, computerTurn, depth, fen]);

  const moves = picked ? chess.moves({ square: picked, verbose: true }) : [];

  const play = (move) => {
    chess.move(move);
    setPicked(null);
    setPromotion(null);
    redraw((n) => n + 1);
  };

  const click = (square) => {
    if (over || computerTurn || promotion) return;
    const move = moves.find((m) => m.to === square);
    if (move?.promotion) return setPromotion({ from: picked, to: square });
    if (move) return play({ from: picked, to: square });
    setPicked(square !== picked && chess.get(square)?.color === chess.turn() ? square : null);
  };

  const restart = (newDepth = depth) => {
    setDepth(newDepth);
    setChess(new Chess());
    setPicked(null);
    setPromotion(null);
  };

  const undo = () => {
    chess.undo();
    if (depth > 0 && chess.turn() === "b") chess.undo();
    setPicked(null);
    setPromotion(null);
    redraw((n) => n + 1);
  };

  const history = chess.history({ verbose: true });
  const last = history[history.length - 1];

  return (
    <div className={styles.page}>
      <h2>Chess</h2>
      <div className={styles.row}>
        {MODES.map(([name, d]) => (
          <button key={name} className={`${styles.button} ${d === depth ? styles.selected : ""}`} aria-pressed={d === depth} onClick={() => restart(d)}>{name}</button>
        ))}
      </div>
      <p className={styles.message} data-testid="message">{computerTurn ? "Computer is thinking..." : status(chess)}</p>
      <div className={styles.chess}>
        {chess.board().flatMap((row, r) =>
          row.map((piece, c) => {
            const square = "abcdefgh"[c] + (8 - r);
            const inCheck = piece?.type === "k" && piece.color === chess.turn() && chess.isCheck();
            return (
              <button
                key={square}
                data-square={square}
                aria-label={`${square}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${NAMES[piece.type]}` : ""}`}
                onClick={() => click(square)}
                className={[
                  styles.square, (r + c) % 2 ? styles.dark : styles.light, piece && (piece.color === "w" ? styles.white : styles.blackPiece),
                  last && [last.from, last.to].includes(square) && styles.last, inCheck && styles.check,
                  square === picked && styles.picked, moves.some((m) => m.to === square) && styles.target,
                ].filter(Boolean).join(" ")}
              >
                {/* The extra character stops the pawn being drawn as an emoji */}
                {piece && PIECES[piece.type] + "\uFE0E"}
              </button>
            );
          })
        )}
      </div>
      {promotion && (
        <div className={styles.row}>
          Promote to:
          {["q", "r", "b", "n"].map((p) => <button key={p} className={styles.button} onClick={() => play({ ...promotion, promotion: p })}>{NAMES[p]}</button>)}
        </div>
      )}
      <div className={styles.row}>
        <button className={styles.button} disabled={!history.length || computerTurn} onClick={undo}>Undo</button>
        <button className={styles.button} onClick={() => restart()}>New game</button>
      </div>
      <p className={styles.moves}>{history.map((m, i) => (i % 2 ? `${m.san} ` : `${i / 2 + 1}. ${m.san} `))}</p>
    </div>
  );
}
