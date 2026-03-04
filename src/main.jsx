import React from "react";
import ReactDOM from "react-dom/client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { registerSW } from "virtual:pwa-register";
import App from "./app/App";
import "./app/App.css";

if (import.meta.env.PROD) {
  registerSW({
    immediate: true,
  });
}

if (import.meta.env.DEV && "serviceWorker" in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      registrations.forEach((registration) => registration.unregister());
    })
    .catch(() => {});
}

const theme = createTheme({
  palette: {
    mode: "light",
    primary: {
      main: "#0060a9",
    },
    secondary: {
      main: "#0b4f87",
    },
    background: {
      default: "#eff4fb",
      paper: "#ffffff",
    },
  },
  typography: {
    fontFamily: '"Cairo", "Segoe UI", "Roboto", "Helvetica", "Arial", sans-serif',
  },
});

ReactDOM.createRoot(document.getElementById("root")).render(
  <ThemeProvider theme={theme}>
    <CssBaseline />
    <App />
  </ThemeProvider>,
);
