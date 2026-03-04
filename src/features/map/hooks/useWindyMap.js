import { useCallback, useEffect, useRef, useState } from "react";
import {
  CONFIG,
  LEAFLET_CSS_URL,
  VESSEL_HISTORY_API_URL,
  VESSEL_REFRESH_INTERVAL_MINUTES,
  WINDY_BOOT_URL,
  WINDY_OPTIONS,
  ensureEsriLeaflet,
  ensureEsriLeafletRenderers,
  ensureLeafletPolylineDecorator,
  ensureLeafletShapeMarkers,
  ensureLeaflet14,
  getWindyInitFn,
} from "../../../utils/windy/bootstrap";
import { loadScript, loadStylesheet } from "../../../utils/windy/domAssets";
import { addExternalLayers } from "../../../utils/windy/layers";
import { authenticatedFetch } from "../../../utils/auth";

const SEARCH_BAR_TOP_OFFSET_PX = 12;
const SEARCH_BAR_HEIGHT_PX = 48;
const SEARCH_BAR_EXTRA_CLEARANCE_PX = 70;
const MIN_VISIBLE_TOP_PX = 80;
const MIN_VISIBLE_BOTTOM_PX = 120;
const HISTORY_BOTTOM_PADDING_RATIO = 0.3;

function getHistoryPointLat(point) {
  return Number(point?.lat ?? point?.Lat);
}

function getHistoryPointLon(point) {
  return Number(point?.lon ?? point?.Lon);
}

function getHistoryPointTimestamp(point) {
  return point?.timestamp ?? point?.Timestamp ?? null;
}

function toEpochMillis(value) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numericValue = Number(value);
  if (Number.isFinite(numericValue)) {
    return numericValue > 1e12 ? numericValue : numericValue * 1000;
  }

  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

function formatHistoryTimestamp(value) {
  const epoch = toEpochMillis(value);
  if (epoch === null) {
    return null;
  }
  return new Date(epoch).toLocaleString();
}

function getVesselPoint(vessel) {
  const lat = Number(vessel?.__point?.lat ?? vessel?.Latitude ?? vessel?.Point?.Y);
  const lon = Number(vessel?.__point?.lon ?? vessel?.Longitude ?? vessel?.Point?.X);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return null;
  }
  return { lat, lon };
}

function flyToWithTopOffset(map, lat, lon, zoom, options = {}) {
  const size = map?.getSize?.();
  if (!size || !Number.isFinite(size.y)) {
    map?.flyTo?.([lat, lon], zoom, options);
    return;
  }

  const desiredY = Math.min(
    Math.max(
      SEARCH_BAR_TOP_OFFSET_PX + SEARCH_BAR_HEIGHT_PX + SEARCH_BAR_EXTRA_CLEARANCE_PX,
      MIN_VISIBLE_TOP_PX,
    ),
    Math.max(size.y - MIN_VISIBLE_BOTTOM_PX, MIN_VISIBLE_TOP_PX),
  );

  const centerOffsetY = size.y / 2 - desiredY;
  const vesselPoint = map.project([lat, lon], zoom);
  const targetCenterPoint = vesselPoint.add([0, centerOffsetY]);
  const targetCenter = map.unproject(targetCenterPoint, zoom);
  map.flyTo(targetCenter, zoom, options);
}

function useWindyMap(containerRef, onVesselClick) {
  const [error, setError] = useState("");
  const [isMapReady, setIsMapReady] = useState(false);
  const mapRef = useRef(null);
  const historyLayerGroupRef = useRef(null);
  const historyRequestSeqRef = useRef(0);
  const historyAbortControllerRef = useRef(null);
  const selectVesselRef = useRef(null);
  const clearVesselSelectionRef = useRef(null);
  const searchPinLayerRef = useRef(null);
  const setLayerVisibilityRef = useRef(null);
  const getLayerVisibilityRef = useRef(null);
  const pendingLayerVisibilityRef = useRef({});
  const setVesselWhereClauseRef = useRef(null);
  const pendingVesselWhereClauseRef = useRef("1=1");

  const clearSearchPin = useCallback(() => {
    if (!searchPinLayerRef.current) {
      return;
    }
    try {
      mapRef.current?.removeLayer?.(searchPinLayerRef.current);
    } catch {
      // ignore
    }
    searchPinLayerRef.current = null;
  }, []);

  const placeSearchPin = useCallback(
    (lat, lon) => {
      const map = mapRef.current;
      const L = window?.L;
      if (!map || !L || !Number.isFinite(lat) || !Number.isFinite(lon)) {
        return;
      }

      clearSearchPin();

      const hasSelectionPane = !!map.getPane?.("koc-vessel-selection-pane");
      const marker = L.circleMarker([lat, lon], {
        ...(hasSelectionPane ? { pane: "koc-vessel-selection-pane" } : {}),
        radius: 9,
        color: "#0b0d12",
        weight: 3,
        fillColor: "#29b6f6",
        fillOpacity: 0.9,
      }).addTo(map);
      marker.bringToFront?.();
      searchPinLayerRef.current = marker;
    },
    [clearSearchPin],
  );

  const clearVesselHistory = useCallback(() => {
    historyRequestSeqRef.current += 1;
    historyAbortControllerRef.current?.abort?.();
    historyAbortControllerRef.current = null;
    historyLayerGroupRef.current?.clearLayers?.();
  }, []);

  const drawVesselHistory = useCallback((historyPoints) => {
    const L = window?.L;
    const map = mapRef.current;
    if (!L || !map) {
      return { count: 0 };
    }

    if (!historyLayerGroupRef.current) {
      historyLayerGroupRef.current = L.layerGroup().addTo(map);
    }
    const historyGroup = historyLayerGroupRef.current;
    historyGroup.clearLayers();

    const orderedPoints = [...(historyPoints || [])]
      .filter((point) => {
        const lat = getHistoryPointLat(point);
        const lon = getHistoryPointLon(point);
        return Number.isFinite(lat) && Number.isFinite(lon);
      })
      .map((point, index) => ({
        point,
        index,
        epoch: toEpochMillis(getHistoryPointTimestamp(point)),
      }))
      .sort((a, b) => {
        if (a.epoch === null && b.epoch === null) {
          return a.index - b.index;
        }
        if (a.epoch === null) {
          return 1;
        }
        if (b.epoch === null) {
          return -1;
        }
        return a.epoch - b.epoch;
      });

    const orderedHistoryPoints = orderedPoints.map((entry) => entry.point);
    const latlngs = orderedHistoryPoints.map((point) => [
      getHistoryPointLat(point),
      getHistoryPointLon(point),
    ]);

    if (latlngs.length === 0) {
      return { count: 0 };
    }

    let path = null;
    if (latlngs.length > 1) {
      // Draw a strong, readable track line above windy overlays.
      L.polyline(latlngs, {
        color: "#002b36",
        weight: 7,
        opacity: 0.35,
      }).addTo(historyGroup);

      path = L.polyline(latlngs, {
        color: "#00e5ff",
        weight: 4,
        opacity: 0.95,
        lineJoin: "round",
      }).addTo(historyGroup);
      path.bringToFront?.();

      if (L.polylineDecorator && L.Symbol?.arrowHead) {
        const masterTrail = L.polyline([...latlngs].reverse(), {
          opacity: 0,
          weight: 0,
          interactive: false,
        }).addTo(historyGroup);
        const historyDecorator = L.polylineDecorator(masterTrail, {
          patterns: [
            {
              offset: 25,
              repeat: 50,
              symbol: L.Symbol.arrowHead({
                pixelSize: 8,
                pathOptions: {
                  color: "#000",
                  fillOpacity: 1,
                  weight: 2,
                },
              }),
            },
          ],
        }).addTo(historyGroup);
        historyDecorator.bringToFront?.();
      }
    }

    const firstPoint = orderedHistoryPoints[0];
    const lastPoint = orderedHistoryPoints[orderedHistoryPoints.length - 1];

    const startTimestampRaw = getHistoryPointTimestamp(firstPoint);
    const endTimestampRaw = getHistoryPointTimestamp(lastPoint);

    const startTimestamp = formatHistoryTimestamp(startTimestampRaw) || "Start";
    const endTimestamp = formatHistoryTimestamp(endTimestampRaw) || "End";

    L.circleMarker(latlngs[0], {
      radius: 7,
      color: "#2e7d32",
      fillColor: "#66bb6a",
      fillOpacity: 1,
      weight: 2,
    })
      .bindTooltip(`Start: ${startTimestamp}`, { direction: "top" })
      .addTo(historyGroup);

    L.circleMarker(latlngs[latlngs.length - 1], {
      radius: 7,
      color: "#b71c1c",
      fillColor: "#ef5350",
      fillOpacity: 1,
      weight: 2,
    })
      .bindTooltip(`End: ${endTimestamp}`, { direction: "top" })
      .addTo(historyGroup);

    const bounds = (path || L.polyline(latlngs)).getBounds();
    if (bounds?.isValid?.()) {
      const size = map.getSize?.();
      const bottomPadding = Number.isFinite(size?.y)
        ? Math.max(140, Math.round(size.y * HISTORY_BOTTOM_PADDING_RATIO))
        : 180;
      const topPadding = SEARCH_BAR_TOP_OFFSET_PX + SEARCH_BAR_HEIGHT_PX + SEARCH_BAR_EXTRA_CLEARANCE_PX;
      map.fitBounds(bounds, {
        paddingTopLeft: [30, topPadding],
        paddingBottomRight: [30, bottomPadding],
      });
    }

    return { count: latlngs.length };
  }, []);

  const loadVesselHistory = useCallback(
    async ({ mmsi, from, to }) => {
      if (!mmsi) {
        throw new Error("Please select a vessel with MMSI.");
      }
      if (!from || !to) {
        throw new Error("Please select both from and to dates.");
      }

      const url = new URL(VESSEL_HISTORY_API_URL);
      url.searchParams.set("mmsi", String(mmsi));
      url.searchParams.set("from", from);
      url.searchParams.set("to", to);

      historyAbortControllerRef.current?.abort?.();
      const controller = new AbortController();
      historyAbortControllerRef.current = controller;
      const requestSeq = historyRequestSeqRef.current + 1;
      historyRequestSeqRef.current = requestSeq;

      try {
        const response = await authenticatedFetch(url.toString(), {
          signal: controller.signal,
        });
        if (!response.ok) {
          throw new Error(`History request failed (${response.status}).`);
        }

        const payload = await response.json();
        if (!Array.isArray(payload)) {
          throw new Error("Unexpected history response format.");
        }

        if (requestSeq !== historyRequestSeqRef.current) {
          return { count: 0, stale: true };
        }

        return drawVesselHistory(payload);
      } catch (requestError) {
        if (requestError?.name === "AbortError") {
          return { count: 0, aborted: true };
        }
        throw requestError;
      }
    },
    [drawVesselHistory],
  );

  const searchVessels = useCallback(async (queryText) => {
    const term = String(queryText || "").trim();
    if (term.length < 2) {
      return [];
    }

    const escaped = term.replace(/'/g, "''");
    const numeric = /^\d+(\.\d+)?$/.test(term);
    const whereParts = [`UPPER(Name) LIKE '%${escaped.toUpperCase()}%'`];

    if (numeric) {
      whereParts.push(`Mmsi = ${escaped}`);
      whereParts.push(`Imo = ${escaped}`);
    }

    const url = new URL(`${CONFIG.vesselsFeatureLayerUrl}/query`);
    url.searchParams.set("f", "json");
    url.searchParams.set("where", whereParts.join(" OR "));
    url.searchParams.set(
      "outFields",
      "OBJECTID,Name,Mmsi,Imo,Timestamp,CreatedOn,Course,Heading,Navstat,Type,Destination,Eta,Src,Zone,Draught,Speed,SpeedSymbology,Callsign,Latitude,Longitude,LocationCode,Eca,IsKOC",
    );
    url.searchParams.set("orderByFields", "Timestamp DESC");
    url.searchParams.set("returnGeometry", "true");
    url.searchParams.set("outSR", "4326");
    url.searchParams.set("resultRecordCount", "20");

    const response = await authenticatedFetch(url.toString());
    if (!response.ok) {
      throw new Error(`Search request failed (${response.status}).`);
    }

    const payload = await response.json();
    const features = Array.isArray(payload?.features) ? payload.features : [];
    const unique = new Set();
    const options = [];

    for (const feature of features) {
      const attributes = feature?.attributes || {};
      const geometry = feature?.geometry || null;
      const key =
        attributes?.Mmsi ||
        attributes?.Imo ||
        attributes?.OBJECTID ||
        `${attributes?.Name || "vessel"}-${geometry?.x || "x"}-${geometry?.y || "y"}`;
      if (unique.has(key)) {
        continue;
      }
      unique.add(key);

      const lon = Number(geometry?.x);
      const lat = Number(geometry?.y);
      const point = Number.isFinite(lon) && Number.isFinite(lat) ? { lat, lon } : null;

      options.push({
        ...attributes,
        __point: point,
      });
    }

    return options;
  }, []);

  const focusVessel = useCallback(
    (vessel) => {
      if (!vessel) {
        return;
      }

      const map = mapRef.current;
      const vesselPoint = getVesselPoint(vessel);
      const selected = selectVesselRef.current?.(vessel, { openDetails: true, zoomTo: true });
      if (selected) {
        clearSearchPin();
        if (map && vesselPoint) {
          flyToWithTopOffset(
            map,
            vesselPoint.lat,
            vesselPoint.lon,
            Math.max(map.getZoom(), 9),
            { duration: 0.7 },
          );
        }
        return;
      }

      if (map && vesselPoint) {
        placeSearchPin(vesselPoint.lat, vesselPoint.lon);
        flyToWithTopOffset(
          map,
          vesselPoint.lat,
          vesselPoint.lon,
          Math.max(map.getZoom(), 9),
          { duration: 0.7 },
        );
      }

      onVesselClick?.({
        ...vessel,
        Point: {
          X: vessel?.Longitude ?? null,
          Y: vessel?.Latitude ?? null,
        },
      });
    },
    [clearSearchPin, onVesselClick, placeSearchPin],
  );

  const clearVesselSelection = useCallback(() => {
    clearVesselSelectionRef.current?.();
    clearSearchPin();
  }, [clearSearchPin]);

  const setExternalLayerVisibility = useCallback((layerKey, isVisible) => {
    if (!layerKey) {
      return false;
    }
    pendingLayerVisibilityRef.current[layerKey] = Boolean(isVisible);
    return setLayerVisibilityRef.current?.(layerKey, isVisible) || false;
  }, []);

  const getExternalLayerVisibility = useCallback((layerKey) => {
    if (!layerKey) {
      return false;
    }
    return getLayerVisibilityRef.current?.(layerKey) || false;
  }, []);

  const setVesselWhereClause = useCallback((whereClause) => {
    const normalizedWhere =
      typeof whereClause === "string" && whereClause.trim()
        ? whereClause.trim()
        : "1=1";
    pendingVesselWhereClauseRef.current = normalizedWhere;
    return setVesselWhereClauseRef.current?.(normalizedWhere) || false;
  }, []);

  useEffect(() => {
    let isCancelled = false;
    let mapInstance = null;
    let windyPicker = null;
    let pickerOpenedHandler = null;
    let mapClickClosePickerHandler = null;
    let cleanupLayers = [];
    let vesselRefreshTimer = null;

    const init = async () => {
      try {
        setError("");
        setIsMapReady(false);
        await loadStylesheet("leaflet-css-lib", LEAFLET_CSS_URL);
        await ensureLeaflet14();
        await loadScript("windy-libboot", `${WINDY_BOOT_URL}?v=${Date.now()}`);
        await ensureEsriLeaflet();
        await ensureLeafletShapeMarkers();
        await ensureLeafletPolylineDecorator();
        await ensureEsriLeafletRenderers();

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
          if (!map) {
            setError("Windy map initialization failed.");
            setIsMapReady(false);
            return;
          }

          mapInstance = map;
          windyPicker = picker || null;
          mapRef.current = map;
          map.options.minZoom = 1;
          map.options.maxZoom = 20;
          map.options.zoomControl = true;

          try {
            windyAPI?.overlays?.wind?.setMetric?.("km/h");
            windyAPI?.overlays?.rain?.setMetric?.("mm");
            store?.set?.("overlay", "wind");
            // Keep wind overlay active but prevent Windy picker popup on map clicks.
            store?.set?.("picker", false);
          } catch {
            // ignore
          }

          try {
            picker?.close?.();
            pickerOpenedHandler = () => picker?.close?.();
            picker?.on?.("pickerOpened", pickerOpenedHandler);

            mapClickClosePickerHandler = () => picker?.close?.();
            map.on("click", mapClickClosePickerHandler);
          } catch {
            // ignore
          }

          const externalLayers = addExternalLayers(map, onVesselClick);
          cleanupLayers = externalLayers.layers;
          selectVesselRef.current = externalLayers.selectVessel || null;
          clearVesselSelectionRef.current = externalLayers.clearSelection || null;
          setLayerVisibilityRef.current = externalLayers.setLayerVisibility || null;
          getLayerVisibilityRef.current = externalLayers.getLayerVisibility || null;
          setVesselWhereClauseRef.current = externalLayers.setVesselWhereClause || null;

          Object.entries(pendingLayerVisibilityRef.current).forEach(([key, value]) => {
            setLayerVisibilityRef.current?.(key, value);
          });
          setVesselWhereClauseRef.current?.(pendingVesselWhereClauseRef.current);
          setIsMapReady(true);

          if (externalLayers.vesselLayer?.refresh) {
            vesselRefreshTimer = setInterval(() => {
              externalLayers.vesselLayer.refresh();
            }, VESSEL_REFRESH_INTERVAL_MINUTES * 60 * 1000);
          }

          setTimeout(() => {
            if (!isCancelled && mapInstance?.invalidateSize) {
              mapInstance.invalidateSize();
            }
          }, 0);
        });
      } catch (initError) {
        if (!isCancelled) {
          setError(initError.message || "Unable to initialize Windy map.");
          setIsMapReady(false);
        }
      }
    };

    if (containerRef.current) {
      init();
    }

    return () => {
      isCancelled = true;
      clearVesselHistory();
      clearSearchPin();
      setIsMapReady(false);
      historyLayerGroupRef.current = null;
      mapRef.current = null;
      selectVesselRef.current = null;
      clearVesselSelectionRef.current = null;
      setLayerVisibilityRef.current = null;
      getLayerVisibilityRef.current = null;
      setVesselWhereClauseRef.current = null;
      searchPinLayerRef.current = null;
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
      if (pickerOpenedHandler) {
        try {
          windyPicker?.off?.("pickerOpened", pickerOpenedHandler);
        } catch {
          // ignore
        }
      }
      if (mapClickClosePickerHandler) {
        try {
          mapInstance?.off?.("click", mapClickClosePickerHandler);
        } catch {
          // ignore
        }
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
      }
    };
  }, [clearSearchPin, clearVesselHistory, containerRef, onVesselClick]);

  return {
    error,
    isMapReady,
    loadVesselHistory,
    clearVesselHistory,
    searchVessels,
    focusVessel,
    clearVesselSelection,
    setExternalLayerVisibility,
    getExternalLayerVisibility,
    setVesselWhereClause,
  };
}

export default useWindyMap;
