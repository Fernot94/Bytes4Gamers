import { useCallback, useEffect, useState } from "react";

// Calls the API as the logged in user. Throws an Error with the server's message if it fails.
export async function api(path, method = "GET", body) {
  const response = await fetch(path, {
    method,
    headers: { "Content-Type": "application/json", token: localStorage.getItem("token") ?? "" },
    body: body && JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok) throw Object.assign(new Error(json.message), { status: response.status, errors: json.errors });
  return json;
}

// Tells the menu to read the chips again
export function chipsChanged() {
  window.dispatchEvent(new Event("chips-changed"));
}

// The logged in user: undefined while loading, null if nobody is logged in
export function useUser() {
  const [user, setUser] = useState();
  const refresh = useCallback(() => {
    if (!localStorage.getItem("token")) return setUser(null);
    api("/api/login")
      .then((r) => setUser(r.user))
      .catch((err) => {
        if (err.status === 401) localStorage.removeItem("token");
        setUser(null);
      });
  }, []);
  useEffect(() => {
    refresh();
    window.addEventListener("chips-changed", refresh);
    return () => window.removeEventListener("chips-changed", refresh);
  }, [refresh]);
  return user;
}

export const cardImage = (card) => (card ? `/cards-assets/${card.value}_of_${card.suit}.png` : "/cards-assets/back-cards.png");
