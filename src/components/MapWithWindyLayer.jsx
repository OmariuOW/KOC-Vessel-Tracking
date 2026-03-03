import { useEffect, useRef, useState } from "react";
import {
  Alert,
  Box,
  Divider,
  Drawer,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";

const WINDY_OPTIONS = {
  key: "RMdv93SWQQaF57DVAqshMo22kI545Iia",
  lat: 29.018906,
  lon: 48.203585,
  zoom: 10,
};

const CONFIG = {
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
    "https://services1.arcgis.com/TTvncVdUSWQb0dKy/ArcGIS/rest/services/Vessel/FeatureServer/0",
};

const WINDY_BOOT_URL = "https://api.windy.com/assets/map-forecast/libBoot.js";
const LEAFLET_JS_URL = "https://embed.windy.com/js/leaflet140_patched_tileLayer.v17.js";
const LEAFLET_CSS_URL = "https://unpkg.com/leaflet@1.4.0/dist/leaflet.css";
const ESRI_LEAFLET_URL = "https://unpkg.com/esri-leaflet@3.0.12/dist/esri-leaflet.js";

function loadScript(id, src) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.dataset.loaded === "true") {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error(`Failed to load ${src}`)), {
        once: true,
      });
      return;
    }

    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.async = true;
    script.onload = () => {
      script.dataset.loaded = "true";
      resolve();
    };
    script.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(script);
  });
}

function removeScript(id) {
  const existing = document.getElementById(id);
  if (existing) {
    existing.remove();
  }
}

function loadStylesheet(id, href) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing) {
      resolve();
      return;
    }

    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = href;
    link.onload = () => resolve();
    link.onerror = () => reject(new Error(`Failed to load ${href}`));
    document.head.appendChild(link);
  });
}

function getWindyInitFn() {
  if (typeof window.windyInit === "function") {
    return window.windyInit;
  }
  if (typeof window?.W?.windyInit === "function") {
    return window.W.windyInit;
  }
  return null;
}

function isLeaflet14() {
  return typeof window?.L?.version === "string" && window.L.version.startsWith("1.4.");
}

async function ensureLeaflet14() {
  if (isLeaflet14()) {
    return;
  }

  removeScript("leaflet-js-lib");
  await loadScript("leaflet-js-lib", `${LEAFLET_JS_URL}?v=${Date.now()}`);

  if (!isLeaflet14()) {
    throw new Error(
      `Leaflet ${window?.L?.version || "unknown"} loaded, but Windy requires 1.4.x.`,
    );
  }
}

function formatTimestamp(timestamp) {
  const value = Number(timestamp);
  if (!Number.isFinite(value) || value <= 0) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

function addExternalLayers(map, onVesselClick) {
  const { L } = window;
  if (!L?.esri) {
    return { layers: [], vesselLayer: null };
  }

  const layers = [];
  let vesselLayer = null;

  try {
    L.esri.Support.cors = true;
  } catch {
    // ignore
  }

  try {
    const imagery = L.esri.basemapLayer("Imagery", {
      opacity: 0.9,
      maxZoom: 19,
    }).addTo(map);
    layers.push(imagery);
  } catch {
    // ignore
  }

  try {
    const basemap = L.esri
      .dynamicMapLayer({
        url: CONFIG.basemapUrl,
        opacity: 0.8,
        token: CONFIG.token,
        layers: [24, 26],
      })
      .addTo(map);
    layers.push(basemap);
  } catch {
    // ignore
  }

  try {
    vesselLayer = L.esri
      .featureLayer({
        url: CONFIG.vesselsFeatureLayerUrl,
        useCors: true,
        pointToLayer: (_feature, latlng) =>
          L.circleMarker(latlng, {
            radius: 6,
            weight: 1,
            color: "#d8f7ff",
            fillColor: "#00bcd4",
            fillOpacity: 0.9,
          }),
      })
      .addTo(map);

    vesselLayer.on("click", (event) => {
      event?.originalEvent?.stopPropagation?.();
      const properties = event?.layer?.feature?.properties || {};
      onVesselClick?.({
        ...properties,
        Point: {
          X: properties.Longitude ?? null,
          Y: properties.Latitude ?? null,
        },
      });
    });

    layers.push(vesselLayer);
  } catch {
    // ignore
  }

  try {
    const rigsLayer = L.esri
      .dynamicMapLayer({
        url: CONFIG.rigsLayerUrl,
        opacity: 0.8,
        token: CONFIG.token,
        layers: [0],
      })
      .addTo(map);
    layers.push(rigsLayer);
  } catch {
    // ignore
  }

  try {
    const offshoreLayers = L.esri
      .dynamicMapLayer({
        url: CONFIG.offshoreLayersUrl,
        opacity: 0.8,
        layers: [0, 1, 2],
      })
      .addTo(map);
    layers.push(offshoreLayers);
  } catch {
    // ignore
  }

  try {
    const maritimeLayer = L.tileLayer
      .wms(CONFIG.maritimeWmsUrl, {
        format: "image/png",
        transparent: true,
        opacity: 0.7,
      })
      .addTo(map);
    layers.push(maritimeLayer);
  } catch {
    // ignore
  }

  return { layers, vesselLayer };
}

function MapWithWindyLayer() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const windyContainerRef = useRef(null);
  const [error, setError] = useState("");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedVessel, setSelectedVessel] = useState(null);

  const vesselFields = [
    "Id",
    "Mmsi",
    "Timestamp",
    "Latitude",
    "Longitude",
    "Course",
    "Heading",
    "Navstat",
    "Imo",
    "Name",
    "Callsign",
    "Type",
    "Draught",
    "Destination",
    "EtaAis",
    "Eta",
    "Src",
    "Zone",
    "Eca",
    "CreatedOn",
    "LocationCode",
    "IsKOC",
    "Speed",
    "SpeedSymbology",
  ];

  useEffect(() => {
    let isCancelled = false;
    let mapInstance = null;
    let clickHandler = null;
    let cleanupLayers = [];
    let vesselRefreshTimer = null;

    const init = async () => {
      try {
        setError("");
        await loadStylesheet("leaflet-css-lib", LEAFLET_CSS_URL);
        await ensureLeaflet14();
        await loadScript("windy-libboot", `${WINDY_BOOT_URL}?v=${Date.now()}`);
        await loadScript("esri-leaflet-lib", ESRI_LEAFLET_URL);

        if (isCancelled) {
          return;
        }

        const windyInit = getWindyInitFn();
        if (!windyInit) {
          throw new Error("Windy SDK loaded but windyInit is unavailable.");
        }

        windyInit(WINDY_OPTIONS, (windyAPI) => {
          if (isCancelled) {
            return;
          }

          const map = windyAPI?.map;
          const store = windyAPI?.store;
          const picker = windyAPI?.picker;
          const broadcast = windyAPI?.broadcast;

          if (!map) {
            setError("Windy map initialization failed.");
            return;
          }

          mapInstance = map;
          map.options.minZoom = 1;
          map.options.maxZoom = 20;
          map.options.zoomControl = true;

          try {
            windyAPI?.overlays?.wind?.setMetric?.("km/h");
            windyAPI?.overlays?.rain?.setMetric?.("mm");
            store?.set?.("overlay", "wind");
          } catch {
            // ignore
          }

          const externalLayers = addExternalLayers(map, (vessel) => {
            setSelectedVessel(vessel);
            setDrawerOpen(true);
          });
          cleanupLayers = externalLayers.layers;

          if (externalLayers.vesselLayer?.refresh) {
            vesselRefreshTimer = setInterval(() => {
              externalLayers.vesselLayer.refresh();
            }, 60 * 1000);
          }

          if (broadcast?.once && picker?.open) {
            broadcast.once("redrawFinished", () => {
              if (!isCancelled) {
                picker.open({ lat: WINDY_OPTIONS.lat, lon: WINDY_OPTIONS.lon });
              }
            });
          }

          clickHandler = (event) => {
            if (picker?.open) {
              picker.open({ lat: event.latlng.lat, lon: event.latlng.lng });
            }
          };
          map.on("click", clickHandler);

          setTimeout(() => {
            if (!isCancelled && mapInstance?.invalidateSize) {
              mapInstance.invalidateSize();
            }
          }, 0);
        });
      } catch (initError) {
        if (!isCancelled) {
          setError(initError.message || "Unable to initialize Windy map.");
        }
      }
    };

    init();

    return () => {
      isCancelled = true;
      if (mapInstance && clickHandler) {
        mapInstance.off("click", clickHandler);
      }
      if (vesselRefreshTimer) {
        clearInterval(vesselRefreshTimer);
      }
      cleanupLayers.forEach((layer) => {
        try {
          mapInstance?.removeLayer?.(layer);
        } catch {
          // ignore
        }
      });
      if (windyContainerRef.current) {
        windyContainerRef.current.innerHTML = "";
      }
    };
  }, []);

  return (
    <Box className="windy-map-wrapper">
      {error ? (
        <Alert severity="warning" sx={{ position: "absolute", zIndex: 2, m: 2 }}>
          {error}
        </Alert>
      ) : null}
      <div id="windy" className="windy-map-canvas" ref={windyContainerRef} />

      <Drawer
        anchor={isMobile ? "bottom" : "right"}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        PaperProps={{
          sx: isMobile
            ? { height: "58vh", borderTopLeftRadius: 12, borderTopRightRadius: 12 }
            : { width: 420 },
        }}
      >
        <Box sx={{ p: 2, overflowY: "auto", height: "100%" }}>
          <Typography variant="h6">Vessel Details</Typography>
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
            Click another vessel to update.
          </Typography>
          <Divider sx={{ mb: 2 }} />

          {selectedVessel ? (
            <Stack spacing={1}>
              {vesselFields.map((field) => {
                let value = selectedVessel[field];
                if (field === "Timestamp" || field === "CreatedOn") {
                  value = formatTimestamp(value);
                }
                if (value === null || value === undefined || value === "") {
                  value = "-";
                }
                return (
                  <Typography key={field} variant="body2">
                    <strong>{field}:</strong> {String(value)}
                  </Typography>
                );
              })}
              <Divider sx={{ my: 1 }} />
              <Typography variant="body2">
                <strong>Point X:</strong>{" "}
                {selectedVessel?.Point?.X !== null && selectedVessel?.Point?.X !== undefined
                  ? String(selectedVessel.Point.X)
                  : "-"}
              </Typography>
              <Typography variant="body2">
                <strong>Point Y:</strong>{" "}
                {selectedVessel?.Point?.Y !== null && selectedVessel?.Point?.Y !== undefined
                  ? String(selectedVessel.Point.Y)
                  : "-"}
              </Typography>
            </Stack>
          ) : (
            <Typography variant="body2">No vessel selected.</Typography>
          )}
        </Box>
      </Drawer>
    </Box>
  );
}

export default MapWithWindyLayer;
