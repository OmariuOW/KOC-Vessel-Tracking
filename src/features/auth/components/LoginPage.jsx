import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import kocLogo from "../../../../assets/images/KOC.png";

function LoginPage({ onLogin }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!username.trim() || !password.trim()) {
      setError("Please enter username and password.");
      return;
    }

    setLoading(true);
    try {
      const loginResult = await onLogin?.({
        username: username.trim(),
        password: password.trim(),
        rememberMe,
      });

      if (!loginResult?.ok) {
        setError(loginResult?.message || "Invalid username or password.");
      }
    } catch {
      setError("Unable to complete login. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Box className="login-page">
      <Card className="login-card" elevation={8}>
        <CardContent sx={{ p: 3 }}>
          <Stack spacing={2}>
            <Stack spacing={1} alignItems="center">
              <Box
                component="img"
                src={kocLogo}
                alt="KOC Marine Tracker"
                sx={{
                  width: 120,
                  height: 120,
                  objectFit: "contain",
                }}
              />
              <Typography variant="h5" sx={{ fontWeight: 700 }}>
                KOC Marine Tracker
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: "text.secondary", mt: 0.5 }}
              >
                Sign in to access the main dashboard.
              </Typography>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Uses Marine API authentication.
              </Typography>
            </Stack>

            {error ? <Alert severity="error">{error}</Alert> : null}

            <Box component="form" onSubmit={handleSubmit}>
              <Stack spacing={1.5}>
                <TextField
                  size="small"
                  label="Username"
                  autoComplete="username"
                  value={username}
                  onChange={(event) => setUsername(event.target.value)}
                  disabled={loading}
                  fullWidth
                />
                <TextField
                  size="small"
                  type="password"
                  label="Password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                  fullWidth
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      size="small"
                      checked={rememberMe}
                      onChange={(event) => setRememberMe(event.target.checked)}
                      disabled={loading}
                    />
                  }
                  label="Remember me"
                />
                <Button
                  type="submit"
                  variant="contained"
                  size="small"
                  disabled={loading}
                >
                  {loading ? "Signing in..." : "Login"}
                </Button>
              </Stack>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
}

export default LoginPage;
