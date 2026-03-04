export const AUTH_STORAGE_KEY = "koc_marine_auth";
export const LOGIN_API_URL = "https://dev.openware.com.kw/KOC/Marine/api/auth/login";

function decodeJwtPayload(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length < 2) {
      return null;
    }

    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), "=");
    const decoded = window.atob(padded);

    const bytes = Array.from(decoded, (ch) => ch.charCodeAt(0));
    const utf8 = new TextDecoder().decode(new Uint8Array(bytes));
    const payload = JSON.parse(utf8);
    return payload && typeof payload === "object" ? payload : null;
  } catch {
    return null;
  }
}

function resolveExpiresAt(token, expiresInSeconds) {
  const jwtPayload = decodeJwtPayload(token);
  const exp = Number(jwtPayload?.exp);
  if (Number.isFinite(exp) && exp > 0) {
    return exp * 1000;
  }

  if (Number.isFinite(expiresInSeconds) && expiresInSeconds > 0) {
    return Date.now() + expiresInSeconds * 1000;
  }

  return null;
}

function getLocalStorage() {
  try {
    return window?.localStorage || null;
  } catch {
    return null;
  }
}

function getSessionStorage() {
  try {
    return window?.sessionStorage || null;
  } catch {
    return null;
  }
}

function readAuthFromStorage(storage) {
  if (!storage) {
    return null;
  }
  const raw = storage.getItem(AUTH_STORAGE_KEY);
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

export function clearStoredAuth() {
  getLocalStorage()?.removeItem?.(AUTH_STORAGE_KEY);
  getSessionStorage()?.removeItem?.(AUTH_STORAGE_KEY);
}

export function getStoredAuth() {
  const storages = [getLocalStorage(), getSessionStorage()];
  for (const storage of storages) {
    const auth = readAuthFromStorage(storage);
    if (!auth?.token || typeof auth.token !== "string") {
      continue;
    }

    const expiresAt = Number(auth.expiresAt);
    if (Number.isFinite(expiresAt) && Date.now() >= expiresAt) {
      storage?.removeItem?.(AUTH_STORAGE_KEY);
      continue;
    }

    return auth;
  }

  return null;
}

export function hasValidAuth() {
  return Boolean(getStoredAuth()?.token);
}

export function storeAuthFromLoginResponse(payload, options = {}) {
  const token = String(payload?.token || "").trim();
  if (!token) {
    throw new Error("Login response did not include a token.");
  }

  const expiresInSeconds = Number(payload?.expiresIn);
  const expiresAt = resolveExpiresAt(token, expiresInSeconds);

  const auth = {
    token,
    username: String(payload?.username || ""),
    expiresAt,
  };

  clearStoredAuth();
  const remember = Boolean(options?.remember);
  const preferredStorage = remember ? getLocalStorage() : getSessionStorage();
  const fallbackStorage = remember ? getSessionStorage() : getLocalStorage();
  const storage = preferredStorage || fallbackStorage;
  if (!storage) {
    throw new Error("No browser storage is available.");
  }

  storage?.setItem?.(AUTH_STORAGE_KEY, JSON.stringify(auth));
  return auth;
}

function shouldAttachToken(input) {
  try {
    const value = typeof input === "string" ? input : input?.url || "";
    const url = new URL(value, window?.location?.origin || "http://localhost");
    const path = url.pathname.toLowerCase();
    return path.includes("/api/");
  } catch {
    return false;
  }
}

export function withAuthHeaders(headersInit) {
  const headers = new Headers(headersInit || {});
  if (headers.has("Authorization")) {
    return headers;
  }

  const token = getStoredAuth()?.token;
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  return headers;
}

export function authenticatedFetch(input, init = {}) {
  if (!shouldAttachToken(input)) {
    return fetch(input, init);
  }

  return fetch(input, {
    ...init,
    headers: withAuthHeaders(init.headers),
  });
}
