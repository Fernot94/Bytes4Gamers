import Link from "next/link";
import { useUser } from "../src/client";

const GAMES = [
  ["/poker-menu", "poker.jpg", "Poker Texas Hold'em"],
  ["/roulette", "roulette.jpg", "Roulette"],
  ["/pool", "8-ball-pool.png", "8 Ball Pool"],
  ["/blackjack", "blackjack.png", "Blackjack"],
  ["/tic-tac-toe", "tic-tac-toe.jpg", "Tic Tac Toe"],
  ["/chess", "chess.jpg", "Chess"],
];

export default function Home() {
  const user = useUser();

  return (
    <div className="mainHome">
      <h2>Games</h2>
      {user === null && <p>Log in to play.</p>}
      <div className="games">
        {GAMES.map(([href, image, name]) => (
          <Link key={href} href={user ? href : "/login"}>
            <a>
              <img src={`/games-assets/${image}`} alt={name} className="gamePokerImg" />
              <h3>{name}</h3>
            </a>
          </Link>
        ))}
      </div>
    </div>
  );
}
