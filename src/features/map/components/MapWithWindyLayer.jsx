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
  FormControlLabel,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import RoomOutlinedIcon from "@mui/icons-material/RoomOutlined";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import AlternateEmailIcon from "@mui/icons-material/AlternateEmail";
import CategoryOutlinedIcon from "@mui/icons-material/CategoryOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import DirectionsBoatOutlinedIcon from "@mui/icons-material/DirectionsBoatOutlined";
import ExploreOutlinedIcon from "@mui/icons-material/ExploreOutlined";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import NavigationOutlinedIcon from "@mui/icons-material/NavigationOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";
import ShieldOutlinedIcon from "@mui/icons-material/ShieldOutlined";
import SourceOutlinedIcon from "@mui/icons-material/SourceOutlined";
import SpeedOutlinedIcon from "@mui/icons-material/SpeedOutlined";
import VerifiedOutlinedIcon from "@mui/icons-material/VerifiedOutlined";
import WaterDropOutlinedIcon from "@mui/icons-material/WaterDropOutlined";
import useWindyMap from "../hooks/useWindyMap";
import {
  buildRelativeRange,
  formatGeographicCoordinates,
  formatTimestamp,
  getVesselGeographicCoordinates,
  getVesselTypeLabel,
  vesselFields,
} from "../../../utils/vessel";

const NAVSTAT_LABELS = {
  0: "Under way using engine",
  1: "At anchor",
  2: "Not under command",
  3: "Restricted manoeuverability",
  4: "Constrained by draught",
  5: "Moored",
  6: "Aground",
  7: "Engaged in fishing",
  8: "Under way sailing",
  14: "AIS-SART active",
  15: "Not defined",
};

const VESSEL_INFO_FIELD_LABELS = {
  Course: "Course",
  Heading: "Heading",
  Navstat: "Navigation Status",
  Imo: "IMO",
  Callsign: "Call Sign",
  Type: "Type",
  Draught: "Draught",
  EtaAis: "ETA (AIS)",
  Eta: "ETA",
  Src: "Source",
  Zone: "Zone",
  Eca: "ECA",
  LocationCode: "Location Code",
  IsKOC: "KOC Vessel",
  Speed: "Speed",
};

const HIDDEN_VESSEL_INFO_FIELDS = new Set([
  "Id",
  "Mmsi",
  "SpeedSymbology",
  "CreatedOn",
  "Name",
  "Destination",
  "Latitude",
  "Longitude",
]);

const MOBILE_VESSEL_INFO_FIELDS = new Set([
  "Timestamp",
  "Speed",
  "Course",
  "Heading",
  "Navstat",
  "Type",
  "Draught",
  "Eta",
  "Zone",
  "Callsign",
  "Imo",
  "IsKOC",
]);

const FIELD_ICON_MAP = {
  Timestamp: AccessTimeOutlinedIcon,
  Course: ExploreOutlinedIcon,
  Heading: NavigationOutlinedIcon,
  Navstat: DirectionsBoatOutlinedIcon,
  Imo: ConfirmationNumberOutlinedIcon,
  Callsign: AlternateEmailIcon,
  Type: CategoryOutlinedIcon,
  Draught: WaterDropOutlinedIcon,
  EtaAis: AccessTimeOutlinedIcon,
  Eta: AccessTimeOutlinedIcon,
  Src: SourceOutlinedIcon,
  Zone: PublicOutlinedIcon,
  Eca: ShieldOutlinedIcon,
  LocationCode: PlaceOutlinedIcon,
  IsKOC: VerifiedOutlinedIcon,
  Speed: SpeedOutlinedIcon,
};

function VesselFieldIcon({ field }) {
  const IconComponent = FIELD_ICON_MAP[field] || InfoOutlinedIcon;
  return <IconComponent sx={{ fontSize: 16, color: "text.secondary" }} />;
}

function formatVesselFieldValue(field, rawValue) {
  let value = rawValue;

  if (field === "Timestamp" || field === "CreatedOn") {
    value = formatTimestamp(value);
  }

  if (field === "IsKOC") {
    const normalized = Number(value);
    if (Number.isFinite(normalized)) {
      value = normalized === 1 ? "Yes" : "No";
    }
  }

  if (field === "Navstat") {
    const normalized = Number(value);
    if (Number.isFinite(normalized)) {
      value = NAVSTAT_LABELS[normalized] || String(normalized);
    }
  }

  if (field === "Type") {
    value = getVesselTypeLabel(value);
  }

  if (field === "Course" || field === "Heading") {
    const normalized = Number(value);
    if (Number.isFinite(normalized)) {
      value = `${normalized.toFixed(1)}°`;
    }
  }

  if (field === "Speed") {
    const normalized = Number(value);
    if (Number.isFinite(normalized)) {
      value = `${normalized.toFixed(1)} kn`;
    }
  }

  if (field === "Draught") {
    const normalized = Number(value);
    if (Number.isFinite(normalized)) {
      value = `${normalized.toFixed(1)} m`;
    }
  }

  if (value === null || value === undefined || value === "") {
    return "-";
  }

  return String(value);
}

function ArrowSwatch({ fill, stroke }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <polygon
        points="12,2 22,22 12,17 2,22"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.5"
      />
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
  const [nauticalChartsEnabled, setNauticalChartsEnabled] = useState(true);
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

  const {
    error,
    loadVesselHistory,
    clearVesselHistory,
    searchVessels,
    focusVessel,
    clearVesselSelection,
    setExternalLayerVisibility,
  } = useWindyMap(windyContainerRef, onVesselClick);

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
        setHistoryMessage(
          loadError?.message || "Failed to load vessel history.",
        );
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

  const handleSearchClear = useCallback(() => {
    clearVesselHistory();
    setHistoryMessage("");
  }, [clearVesselHistory]);

  const vesselStatus = selectedVessel ? getVesselStatus(selectedVessel) : null;
  const vesselGeoCoordinates = useMemo(
    () => getVesselGeographicCoordinates(selectedVessel),
    [selectedVessel],
  );
  const vesselInfoItems = useMemo(() => {
    if (!selectedVessel) {
      return [];
    }
    return vesselFields
      .filter((field) => !HIDDEN_VESSEL_INFO_FIELDS.has(field))
      .map((field) => ({
        field,
        label: VESSEL_INFO_FIELD_LABELS[field] || field,
        value: formatVesselFieldValue(field, selectedVessel[field]),
      }));
  }, [selectedVessel]);
  const displayedVesselInfoItems = useMemo(() => {
    if (!isMobile) {
      return vesselInfoItems;
    }
    return vesselInfoItems.filter((item) =>
      MOBILE_VESSEL_INFO_FIELDS.has(item.field),
    );
  }, [isMobile, vesselInfoItems]);
  const handleCloseDrawer = useCallback(() => {
    setDrawerOpen(false);
    setSelectedVessel(null);
    clearVesselSelection?.();
  }, [clearVesselSelection]);

  const handleSearchSelect = useCallback(
    (value) => {
      setSearchValue(value);
      if (!value) {
        handleSearchClear();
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
    [focusVessel, handleSearchClear],
  );

  const handleNauticalChartsToggle = useCallback(
    (_event, checked) => {
      setNauticalChartsEnabled(checked);
      setExternalLayerVisibility("nauticalCharts", checked);
    },
    [setExternalLayerVisibility],
  );

  return (
    <Box className="windy-map-wrapper">
      {error ? (
        <Alert
          severity="warning"
          sx={{ position: "absolute", zIndex: 2, m: 2 }}
        >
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
          disablePortal
          size="small"
          options={searchOptions}
          filterOptions={(options) => options}
          loading={searchLoading}
          value={searchValue}
          inputValue={searchInput}
          onInputChange={(_event, newInput) => {
            setSearchInput(newInput);
            if (!String(newInput || "").trim()) {
              handleSearchClear();
            }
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
          slotProps={{
            popper: {
              placement: "bottom-start",
              sx: {
                zIndex: 1000001,
              },
            },
            paper: {
              sx: {
                mt: 0.5,
              },
            },
            listbox: {
              sx: {
                maxHeight: isMobile ? 220 : 280,
              },
            },
          }}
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
                    {searchLoading ? (
                      <CircularProgress color="inherit" size={16} />
                    ) : null}
                    {params.InputProps.endAdornment}
                  </>
                ),
              }}
            />
          )}
        />
      </Box>

      <Box
        sx={{
          position: "absolute",
          top: isMobile ? 64 : 74,
          right: isMobile ? 10 : 14,
          zIndex: 1000000,
          px: 1.1,
          py: 0.15,
          borderRadius: 1.5,
          bgcolor: "rgba(255,255,255,0.95)",
          border: "1px solid",
          borderColor: "divider",
          boxShadow: "0 5px 12px rgba(0,0,0,0.14)",
          pointerEvents: "auto",
        }}
      >
        <FormControlLabel
          sx={{
            m: 0,
            "& .MuiFormControlLabel-label": {
              fontSize: isMobile ? "0.72rem" : "0.78rem",
              fontWeight: 600,
            },
          }}
          label="Nautical Charts"
          control={
            <Switch
              size="small"
              checked={nauticalChartsEnabled}
              onChange={handleNauticalChartsToggle}
            />
          }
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
                <Stack
                  direction="row"
                  alignItems="center"
                  justifyContent="space-between"
                  spacing={1}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      variant="h6"
                      sx={{
                        lineHeight: 1.2,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {selectedVessel?.Name || "Unknown Vessel"}
                    </Typography>
                    <Typography
                      variant="body2"
                      sx={{ color: "text.secondary" }}
                    >
                      MMSI: {selectedVessel?.Mmsi || "-"}
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={0.5}
                      alignItems="center"
                      sx={{ mt: 0.2 }}
                    >
                      <PlaceOutlinedIcon
                        sx={{ fontSize: 14, color: "text.secondary" }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          color: "text.secondary",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        Destination: {selectedVessel?.Destination || "-"}
                      </Typography>
                    </Stack>
                    <Stack
                      direction="row"
                      spacing={0.5}
                      alignItems="center"
                      sx={{ mt: 0.2 }}
                    >
                      <RoomOutlinedIcon
                        sx={{ fontSize: 14, color: "text.secondary" }}
                      />
                      <Typography
                        variant="caption"
                        sx={{
                          color: "text.secondary",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {formatGeographicCoordinates(vesselGeoCoordinates)}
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
                    <VesselSymbolPreview
                      vessel={selectedVessel}
                      vesselStatus={vesselStatus}
                    />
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
                isMobile ? (
                  <Stack spacing={0.8}>
                    {displayedVesselInfoItems.map((item) => (
                      <Stack
                        key={item.field}
                        direction="row"
                        spacing={0.9}
                        alignItems="center"
                        sx={{
                          px: 1,
                          py: 0.8,
                          borderRadius: 1.5,
                          bgcolor: "rgba(15, 23, 42, 0.03)",
                        }}
                      >
                        <VesselFieldIcon field={item.field} />
                        <Box sx={{ minWidth: 0 }}>
                          <Typography
                            variant="caption"
                            sx={{ color: "text.secondary", display: "block" }}
                          >
                            {item.label}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 700,
                              lineHeight: 1.2,
                              wordBreak: "break-word",
                            }}
                          >
                            {item.value}
                          </Typography>
                        </Box>
                      </Stack>
                    ))}
                  </Stack>
                ) : (
                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "1fr",
                        sm: "repeat(2, minmax(0, 1fr))",
                        md: "repeat(3, minmax(0, 1fr))",
                      },
                      gap: 1,
                    }}
                  >
                    {displayedVesselInfoItems.map((item) => (
                      <Box
                        key={item.field}
                        sx={{
                          p: 1,
                          borderRadius: 1.5,
                          border: "1px solid",
                          borderColor: "divider",
                          bgcolor: "rgba(15, 23, 42, 0.03)",
                          minHeight: 64,
                        }}
                      >
                        <Stack
                          direction="row"
                          spacing={0.6}
                          alignItems="center"
                        >
                          <VesselFieldIcon field={item.field} />
                          <Typography
                            variant="caption"
                            sx={{ color: "text.secondary", letterSpacing: 0.2 }}
                          >
                            {item.label}
                          </Typography>
                        </Stack>
                        <Typography
                          variant="body2"
                          sx={{
                            mt: 0.35,
                            fontWeight: 700,
                            lineHeight: 1.25,
                            wordBreak: "break-word",
                          }}
                        >
                          {item.value}
                        </Typography>
                      </Box>
                    ))}
                  </Box>
                )
              ) : (
                <Stack spacing={1}>
                  <ButtonGroup size="small" variant="outlined" fullWidth>
                    <Button
                      variant={
                        filterMode === "quick" ? "contained" : "outlined"
                      }
                      onClick={() => setFilterMode("quick")}
                      disabled={historyLoading}
                      sx={compactButtonSx}
                    >
                      Preset Range
                    </Button>
                    <Button
                      variant={
                        filterMode === "custom" ? "contained" : "outlined"
                      }
                      onClick={() => setFilterMode("custom")}
                      disabled={historyLoading}
                      sx={compactButtonSx}
                    >
                      Date Range
                    </Button>
                  </ButtonGroup>

                  {filterMode === "quick" ? (
                    <Stack spacing={1}>
                      <Typography
                        variant="caption"
                        sx={{ color: "text.secondary" }}
                      >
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

                      <Stack
                        direction="row"
                        spacing={1}
                        sx={{ flexWrap: "wrap" }}
                      >
                        <Button
                          size="small"
                          variant={
                            selectedRangeKey === "1h" ? "contained" : "outlined"
                          }
                          onClick={() => handleQuickRangeClick(60, "1h")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last hour
                        </Button>
                        <Button
                          size="small"
                          variant={
                            selectedRangeKey === "3h" ? "contained" : "outlined"
                          }
                          onClick={() => handleQuickRangeClick(180, "3h")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last 3 hours
                        </Button>
                        <Button
                          size="small"
                          variant={
                            selectedRangeKey === "1d" ? "contained" : "outlined"
                          }
                          onClick={() => handleQuickRangeClick(1440, "1d")}
                          disabled={historyLoading}
                          sx={compactButtonSx}
                        >
                          Last 1 day
                        </Button>
                        <Button
                          size="small"
                          variant={
                            selectedRangeKey === "1w" ? "contained" : "outlined"
                          }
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

                  {historyMessage ? (
                    <Alert severity={historyMessageType}>
                      {historyMessage}
                    </Alert>
                  ) : null}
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
