import { useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import { api } from "../src/client";

export default function NewTable() {
  const [maxPlayers, setMaxPlayers] = useState("6");
  const [bigBlind, setBigBlind] = useState("10");
  const [error, setError] = useState("");
  const router = useRouter();

  async function setForm() {
    try {
      const { _id } = await api("/api/table", "POST", { maxPlayers: Number(maxPlayers), bigBlind: Number(bigBlind) });
      router.push(`/poker-table?game=${_id}`);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="createNewTable">
      <h2>Create new table</h2>
      <div className="createTableBody">
        <form>
          <label htmlFor="maxPlayers">Max players: </label>
          <select id="maxPlayers" value={maxPlayers} onChange={(e) => setMaxPlayers(e.target.value)}>
            <option value={2}>2</option>
            <option value={3}>3</option>
            <option value={4}>4</option>
            <option value={5}>5</option>
            <option value={6}>6</option>
            <option value={7}>7</option>
            <option value={8}>8</option>
            <option value={9}>9</option>
          </select>
          <br />
          <label htmlFor="bigBlind">Big Blind: </label>
          <select id="bigBlind" value={bigBlind} onChange={(e) => setBigBlind(e.target.value)}>
            <option value={10}>10</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
            <option value={250}>250</option>
            <option value={500}>500</option>
            <option value={1000}>1000</option>
            <option value={1500}>1500</option>
            <option value={3000}>3000</option>
            <option value={10000}>10000</option>
          </select>
          <br />
        </form>
        <br />
        <button onClick={() => setForm()}>Create</button>
      </div>
      <p role="alert" style={{ textAlign: "center" }}>{error}</p>
      <Link href={"/poker-menu"}>
        <a>
          <button className="backButton">Go back</button>
        </a>
      </Link>
    </div>
  );
}
