import Link from "next/link";
import { useRouter } from "next/router";
import { useEffect } from "react";
import { api, chipsChanged, useUser } from "../client";

const TABS = [["/home", "Home"], ["/rules", "Rules"], ["/how-to-play", "How To Play"], ["/about-us", "About Us"]];

function MenuButton({ href, children }) {
  const { asPath } = useRouter();
  return (
    <Link href={href}>
      <a>
        <button disabled={asPath === href}>{children}</button>
      </a>
    </Link>
  );
}

export default function Menu() {
  const user = useUser();
  const router = useRouter();

  useEffect(() => {
    chipsChanged();
  }, [router.asPath]);

  const handleLogout = async () => {
    await api("/api/logout", "POST").catch(console.error);
    localStorage.removeItem("token");
    chipsChanged();
    router.push("/home");
  };

  const getFreeChips = () => api("/api/chips", "POST").catch(console.error).finally(chipsChanged);

  return (
    <div className="menu">
      <div className="abas">
        {TABS.map(([href, name]) => <MenuButton key={href} href={href}>{name}</MenuButton>)}
      </div>
      {user === null && (
        <div className="auth">
          <MenuButton href="/login">Login</MenuButton>
          <MenuButton href="/register">Register</MenuButton>
        </div>
      )}
      {user && (
        <div className="isLoggedIn">
          <img src="/chips-assets/ficha-gold-As.png" className="playerChipIcon" alt="chips" />
          <button disabled data-testid="chips">Chips: {user.chips}</button>
          {user.chips < 100 && <button onClick={getFreeChips}>Free chips</button>}
          <button disabled>{user.username}</button>
          <button onClick={handleLogout}>Logout</button>
        </div>
      )}
    </div>
  );
}
