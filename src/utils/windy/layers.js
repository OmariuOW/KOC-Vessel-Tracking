import { CONFIG } from "./bootstrap";

const VESSEL_SYMBOL_COLORS = {
  underway: {
    stroke: "#1b5e20",
    fill: "#4caf50",
  },
  stopped: {
    stroke: "#7f0000",
    fill: "#e53935",
  },
  anchoredMoored: {
    stroke: "#e65100",
    fill: "#ffb300",
  },
  unknown: {
    stroke: "#546e7a",
    fill: "#90a4ae",
  },
};

export const VESSEL_LEGEND_ITEMS = [
  { key: "underway", label: "Underway", ...VESSEL_SYMBOL_COLORS.underway },
  { key: "stopped", label: "Stopped", ...VESSEL_SYMBOL_COLORS.stopped },
  { key: "anchoredMoored", label: "Anchored / Moored", ...VESSEL_SYMBOL_COLORS.anchoredMoored },
  { key: "unknown", label: "Unknown / Other", ...VESSEL_SYMBOL_COLORS.unknown },
];

function normalizeAngle(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) {
    return null;
  }
  const normalized = numeric % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

function getCourseAngle(properties) {
  const course = normalizeAngle(properties?.Course);
  if (course !== null) {
    return course;
  }

  const heading = normalizeAngle(properties?.Heading);
  if (heading !== null && heading <= 360) {
    return heading;
  }

  return 0;
}

function getVesselSymbol(properties) {
  const speedSymbology = String(properties?.SpeedSymbology || "").toLowerCase();
  const navstat = Number(properties?.Navstat || 0);

  // Vessel Finder-style palette:
  // Underway -> green, Stopped -> red, anchored/moored -> amber.
  let strokeColor = VESSEL_SYMBOL_COLORS.unknown.stroke;
  let fillColor = VESSEL_SYMBOL_COLORS.unknown.fill;
  let size = 18;

  if (speedSymbology === "underway") {
    strokeColor = VESSEL_SYMBOL_COLORS.underway.stroke;
    fillColor = VESSEL_SYMBOL_COLORS.underway.fill;
    size = 20;
  } else if (speedSymbology === "stopped") {
    strokeColor = VESSEL_SYMBOL_COLORS.stopped.stroke;
    fillColor = VESSEL_SYMBOL_COLORS.stopped.fill;
  }

  // Fallbacks when SpeedSymbology is missing.
  if (!speedSymbology && (navstat === 1 || navstat === 5)) {
    strokeColor = VESSEL_SYMBOL_COLORS.anchoredMoored.stroke;
    fillColor = VESSEL_SYMBOL_COLORS.anchoredMoored.fill;
  }

  return { strokeColor, fillColor, size };
}

function buildArrowMarker(L, latlng, properties, selected = false) {
  const angle = getCourseAngle(properties);
  const { strokeColor, fillColor, size } = getVesselSymbol(properties);
  const markerSize = selected ? size + 8 : size;
  const halo = selected
    ? `
      <circle cx="12" cy="12" r="10.6" fill="none" stroke="#0b0d12" stroke-width="3.2" />
      <circle cx="12" cy="12" r="10.2" fill="none" stroke="#29b6f6" stroke-width="2.2" />
    `
    : "";

  const html = `
    <svg
      width="${markerSize}"
      height="${markerSize}"
      viewBox="0 0 24 24"
      style="display:block; transform: rotate(${angle}deg); transform-origin: 50% 50%;"
    >
      ${halo}
      <polygon
        points="12,2 22,22 12,17 2,22"
        fill="${fillColor}"
        stroke="${strokeColor}"
        stroke-width="1.5"
      />
    </svg>
  `;

  return L.marker(latlng, {
    icon: L.divIcon({
      className: "",
      html,
      iconSize: [markerSize, markerSize],
      iconAnchor: [markerSize / 2, markerSize / 2],
    }),
  });
}

function setLayerSelectionState(L, layer, selected) {
  if (!layer) {
    return;
  }
  const properties = layer?.feature?.properties || {};
  layer.setIcon(buildArrowMarker(L, layer.getLatLng(), properties, selected).options.icon);
  layer.setZIndexOffset(selected ? 1000 : 0);
}

function numericOrNull(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeProperties(properties) {
  if (!properties) {
    return {};
  }
  return {
    ...properties,
    __objectId:
      numericOrNull(properties.OBJECTID) ??
      numericOrNull(properties.ObjectId) ??
      numericOrNull(properties.ObjectID) ??
      numericOrNull(properties.Id),
    __mmsi: numericOrNull(properties.Mmsi),
    __imo: numericOrNull(properties.Imo),
    __name: String(properties.Name || "").trim().toUpperCase(),
  };
}

function isSameVessel(left, right) {
  const a = normalizeProperties(left);
  const b = normalizeProperties(right);

  if (a.__mmsi && b.__mmsi) {
    return a.__mmsi === b.__mmsi;
  }
  if (a.__imo && b.__imo) {
    return a.__imo === b.__imo;
  }
  if (a.__objectId && b.__objectId) {
    return a.__objectId === b.__objectId;
  }
  if (a.__name && b.__name) {
    return a.__name === b.__name;
  }

  return false;
}

export function addExternalLayers(map, onVesselClick) {
  const { L } = window;
  if (!L?.esri) {
    return { layers: [], vesselLayer: null, selectVessel: null };
  }

  const layers = [];
  let vesselLayer = null;
  let selectedLayer = null;
  let selectVessel = null;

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
        pointToLayer: (feature, latlng) =>
          buildArrowMarker(L, latlng, feature?.properties || {}),
      })
      .addTo(map);

    const selectLayer = (layer) => {
      if (!layer) {
        return;
      }
      if (selectedLayer && selectedLayer !== layer) {
        setLayerSelectionState(L, selectedLayer, false);
      }
      selectedLayer = layer;
      setLayerSelectionState(L, selectedLayer, true);
    };

    const notifyVesselClick = (properties) => {
      onVesselClick?.({
        ...properties,
        Point: {
          X: properties.Longitude ?? null,
          Y: properties.Latitude ?? null,
        },
      });
    };

    selectVessel = (candidate, options = {}) => {
      const { openDetails = true, zoomTo = true } = options;
      let matchedLayer = null;

      if (vesselLayer?.eachFeature) {
        vesselLayer.eachFeature((featureLayer) => {
          if (matchedLayer) {
            return;
          }
          if (isSameVessel(featureLayer?.feature?.properties || {}, candidate || {})) {
            matchedLayer = featureLayer;
          }
        });
      }

      if (matchedLayer) {
        selectLayer(matchedLayer);
        if (zoomTo) {
          const latLng = matchedLayer.getLatLng?.();
          if (latLng) {
            map.flyTo(latLng, Math.max(map.getZoom(), 9), { duration: 0.7 });
          }
        }
        if (openDetails) {
          notifyVesselClick(matchedLayer?.feature?.properties || {});
        }
        return true;
      }

      if (openDetails && candidate) {
        notifyVesselClick(candidate);
      }
      return false;
    };

    vesselLayer.on("click", (event) => {
      event?.originalEvent?.stopPropagation?.();
      selectLayer(event?.layer || null);
      const properties = event?.layer?.feature?.properties || {};
      notifyVesselClick(properties);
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

  return { layers, vesselLayer, selectVessel };
}
