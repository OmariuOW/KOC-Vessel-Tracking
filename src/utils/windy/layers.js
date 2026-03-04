import { CONFIG } from "./bootstrap";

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

function buildSelectionHalo(L, latlng) {
  const outer = L.circleMarker(latlng, {
    pane: "koc-vessel-selection-pane",
    radius: 12,
    color: "#0b0d12",
    weight: 3,
    fillOpacity: 0,
    interactive: false,
  });

  const inner = L.circleMarker(latlng, {
    pane: "koc-vessel-selection-pane",
    radius: 10,
    color: "#29b6f6",
    weight: 2,
    fillOpacity: 0,
    interactive: false,
  });

  return L.layerGroup([outer, inner]);
}

function extractLayerSymbolPreview(layer) {
  const iconElement = layer?._icon;
  if (!iconElement) {
    return null;
  }

  if (iconElement.tagName === "IMG" && iconElement.src) {
    return { type: "img", src: iconElement.src };
  }

  const childImage = iconElement.querySelector?.("img");
  if (childImage?.src) {
    return { type: "img", src: childImage.src };
  }

  const inner = iconElement.innerHTML?.trim?.();
  if (inner) {
    return { type: "html", html: inner };
  }

  return null;
}

function vesselToDetailsPayload(properties, symbolPreview = null, geoPoint = null) {
  return {
    ...properties,
    __symbolPreview: symbolPreview,
    __geo: geoPoint,
    Point: {
      X: properties?.Longitude ?? null,
      Y: properties?.Latitude ?? null,
    },
  };
}

export function addExternalLayers(map, onVesselClick) {
  const { L } = window;
  if (!L?.esri) {
    return {
      layers: [],
      vesselLayer: null,
      selectVessel: null,
      clearSelection: null,
      setLayerVisibility: null,
      getLayerVisibility: null,
      setVesselWhereClause: null,
    };
  }

  // Keep vessel symbols above Windy/weather overlays.
  if (!map.getPane("koc-vessels-pane")) {
    const pane = map.createPane("koc-vessels-pane");
    pane.style.zIndex = "920";
    pane.style.pointerEvents = "auto";
  }
  if (!map.getPane("koc-vessel-selection-pane")) {
    const pane = map.createPane("koc-vessel-selection-pane");
    pane.style.zIndex = "930";
    pane.style.pointerEvents = "none";
  }

  const layers = [];
  const layerRegistry = {
    imagery: null,
    basemap: null,
    vessels: null,
    rigs: null,
    offshore: null,
    nauticalCharts: null,
  };
  let vesselLayer = null;
  let selectedLayer = null;
  let selectedHaloLayer = null;
  let selectVessel = null;

  const registerLayer = (key, layer) => {
    if (!key || !layer) {
      return;
    }
    layerRegistry[key] = layer;
    layers.push(layer);
  };

  const getLayerVisibility = (layerKey) => {
    const layer = layerRegistry[layerKey];
    if (!layer || !map?.hasLayer) {
      return false;
    }
    return map.hasLayer(layer);
  };

  const setLayerVisibility = (layerKey, isVisible) => {
    const layer = layerRegistry[layerKey];
    if (!layer || !map) {
      return false;
    }

    const shouldShow = Boolean(isVisible);
    const currentlyShown = map.hasLayer?.(layer);

    if (shouldShow && !currentlyShown) {
      layer.addTo?.(map);
    } else if (!shouldShow && currentlyShown) {
      map.removeLayer?.(layer);
    }

    return map.hasLayer?.(layer) || false;
  };

  const setVesselWhereClause = (whereClause) => {
    if (!vesselLayer) {
      return false;
    }

    const normalizedWhere =
      typeof whereClause === "string" && whereClause.trim()
        ? whereClause.trim()
        : "1=1";

    try {
      vesselLayer.setWhere?.(normalizedWhere);
      vesselLayer.redraw?.();
      vesselLayer.refresh?.();
      map.invalidateSize?.();
      return true;
    } catch {
      return false;
    }
  };

  const clearSelection = () => {
    if (selectedHaloLayer) {
      map.removeLayer(selectedHaloLayer);
      selectedHaloLayer = null;
    }
    selectedLayer = null;
  };

  const setSelectedLayer = (layer) => {
    if (!layer) {
      clearSelection();
      return;
    }

    if (selectedHaloLayer) {
      map.removeLayer(selectedHaloLayer);
      selectedHaloLayer = null;
    }

    selectedLayer = layer;
    const latlng = layer.getLatLng?.();
    if (latlng) {
      selectedHaloLayer = buildSelectionHalo(L, latlng).addTo(map);
      selectedHaloLayer.bringToFront?.();
    }
    layer.bringToFront?.();
  };

  const notifyVesselClick = (properties, layer = null) => {
    const latlng = layer?.getLatLng?.();
    const geoPoint =
      latlng && Number.isFinite(latlng.lat) && Number.isFinite(latlng.lng)
        ? { lat: latlng.lat, lon: latlng.lng }
        : null;

    onVesselClick?.(
      vesselToDetailsPayload(properties || {}, extractLayerSymbolPreview(layer), geoPoint),
    );
  };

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
    registerLayer("imagery", imagery);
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
    registerLayer("basemap", basemap);
  } catch {
    // ignore
  }

  try {
    vesselLayer = L.esri
      .featureLayer({
        url: CONFIG.vesselsFeatureLayerUrl,
        useCors: true,
        ignoreRenderer: false,
        pane: "koc-vessels-pane",
      })
      .addTo(map);

    if (L.esri?.Renderers?.featureLayer) {
      try {
        L.esri.Renderers.featureLayer(vesselLayer);
      } catch {
        // ignore
      }
    }

    vesselLayer.on("click", (event) => {
      event?.originalEvent?.stopPropagation?.();
      const layer = event?.layer || null;
      setSelectedLayer(layer);
      notifyVesselClick(layer?.feature?.properties || {}, layer);
    });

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
        setSelectedLayer(matchedLayer);
        if (zoomTo) {
          const latlng = matchedLayer.getLatLng?.();
          if (latlng) {
            map.flyTo(latlng, Math.max(map.getZoom(), 9), { duration: 0.7 });
          }
        }
        if (openDetails) {
          notifyVesselClick(matchedLayer?.feature?.properties || {}, matchedLayer);
        }
        return true;
      }

      return false;
    };

    registerLayer("vessels", vesselLayer);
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
    registerLayer("rigs", rigsLayer);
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
    registerLayer("offshore", offshoreLayers);
  } catch {
    // ignore
  }

  try {
    const nauticalChartsLayer = L.tileLayer
      .wms(CONFIG.maritimeWmsUrl, {
        format: "image/png",
        transparent: true,
        opacity: 0.7,
        attribution: "KOC Maritime Charts",
      })
      .addTo(map);
    registerLayer("nauticalCharts", nauticalChartsLayer);
  } catch {
    // ignore
  }

  return {
    layers,
    vesselLayer,
    selectVessel,
    clearSelection,
    setLayerVisibility,
    getLayerVisibility,
    setVesselWhereClause,
  };
}
