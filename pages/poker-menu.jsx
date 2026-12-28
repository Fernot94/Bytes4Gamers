import { useEffect, useState } from "react";
import Link from "next/link";
import { api } from "../src/client";

export default function PokerMenu() {
  const [tables, setTables] = useState();
  const [error, setError] = useState("");

  useEffect(() => {
    api("/api/tables").then((r) => setTables(r.tables)).catch((err) => setError(err.message));
  }, []);

  return (
    <div className="main">
      <p role="alert" style={{ textAlign: "center" }}>{error || (tables?.length === 0 && "No tables yet. Create the first one!")}</p>
      <div className="tables">
        {tables?.map((table, i) => (
          <div key={`Table: ${i}`}>
            <Link href={`/poker-table?game=${table._id}`}>
              <a>
                <button className="menuButton">
                  Table {i + 1}: {table.players}/{table.maxPlayers}<br />Big blind {table.bigBlind}
                </button>
              </a>
            </Link>
          </div>
        ))}
      </div>
      <Link href="/new-table">
        <a>
          <button className="createTableButton">Create Table</button>
        </a>
      </Link>
    </div>
  );
}
