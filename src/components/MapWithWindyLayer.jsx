import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  ButtonGroup,
  CircularProgress,
  Divider,
  Drawer,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import RoomOutlinedIcon from "@mui/icons-material/RoomOutlined";
import useWindyMap from "../hooks/useWindyMap";
import {
  buildRelativeRange,
  formatGeographicCoordinates,
  formatTimestamp,
  getVesselGeographicCoordinates,
  vesselFields,
} from "../utils/vessel";

function ArrowSwatch({ fill, stroke }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <polygon points="12,2 22,22 12,17 2,22" fill={fill} stroke={stroke} strokeWidth="1.5" />
    </svg>
  );
}

function VesselSymbolPreview({ vessel, vesselStatus }) {
  const preview = vessel?.__symbolPreview;
  if (preview?.type === "img" && preview?.src) {
    return (
      <Box
        component="img"
        src={preview.src}
        alt="Vessel symbol"
        sx={{ width: 20, height: 20, objectFit: "contain", display: "block" }}
      />
    );
  }

  if (preview?.type === "html" && preview?.html) {
    return (
      <Box
        sx={{
          width: 20,
          height: 20,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          "& img, & svg": {
            width: "20px !important",
            height: "20px !important",
            maxWidth: 20,
            maxHeight: 20,
            display: "block",
          },
        }}
        dangerouslySetInnerHTML={{ __html: preview.html }}
      />
    );
  }

  return <ArrowSwatch fill={vesselStatus.fill} stroke={vesselStatus.stroke} />;
}

function getVesselStatus(vessel) {
  const speedSymbology = String(vessel?.SpeedSymbology || "").toLowerCase();
  const navstat = Number(vessel?.Navstat || 0);

  if (speedSymbology === "underway") {
    return {
      label: "Underway",
      fill: "#4caf50",
      stroke: "#1b5e20",
      surface: "rgba(76, 175, 80, 0.12)",
    };
  }

  if (speedSymbology === "stopped") {
    return {
      label: "Stopped",
      fill: "#e53935",
      stroke: "#7f0000",
      surface: "rgba(229, 57, 53, 0.12)",
    };
  }

  if (navstat === 1 || navstat === 5) {
    return {
      label: "Anchored / Moored",
      fill: "#ffb300",
      stroke: "#e65100",
      surface: "rgba(255, 179, 0, 0.16)",
    };
  }

  return {
    label: "Unknown / Other",
    fill: "#90a4ae",
    stroke: "#546e7a",
    surface: "rgba(144, 164, 174, 0.16)",
  };
}

function MapWithWindyLayer() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const windyContainerRef = useRef(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedVessel, setSelectedVessel] = useState(null);
  const [historyFrom, setHistoryFrom] = useState("");
  const [historyTo, setHistoryTo] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyMessage, setHistoryMessage] = useState("");
  const [historyMessageType, setHistoryMessageType] = useState("info");
  const [selectedRangeKey, setSelectedRangeKey] = useState("1h");
  const [filterMode, setFilterMode] = useState("quick");
  const [activeTab, setActiveTab] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [searchOptions, setSearchOptions] = useState([]);
  const [searchValue, setSearchValue] = useState(null);
  const [searchLoading, setSearchLoading] = useState(false);
  const compactButtonSx = {
    minHeight: 28,
    px: 1.2,
    py: 0.3,
    fontSize: "0.72rem",
    lineHeight: 1.2,
    textTransform: "none",
  };

  const onVesselClick = useCallback((vessel) => {
    setSelectedVessel(vessel);
    setActiveTab(0);
    setDrawerOpen(true);
  }, []);

  const { error, loadVesselHistory, clearVesselHistory, searchVessels, focusVessel, clearVesselSelection } =
    useWindyMap(windyContainerRef, onVesselClick);

  const applyQuickRange = useCallback((minutesBack, rangeKey) => {
    const { from, to } = buildRelativeRange(minutesBack);
    setHistoryFrom(from);
    setHistoryTo(to);
    setSelectedRangeKey(rangeKey);
    setHistoryMessage("");
  }, []);

  useEffect(() => {
    if (!selectedVessel) {
      return;
    }
    applyQuickRange(60, "1h");
    setFilterMode("quick");
    setHistoryMessage("");
    clearVesselHistory();
  }, [applyQuickRange, clearVesselHistory, selectedVessel]);

  useEffect(() => {
    const term = searchInput.trim();
    if (term.length < 2) {
      setSearchOptions([]);
      setSearchLoading(false);
      return undefined;
    }

    let active = true;
    const timer = setTimeout(async () => {
      setSearchLoading(true);
      try {
        const options = await searchVessels(term);
        if (active) {
          setSearchOptions(options);
        }
      } catch {
        if (active) {
          setSearchOptions([]);
        }
      } finally {
        if (active) {
          setSearchLoading(false);
        }
      }
    }, 300);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [searchInput, searchVessels]);

  const fetchHistory = useCallback(
    async (from, to) => {
      if (!selectedVessel?.Mmsi) {
        setHistoryMessageType("error");
        setHistoryMessage("Selected vessel has no MMSI.");
        return;
      }

      if (!from || !to) {
        setHistoryMessageType("error");
        setHistoryMessage("Please select both from and to dates.");
        return;
      }

      if (from > to) {
        setHistoryMessageType("error");
        setHistoryMessage("From date must be earlier than To date.");
        return;
      }

      setHistoryLoading(true);
      setHistoryMessage("");
      try {
        const result = await loadVesselHistory({
          mmsi: selectedVessel.Mmsi,
          from,
          to,
        });
        if (result?.aborted || result?.stale) {
          return;
        }
        if (!result?.count) {
          setHistoryMessageType("warning");
          setHistoryMessage("No valid track points found for this range.");
        } else {
          setHistoryMessageType("success");
          setHistoryMessage(`Track loaded with ${result.count} point(s).`);
        }
      } catch (loadError) {
        setHistoryMessageType("error");
        setHistoryMessage(loadError?.message || "Failed to load vessel history.");
      } finally {
        setHistoryLoading(false);
      }
    },
    [loadVesselHistory, selectedVessel],
  );

  const handleQuickRangeClick = useCallback(
    (minutesBack, rangeKey) => {
      const { from, to } = buildRelativeRange(minutesBack);
      setFilterMode("quick");
      setSelectedRangeKey(rangeKey);
      setHistoryFrom(from);
      setHistoryTo(to);
      fetchHistory(from, to);
    },
    [fetchHistory],
  );

  const handleLoadHistory = useCallback(async () => {
    if (!selectedVessel?.Mmsi) {
      setHistoryMessageType("error");
      setHistoryMessage("Selected vessel has no MMSI.");
      return;
    }
    setFilterMode("custom");
    setSelectedRangeKey("custom");
    await fetchHistory(historyFrom, historyTo);
  }, [fetchHistory, historyFrom, historyTo, selectedVessel]);

  const handleClearHistory = useCallback(() => {
    clearVesselHistory();
    setHistoryMessageType("info");
    setHistoryMessage("Track cleared.");
  }, [clearVesselHistory]);

  const vesselStatus = selectedVessel ? getVesselStatus(selectedVessel) : null;
  const vesselGeoCoordinates = useMemo(
    () => getVesselGeographicCoordinates(selectedVessel),
    [selectedVessel],
  );
  const handleCloseDrawer = useCallback(() => {
    setDrawerOpen(false);
    setSelectedVessel(null);
    clearVesselSelection?.();
  }, [clearVesselSelection]);

  const handleSearchSelect = useCallback(
    (value) => {
      setSearchValue(value);
      if (!value) {
        return;
      }
      setSelectedVessel({
        ...value,
        Point: {
          X: value?.Longitude ?? null,
          Y: value?.Latitude ?? null,
        },
      });
      setActiveTab(0);
      setDrawerOpen(true);
      focusVessel(value);
    },
    [focusVessel],
  );

  return (
    <Box className="windy-map-wrapper">
      {error ? (
        <Alert severity="warning" sx={{ position: "absolute", zIndex: 2, m: 2 }}>
          {error}
        </Alert>
      ) : null}

      <Box
        sx={{
          position: "absolute",
          top: isMobile ? 10 : 14,
          left: "50%",
          transform: "translateX(-50%)",
          width: isMobile ? "calc(100% - 16px)" : 560,
          zIndex: 1000000,
          pointerEvents: "auto",
        }}
      >
        <Autocomplete
          size="small"
          options={searchOptions}
          filterOptions={(options) => options}
          loading={searchLoading}
          value={searchValue}
          inputValue={searchInput}
          onInputChange={(_event, newInput) => {
            setSearchInput(newInput);
          }}
          onChange={(_event, value) => handleSearchSelect(value)}
          isOptionEqualToValue={(option, value) =>
            Number(option?.Mmsi || 0) === Number(value?.Mmsi || -1) &&
            Number(option?.Imo || 0) === Number(value?.Imo || -1) &&
            Number(option?.OBJECTID || 0) === Number(value?.OBJECTID || -1)
          }
          getOptionLabel={(option) => {
            if (!option || typeof option === "string") {
              return String(option || "");
            }
            const name = option?.Name || "Unknown";
            const mmsi = option?.Mmsi ? `MMSI: ${option.Mmsi}` : "MMSI: -";
            const imo = option?.Imo ? `IMO: ${option.Imo}` : "IMO: -";
            return `${name} | ${mmsi} | ${imo}`;
          }}
          noOptionsText={
            searchInput.trim().length < 2
              ? "Type at least 2 characters"
              : "No vessel found"
          }
          renderOption={(props, option) => (
            <Box component="li" {...props}>
              <Stack spacing={0.1}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {option?.Name || "Unknown Vessel"}
                </Typography>
                <Typography variant="caption" sx={{ color: "text.secondary" }}>
                  MMSI: {option?.Mmsi || "-"} | IMO: {option?.Imo || "-"}
                </Typography>
              </Stack>
            </Box>
          )}
          renderInput={(params) => (
            <TextField
              {...params}
              placeholder="Search vessel by Name, MMSI, or IMO"
              sx={{
                bgcolor: "background.paper",
                borderRadius: 1.5,
                boxShadow: "0 6px 14px rgba(0,0,0,0.18)",
              }}
              InputProps={{
                ...params.InputProps,
                endAdornment: (
                  <>
                    {searchLoading ? <CircularProgress color="inherit" size={16} /> : null}
                    {params.InputProps.endAdornment}
                  </>
                ),
              }}
            />
          )}
        />
      </Box>

      <div id="windy" className="windy-map-canvas" ref={windyContainerRef} />

      <Drawer
        anchor="bottom"
        open={drawerOpen}
        onClose={handleCloseDrawer}
        PaperProps={{
          sx: {
            height: isMobile ? "64vh" : "58vh",
            borderTopLeftRadius: 12,
            borderTopRightRadius: 12,
            maxWidth: isMobile ? "100%" : 760,
            mx: "auto",
          },
        }}
      >
        <Box sx={{ p: 2, overflowY: "auto", height: "100%" }}>
          {selectedVessel ? (
            <Stack spacing={1}>
              <Box
                sx={{
                  p: 0.5,
                }}
              >
                <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant="h6"
                      sx={{ lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                    >
                      {selectedVessel?.Name || "Unknown Vessel"}
                    </Typography>
                    <Typography variant="body2" sx={{ color: "text.secondary" }}>
                      MMSI: {selectedVessel?.Mmsi || "-"}
                    </Typography>
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.2 }}>
                      <PlaceOutlinedIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                      <Typography
                        variant="caption"
                        sx={{ color: "text.secondary", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                      >
                        Destination: {selectedVessel?.Destination || "-"}
                      </Typography>
                    </Stack>
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ mt: 0.2 }}>
                      <RoomOutlinedIcon sx={{ fontSize: 14, color: "text.secondary" }} />
                      <Typography
                        variant="caption"
                        sx={{ color: "text.secondary", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}
                      >
                        Coordinates (WGS84): {formatGeographicCoordinates(vesselGeoCoordinates)}
                      </Typography>
                    </Stack>
                  </Box>
                  <Stack
                    direction="row"
                    alignItems="center"
                    spacing={0.7}
                    sx={{
                      px: 1,
                      py: 0.4,
                      borderRadius: 2,
                      flexShrink: 0,
                    }}
                  >
                    <VesselSymbolPreview vessel={selectedVessel} vesselStatus={vesselStatus} />
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                      {vesselStatus.label}
                    </Typography>
                  </Stack>
                </Stack>
              </Box>

              <Divider sx={{ mb: 0.5 }} />

              <Tabs
                value={activeTab}
                onChange={(_event, value) => setActiveTab(value)}
                variant="fullWidth"
              >
                <Tab label="Vessel Info" />
                <Tab label="History" />
              </Tabs>

              {activeTab === 0 ? (
                <Stack spacing={1}>
                  {vesselFields
                    .filter(
                      (field) =>
                        ![
                          "Id",
                          "Mmsi",
                          "SpeedSymbology",
                          "CreatedOn",
                          "Name",
                          "Destination",
                          "Latitude",
                          "Longitude",
                        ].includes(
                          field,
                        ),
                    )
                    .map((field) => {
                    let value = selectedVessel[field];
                    if (field === "Timestamp" || field === "CreatedOn") {
                      value = formatTimestamp(value);
                    }
                    if (field === "IsKOC") {
                      const normalized = Number(value);
                      if (Number.isFinite(normalized)) {
                        value = normalized === 1 ? "Yes" : "No";
                      }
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
                </Stack>
              ) : (
                <Stack spacing={1}>
                  <ButtonGroup size="small" variant="outlined" fullWidth>
                    <Button
                      variant={filterMode === "quick" ? "contained" : "outlined"}
                      onClick={() => setFilterMode("quick")}
                      disabled={historyLoading}
                      sx={compactButtonSx}
                    >
                      Preset Range
                    </Button>
                    <Button
                      variant={filterMode === "custom" ? "contained" : "outlined"}
                      onClick={() => setFilterMode("custom")}
                      disabled={historyLoading}
                      sx={compactButtonSx}
                    >
                      Date Range
                    </Button>
                  </ButtonGroup>

                  {filterMode === "quick" ? (
                    <Stack spacing={1}>
                      <Typography variant="caption" sx={{ color: "text.secondary" }}>
                        Selected range:{" "}
                        {selectedRangeKey === "1h"
                          ? "Last hour"
                          : selectedRangeKey === "3h"
                            ? "Last 3 hours"
                            : selectedRangeKey === "1d"
                              ? "Last 1 day"
                              : selectedRangeKey === "1w"
                                ? "Last week"
                                : "Custom"}
                      </Typography>

                      <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                        <Button
                          size="small"
                          variant={selectedRangeKey === "1h" ? "contained" : "outlined"}
                          onClick={() => handleQuickRangeClick(60, "1h")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last hour
                        </Button>
                        <Button
                          size="small"
                          variant={selectedRangeKey === "3h" ? "contained" : "outlined"}
                          onClick={() => handleQuickRangeClick(180, "3h")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last 3 hours
                        </Button>
                        <Button
                          size="small"
                          variant={selectedRangeKey === "1d" ? "contained" : "outlined"}
                          onClick={() => handleQuickRangeClick(1440, "1d")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last 1 day
                        </Button>
                        <Button
                          size="small"
                          variant={selectedRangeKey === "1w" ? "contained" : "outlined"}
                          onClick={() => handleQuickRangeClick(10080, "1w")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last week
                        </Button>
                      </Stack>
                    </Stack>
                  ) : (
                    <Stack spacing={1}>
                      <TextField
                        size="small"
                        label="From"
                        type="datetime-local"
                        value={historyFrom}
                        onChange={(event) => {
                          setHistoryFrom(event.target.value);
                          setSelectedRangeKey("custom");
                          setFilterMode("custom");
                        }}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                        disabled={historyLoading}
                      />
                      <TextField
                        size="small"
                        label="To"
                        type="datetime-local"
                        value={historyTo}
                        onChange={(event) => {
                          setHistoryTo(event.target.value);
                          setSelectedRangeKey("custom");
                          setFilterMode("custom");
                        }}
                        InputLabelProps={{ shrink: true }}
                        fullWidth
                        disabled={historyLoading}
                      />
                      <Button
                        size="small"
                        variant="contained"
                        onClick={handleLoadHistory}
                        disabled={historyLoading}
                        sx={compactButtonSx}
                      >
                        {historyLoading ? "Loading..." : "Filter by date range"}
                      </Button>
                    </Stack>
                  )}

                  <Button
                    size="small"
                    variant="outlined"
                    color="inherit"
                    onClick={handleClearHistory}
                    disabled={historyLoading}
                    sx={compactButtonSx}
                  >
                    Clear Track
                  </Button>

                  {historyMessage ? <Alert severity={historyMessageType}>{historyMessage}</Alert> : null}
                </Stack>
              )}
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
