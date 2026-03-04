import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  InputAdornment,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import SearchOutlinedIcon from "@mui/icons-material/SearchOutlined";
import ExpandLessOutlinedIcon from "@mui/icons-material/ExpandLessOutlined";
import ExpandMoreOutlinedIcon from "@mui/icons-material/ExpandMoreOutlined";
import { List } from "react-window";
import { authenticatedFetch, getStoredAuth } from "../../../utils/auth";
import PortCallRow from "./PortCallRow";
import {
  COLLAPSED_ROW_HEIGHT,
  EVENT_FILTER_TABS,
  EXPANDED_ROW_HEIGHT,
  HEADER_FIELD_KEYS,
  MOBILE_COLLAPSED_ROW_HEIGHT,
  MOBILE_EXPANDED_ROW_HEIGHT,
  PORT_CALL_FIELDS,
  PORT_CALLS_API_URL,
  ROW_GAP,
} from "../constants";
import { buildPortCallKey, getEventCategory } from "../utils";

function PortCallsList() {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [portCalls, setPortCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedRowKey, setExpandedRowKey] = useState(null);
  const [eventFilter, setEventFilter] = useState(EVENT_FILTER_TABS.ALL);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPort, setSelectedPort] = useState("all");
  const [filtersVisible, setFiltersVisible] = useState(true);

  const loadPortCalls = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const token = getStoredAuth()?.token;
      const response = await authenticatedFetch(PORT_CALLS_API_URL, {
        method: "GET",
        headers: token
          ? {
              Authorization: `Bearer ${token}`,
            }
          : undefined,
      });

      if (!response.ok) {
        throw new Error(`Request failed (${response.status})`);
      }

      const payload = await response.json();
      setPortCalls(Array.isArray(payload) ? payload : []);
    } catch (loadError) {
      setPortCalls([]);
      setError(loadError?.message || "Unable to load Port Calls.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPortCalls();
  }, [loadPortCalls]);

  const detailFields = useMemo(
    () => PORT_CALL_FIELDS.filter((field) => !HEADER_FIELD_KEYS.has(field.key)),
    [],
  );

  const portCallRows = useMemo(
    () =>
      portCalls.map((portCall, index) => ({
        ...portCall,
        __rowKey: buildPortCallKey(portCall, index),
        __eventCategory: getEventCategory(portCall?.event),
      })),
    [portCalls],
  );

  const filteredPortCallRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return portCallRows.filter((row) => {
      if (
        eventFilter !== EVENT_FILTER_TABS.ALL &&
        row.__eventCategory !== eventFilter
      ) {
        return false;
      }

      if (selectedPort !== "all" && String(row?.port || "") !== selectedPort) {
        return false;
      }

      if (!query) {
        return true;
      }

      const searchable = [
        row?.event,
        row?.port,
        row?.country,
        row?.mmsi,
        row?.imo,
        row?.locode,
        row?.voyageLocode,
        row?.lastPort,
        row?.lastCountry,
      ]
        .map((value) => String(value || "").toLowerCase())
        .join(" ");

      return searchable.includes(query);
    });
  }, [eventFilter, portCallRows, searchQuery, selectedPort]);

  const portOptions = useMemo(
    () =>
      Array.from(
        new Set(
          portCallRows
            .map((row) => String(row?.port || "").trim())
            .filter(Boolean),
        ),
      ).sort((a, b) => a.localeCompare(b)),
    [portCallRows],
  );

  const { arrivalCount, departureCount } = useMemo(
    () =>
      portCallRows.reduce(
        (accumulator, row) => {
          if (row.__eventCategory === EVENT_FILTER_TABS.ARRIVAL) {
            accumulator.arrivalCount += 1;
          } else if (row.__eventCategory === EVENT_FILTER_TABS.DEPARTURE) {
            accumulator.departureCount += 1;
          }
          return accumulator;
        },
        { arrivalCount: 0, departureCount: 0 },
      ),
    [portCallRows],
  );

  useEffect(() => {
    const visibleKeys = new Set(filteredPortCallRows.map((row) => row.__rowKey));
    if (expandedRowKey && !visibleKeys.has(expandedRowKey)) {
      setExpandedRowKey(null);
    }
  }, [expandedRowKey, filteredPortCallRows]);

  const handleToggleRow = useCallback((rowKey, isExpanded) => {
    setExpandedRowKey(isExpanded ? rowKey : null);
  }, []);

  const rowProps = useMemo(
    () => ({
      rows: filteredPortCallRows,
      detailFields,
      expandedRowKey,
      isMobile,
      onToggleRow: handleToggleRow,
    }),
    [detailFields, expandedRowKey, filteredPortCallRows, handleToggleRow, isMobile],
  );

  const getRowHeight = useCallback((index, props) => {
    const row = props?.rows?.[index];
    const collapsedHeight = props?.isMobile
      ? MOBILE_COLLAPSED_ROW_HEIGHT
      : COLLAPSED_ROW_HEIGHT;
    const expandedHeight = props?.isMobile
      ? MOBILE_EXPANDED_ROW_HEIGHT
      : EXPANDED_ROW_HEIGHT;

    if (!row) {
      return collapsedHeight + ROW_GAP;
    }

    return (
      (props.expandedRowKey === row.__rowKey
        ? expandedHeight
        : collapsedHeight) + ROW_GAP
    );
  }, []);

  return (
    <Box
      sx={{
        height: "100%",
        overflow: "hidden",
        px: { xs: 1.5, sm: 2 },
        py: { xs: 1.5, sm: 2 },
      }}
    >
      <Stack spacing={1.5} sx={{ height: "100%", minHeight: 0 }}>
        <Stack
          direction="row"
          justifyContent="space-between"
          alignItems="center"
          spacing={1}
        >
          <Typography variant="h6" sx={{ lineHeight: 1.2 }}>
            Port Calls
          </Typography>
          <Stack direction="row" alignItems="center" spacing={0.4}>
            {!loading && !error ? (
              <Button
                size="small"
                variant="outlined"
                onClick={() => setFiltersVisible((previous) => !previous)}
                startIcon={
                  filtersVisible ? (
                    <ExpandLessOutlinedIcon fontSize="small" />
                  ) : (
                    <ExpandMoreOutlinedIcon fontSize="small" />
                  )
                }
                sx={{ textTransform: "none", minWidth: 120 }}
              >
                {filtersVisible ? "Hide Filters" : "Show Filters"}
              </Button>
            ) : null}
            <Tooltip title="Refresh">
              <span>
                <IconButton
                  size="small"
                  onClick={loadPortCalls}
                  disabled={loading}
                  aria-label="Refresh port calls"
                  sx={{ mr: "10px" }}
                >
                  <RefreshOutlinedIcon fontSize="small" />
                </IconButton>
              </span>
            </Tooltip>
          </Stack>
        </Stack>

        <Divider />

        {!loading && !error && filtersVisible ? (
          <>
            <Tabs
              value={eventFilter}
              onChange={(_event, value) => setEventFilter(value)}
              variant="fullWidth"
              sx={{ minHeight: 36 }}
            >
              <Tab
                value={EVENT_FILTER_TABS.ALL}
                label={`All (${portCallRows.length})`}
                sx={{ minHeight: 36, textTransform: "none" }}
              />
              <Tab
                value={EVENT_FILTER_TABS.ARRIVAL}
                label={`Arrival (${arrivalCount})`}
                sx={{ minHeight: 36, textTransform: "none" }}
              />
              <Tab
                value={EVENT_FILTER_TABS.DEPARTURE}
                label={`Departure (${departureCount})`}
                sx={{ minHeight: 36, textTransform: "none" }}
              />
            </Tabs>

            <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
              <TextField
                size="small"
                placeholder="Search by vessel, port, country, event..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                fullWidth
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchOutlinedIcon fontSize="small" />
                    </InputAdornment>
                  ),
                }}
              />
              <TextField
                select
                size="small"
                label="Port"
                value={selectedPort}
                onChange={(event) => setSelectedPort(event.target.value)}
                sx={{ minWidth: { xs: "100%", sm: 170 } }}
              >
                <MenuItem value="all">All Ports</MenuItem>
                {portOptions.map((port) => (
                  <MenuItem key={port} value={port}>
                    {port}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                size="small"
                variant="outlined"
                onClick={() => {
                  setSearchQuery("");
                  setSelectedPort("all");
                }}
                sx={{ minWidth: { xs: "100%", sm: 88 } }}
              >
                Clear
              </Button>
            </Stack>
          </>
        ) : null}

        {loading ? (
          <Stack
            spacing={1}
            alignItems="center"
            justifyContent="center"
            sx={{ py: 8 }}
          >
            <CircularProgress size={28} />
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              Loading Port Calls...
            </Typography>
          </Stack>
        ) : null}

        {!loading && error ? (
          <Alert severity="error">
            {error}
            <Button
              size="small"
              sx={{ ml: 1 }}
              color="inherit"
              onClick={loadPortCalls}
            >
              Retry
            </Button>
          </Alert>
        ) : null}

        {!loading && !error && portCallRows.length === 0 ? (
          <Alert severity="info">No Port Calls found.</Alert>
        ) : null}

        {!loading &&
        !error &&
        portCallRows.length > 0 &&
        filteredPortCallRows.length === 0 ? (
          <Alert severity="info">No Port Calls match current filters.</Alert>
        ) : null}

        {!loading && !error && filteredPortCallRows.length > 0 ? (
          <Box sx={{ flex: 1, minHeight: 0 }}>
            <List
              rowComponent={PortCallRow}
              rowCount={filteredPortCallRows.length}
              rowHeight={getRowHeight}
              rowProps={rowProps}
              overscanCount={6}
              defaultHeight={480}
              style={{ height: "100%" }}
            />
          </Box>
        ) : null}
      </Stack>
    </Box>
  );
}

export default PortCallsList;
