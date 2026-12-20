import React, { useEffect, useState } from "react";
import App from "./App.jsx";
import { getMe, login, logout, register } from "./api.js";

export default function AuthGate() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    getMe()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setChecking(false));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      let authenticatedUser;

      if (mode === "login") {
        authenticatedUser = await login({
          username: username.trim(),
          password,
        });
      } else {
        authenticatedUser = await register({
          username: username.trim(),
          email: email.trim(),
          password,
        });
      }

      setUser(authenticatedUser);
    } catch (err) {
      setError(err.message || "Unable to authenticate.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      await logout();
    } catch (err) {
      setError(err.message);
    }

    setUser(null);
  }

  if (checking) {
    return <div className="auth-loading">Loading Orbit…</div>;
  }

  if (user) {
    return <App user={user} onLogout={signOut} />;
  }

  return (
    <main className="auth-screen">
      <section className="auth-card orbit-auth-card">
        <div className="auth-brand">
          <span className="brand-mark">
            <span />
          </span>
          <b>
            orbit<span>.</span>
          </b>
        </div>

        <div className="eyebrow">YOUR WORLD, IN ORBIT</div>

        <h1>
          {mode === "login"
            ? "Welcome back"
            : "Create your Orbit account"}
        </h1>

        <p className="auth-subtitle">
          {mode === "login"
            ? "Sign in to continue to your community."
            : "Join your campus and communities on Orbit."}
        </p>

        <form onSubmit={submit}>
          <label>
            Username
            <input
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
            />
          </label>

          {mode === "register" && (
            <label>
              Email
              <input
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </label>
          )}

          <label>
            Password
            <input
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              required
            />
          </label>

          {error && (
            <div className="auth-error" role="alert">
              {error}
            </div>
          )}

          <button
            className="primary-button auth-submit"
            disabled={busy}
          >
            {busy
              ? "Please wait…"
              : mode === "login"
                ? "Log in"
                : "Create account"}
          </button>
        </form>

        <p className="auth-switch">
          {mode === "login"
            ? "New to Orbit?"
            : "Already have an account?"}{" "}
          <button
            type="button"
            onClick={() => {
              setMode(mode === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Create an account" : "Log in"}
          </button>
        </p>

        <small className="auth-note">
          Authentication is handled by the Orbit Django API.
        </small>
      </section>
    </main>
  );
}