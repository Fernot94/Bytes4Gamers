import { useState } from "react";
import { useRouter } from "next/router";
import { api } from "../src/client";
import Link from "next/link";

export default function Login() {
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [userpassword, setUserPassword] = useState("");
  const [loginError, setLoginError] = useState("");
  const router = useRouter();

  const setForm = async () => {
    setLoginError("");
    setUserPassword("");
    try {
      const { token } = await api("/api/login", "POST", { usernameOrEmail, password: userpassword });
      localStorage.setItem("token", token);
      router.push("/home");
    } catch (err) {
      setLoginError(err.message);
    }
  };

  return (
    <div className="signupMain">
      <div className="box">
        <form className="loginRegister" autoComplete="off" onSubmit={(e) => { e.preventDefault(); setForm(); }}>
          <h2>Login</h2>
          <div className="inputBox">
            <input
              type="text"
              aria-label="Username / Email"
              required
              value={usernameOrEmail}
              onChange={(e) => setUsernameOrEmail(e.target.value)}
            />
            <span>Username / Email</span>
            <i></i>
          </div>
          <div className="inputBox">
            <input
              type="password"
              aria-label="Password"
              required
              value={userpassword}
              onChange={(e) => setUserPassword(e.target.value)}
            />
            <span>Password</span>
            <i></i>
          </div>
          <div className="links">
            <Link href="/register">
              <a>Signup</a>
            </Link>
          </div>
          <input
            className="inputLogin"
            type="submit"
            value="Login"
          />
          <p role="alert">{loginError}</p>
        </form>
      </div>
    </div>
  );
}
