import { useEffect, useState } from "react";
import { Box, Paper, Tab, Tabs } from "@mui/material";
import MapOutlinedIcon from "@mui/icons-material/MapOutlined";
import FormatListBulletedOutlinedIcon from "@mui/icons-material/FormatListBulletedOutlined";
import LoginPage from "../features/auth/components/LoginPage";
import MapWithWindyLayer from "../features/map/components/MapWithWindyLayer";
import PortCallsList from "../features/port-calls/components/PortCallsList";
import {
  clearStoredAuth,
  hasValidAuth,
  LOGIN_API_URL,
  storeAuthFromLoginResponse,
} from "../utils/auth";

async function parseJsonResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => hasValidAuth());
  const [activeMainTab, setActiveMainTab] = useState("map");
  const [hasOpenedPortCalls, setHasOpenedPortCalls] = useState(false);

  useEffect(() => {
    if (activeMainTab === "portcalls") {
      setHasOpenedPortCalls(true);
    }
  }, [activeMainTab]);

  const handleLogin = async ({ username, password, rememberMe }) => {
    try {
      const response = await fetch(LOGIN_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          username,
          password,
        }),
      });
      const payload = await parseJsonResponse(response);

      if (!response.ok) {
        return {
          ok: false,
          message:
            payload?.error ||
            payload?.message ||
            `Login failed (${response.status}).`,
        };
      }

      if (!payload?.status || !payload?.token) {
        return {
          ok: false,
          message: payload?.error || "Login response did not include a valid token.",
        };
      }

      try {
        storeAuthFromLoginResponse(payload, { remember: rememberMe });
      } catch (storageError) {
        return {
          ok: false,
          message: storageError?.message || "Unable to store login token.",
        };
      }

      setIsAuthenticated(true);
      return { ok: true };
    } catch {
      clearStoredAuth();
      return {
        ok: false,
        message: "Unable to reach login service.",
      };
    }
  };

  if (!isAuthenticated) {
    return <LoginPage onLogin={handleLogin} />;
  }

  return (
    <Box className="app-shell">
      <Box className="app-content">
        <Box
          sx={{
            height: "100%",
            display: activeMainTab === "map" ? "block" : "none",
          }}
        >
          <MapWithWindyLayer />
        </Box>

        {hasOpenedPortCalls ? (
          <Box
            sx={{
              height: "100%",
              display: activeMainTab === "portcalls" ? "block" : "none",
            }}
          >
            <PortCallsList />
          </Box>
        ) : null}
      </Box>
      <Paper className="app-bottom-tabs" elevation={10}>
        <Tabs
          value={activeMainTab}
          onChange={(_event, nextTab) => setActiveMainTab(nextTab)}
          variant="fullWidth"
          sx={{
            minHeight: 52,
            "& .MuiTabs-indicator": {
              top: 0,
              bottom: "auto",
              height: 3,
            },
          }}
        >
          <Tab
            value="map"
            icon={<MapOutlinedIcon fontSize="small" />}
            iconPosition="start"
            label="Map View"
            sx={{
              minHeight: 52,
              borderTop: "3px solid transparent",
              "&.Mui-selected": {
                borderTopColor: "primary.main",
              },
            }}
          />
          <Tab
            value="portcalls"
            icon={<FormatListBulletedOutlinedIcon fontSize="small" />}
            iconPosition="start"
            label="Port Calls"
            sx={{
              minHeight: 52,
              borderTop: "3px solid transparent",
              "&.Mui-selected": {
                borderTopColor: "primary.main",
              },
            }}
          />
        </Tabs>
      </Paper>
    </Box>
  );
}

export default App;
