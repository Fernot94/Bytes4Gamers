import { useState } from "react";
import { useRouter } from "next/router";
import { api } from "../src/client";

export default function SignUp() {

  const [username, setUserName] = useState("");
  const [email, setUserEmail] = useState("");
  const [userpassword, setUserPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [terms, setTerms] = useState(false);
  const [communication, setCommunication] = useState(false);
  const [registerErrors, setRegisterErrors] = useState([]);
  const router = useRouter();


  const setForm = async () => {
    setRegisterErrors([]);
    try {
      await api("/api/signup", "POST", { username, email, password: userpassword, passwordConfirmation, acceptsTerms: terms, acceptsCommunications: communication });
      const { token } = await api("/api/login", "POST", { usernameOrEmail: username, password: userpassword });
      localStorage.setItem("token", token);
      router.push("/home");
    } catch (err) {
      setRegisterErrors(err.errors ? Object.values(err.errors) : [err.message]);
    }
  };

  return (
    <div className="signupMain">
      <div className="box registerBox">
        <form className="loginRegister" autoComplete="off" onSubmit={(e) => { e.preventDefault(); setForm(); }}>
          <h2>Create an Account</h2>
          <div className="inputBox">
            <input
              type="text"
              aria-label="Username"
              required
              value={username}
              onChange={(e) => setUserName(e.target.value)}
            />
            <span>Username</span>
            <i></i>
          </div>
          <div className="inputBox">
            <input
              type="text"
              aria-label="Email"
              required
              value={email}
              onChange={(e) => setUserEmail(e.target.value)}
            />
            <span>Email</span>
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
          <div className="inputBox">
            <input
              type="password"
              aria-label="Confirm Password"
              required
              value={passwordConfirmation}
              onChange={(e) => setPasswordConfirmation(e.target.value)}
            />
            <span>Confirm Password</span>
            <i></i>
          </div>
          <label className="checkLine">
            <input type="checkbox" onChange={(e) => setTerms(e.target.checked)} /> I accept the terms of Bytes4Gamers.
          </label>
          <label className="checkLine">
            <input type="checkbox" onChange={(e) => setCommunication(e.target.checked)} /> I want to receive publicity by email from Bytes4Gamers.
          </label>
          <input className="inputLogin" value="Register" type="submit" />
          <div role="alert">{registerErrors.map((e) => <p className="formError" key={e}>{e}</p>)}</div>
        </form>
      </div>
    </div>
  );
}
