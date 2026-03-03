import { useState } from "react";
import LoginPage from "./components/LoginPage";
import MapWithWindyLayer from "./components/MapWithWindyLayer";

const AUTH_STORAGE_KEY = "koc_marine_auth";
const LOGIN_API_URL = "https://dev.openware.com.kw/KOC/Marine/api/auth/login";
const DUMMY_USERNAME = "admin";
const DUMMY_PASSWORD = "admin";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => window.localStorage.getItem(AUTH_STORAGE_KEY) === "1",
  );

  const handleLogin = async ({ username, password }) => {
    if (username === DUMMY_USERNAME && password === DUMMY_PASSWORD) {
      window.localStorage.setItem(AUTH_STORAGE_KEY, "1");
      setIsAuthenticated(true);
      return { ok: true };
    }

    try {
      const url = new URL(LOGIN_API_URL);
      url.searchParams.set("username", username);
      url.searchParams.set("password", password);
      url.searchParams.set("userName", username);

      const response = await fetch(url.toString(), {
        method: "GET",
        credentials: "include",
      });

      if (response.status === 200) {
        window.localStorage.setItem(AUTH_STORAGE_KEY, "1");
        setIsAuthenticated(true);
        return { ok: true };
      }

      return {
        ok: false,
        message: `Login failed (${response.status}).`,
      };
    } catch {
      return {
        ok: false,
        message: "Unable to reach login service.",
      };
    }
  };

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return <MapWithWindyLayer />;
}

export default App;
