import { loadScript, removeScript } from "./domAssets";

export const WINDY_OPTIONS = {
  key: "RMdv93SWQQaF57DVAqshMo22kI545Iia",
  lat: 29.35,
  lon: 48.45,
  zoom: 8,
};

export const CONFIG = {
  offshoreLayersUrl:
    "https://geoportal.kockw.com/itsmrtime/rest/services/OffShore/OffShore/MapServer",
  basemapUrl:
    "https://geoportal.kockw.com/itsgisint/rest/services/Vessel/VesselTracker/MapServer",
  token: "TqZt3k92p4ytGsDdDPMMbc60USyOy-zbPwXxhbhsRPpuAYjOlD0GhyQGV2oYh24-",
  rigsLayerUrl:
    "https://geoportal.kockw.com/itsgisint/rest/services/Rigs/Rigs/MapServer",
  maritimeWmsUrl:
    "https://geoportal.kockw.com/itsmrtime/rest/services/OffShore/OffShore/MapServer/exts/MaritimeChartService/WMSServer",
  vesselsFeatureLayerUrl:
    "https://gis.openware.com.kw/server/rest/services/KOC/Vessel/MapServer/0",
};

export const WINDY_BOOT_URL = "https://api.windy.com/assets/map-forecast/libBoot.js";
export const LEAFLET_JS_URL = "https://embed.windy.com/js/leaflet140_patched_tileLayer.v17.js";
export const LEAFLET_CSS_URL = "https://unpkg.com/leaflet@1.4.0/dist/leaflet.css";
export const LEAFLET_SHAPE_MARKERS_URL =
  "https://unpkg.com/leaflet-shape-markers@1.0.6/dist/leaflet-shape-markers.js";
export const LEAFLET_POLYLINE_DECORATOR_URL =
  "https://unpkg.com/leaflet-polylinedecorator@1.6.0/dist/leaflet.polylineDecorator.js";
export const ESRI_LEAFLET_URL = "https://unpkg.com/esri-leaflet@3.0.12/dist/esri-leaflet.js";
export const ESRI_LEAFLET_RENDERERS_URL =
  "https://unpkg.com/esri-leaflet-renderers@3.0.1/dist/esri-leaflet-renderers.js";
export const VESSEL_REFRESH_INTERVAL_MINUTES = 1;
export const VESSEL_HISTORY_API_URL = "https://dev.openware.com.kw/KOC/Marine/api/vesselhistory";

function resetLeafletGlobals() {
  try {
    window.L = undefined;
  } catch {
    // ignore
  }
  try {
    delete window.windyInit;
  } catch {
    // ignore
  }
  if (window.W) {
    try {
      delete window.W;
    } catch {
      // ignore
    }
  }
}

export function getWindyInitFn() {
  if (typeof window.windyInit === "function") {
    return window.windyInit;
  }
  if (typeof window?.W?.windyInit === "function") {
    return window.W.windyInit;
  }
  return null;
}

export function isLeaflet14() {
  return typeof window?.L?.version === "string" && window.L.version.startsWith("1.4.");
}

export async function ensureLeaflet14() {
  if (isLeaflet14()) {
    return;
  }

  removeScript("leaflet-js-lib");
  removeScript("leaflet-shape-markers-lib");
  removeScript("leaflet-polyline-decorator-lib");
  removeScript("esri-leaflet-lib");
  removeScript("esri-leaflet-renderers-lib");
  removeScript("windy-libboot");
  resetLeafletGlobals();

  await loadScript("leaflet-js-lib", `${LEAFLET_JS_URL}?v=${Date.now()}`);

  if (!isLeaflet14()) {
    throw new Error(
      `Leaflet ${window?.L?.version || "unknown"} loaded, but Windy requires 1.4.x.`,
    );
  }
}

export async function ensureEsriLeaflet() {
  if (window?.L?.esri) {
    return;
  }

  removeScript("esri-leaflet-lib");
  await loadScript("esri-leaflet-lib", `${ESRI_LEAFLET_URL}?v=${Date.now()}`);

  if (!window?.L?.esri) {
    throw new Error("Failed to initialize Esri Leaflet.");
  }
}

export async function ensureLeafletShapeMarkers() {
  if (window?.L?.shapeMarkers || window?.L?.shapeMarker) {
    return;
  }

  removeScript("leaflet-shape-markers-lib");
  await loadScript(
    "leaflet-shape-markers-lib",
    `${LEAFLET_SHAPE_MARKERS_URL}?v=${Date.now()}`,
  );

  if (!window?.L?.shapeMarkers && !window?.L?.shapeMarker) {
    // Some renderer combos may still work without this helper;
    // don't hard-fail map startup.
    // eslint-disable-next-line no-console
    console.warn("Leaflet Shape Markers plugin did not expose expected API.");
  }
}

export async function ensureLeafletPolylineDecorator() {
  if (window?.L?.polylineDecorator && window?.L?.Symbol?.arrowHead) {
    return;
  }

  removeScript("leaflet-polyline-decorator-lib");
  await loadScript(
    "leaflet-polyline-decorator-lib",
    `${LEAFLET_POLYLINE_DECORATOR_URL}?v=${Date.now()}`,
  );

  if (!window?.L?.polylineDecorator || !window?.L?.Symbol?.arrowHead) {
    throw new Error("Failed to initialize Leaflet PolylineDecorator.");
  }
}

export async function ensureEsriLeafletRenderers() {
  if (window?.L?.esri?.Renderers) {
    return;
  }

  removeScript("esri-leaflet-renderers-lib");
  await loadScript(
    "esri-leaflet-renderers-lib",
    `${ESRI_LEAFLET_RENDERERS_URL}?v=${Date.now()}`,
  );

  if (!window?.L?.esri?.Renderers) {
    throw new Error("Failed to initialize Esri Leaflet Renderers.");
  }
}
