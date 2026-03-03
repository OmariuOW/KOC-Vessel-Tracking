import { useState } from "react";
import LoginPage from "./components/LoginPage";
import MapWithWindyLayer from "./components/MapWithWindyLayer";

const AUTH_STORAGE_KEY = "vt_auth";

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(
    () => window.localStorage.getItem(AUTH_STORAGE_KEY) === "1",
  );

  const handleLogin = () => {
    window.localStorage.setItem(AUTH_STORAGE_KEY, "1");
    setIsAuthenticated(true);
    return true;
  };

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return <MapWithWindyLayer />;
}

export default App;
