import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Stack,
  Tab,
  Tabs,
  Tooltip,
  Typography,
} from "@mui/material";
import RefreshOutlinedIcon from "@mui/icons-material/RefreshOutlined";
import { List } from "react-window";
import { authenticatedFetch, getStoredAuth } from "../utils/auth";
import PortCallRow from "./port-calls/PortCallRow";
import {
  COLLAPSED_ROW_HEIGHT,
  EVENT_FILTER_TABS,
  EXPANDED_ROW_HEIGHT,
  HEADER_FIELD_KEYS,
  PORT_CALL_FIELDS,
  PORT_CALLS_API_URL,
  ROW_GAP,
} from "./port-calls/constants";
import { buildPortCallKey, getEventCategory } from "./port-calls/utils";

function PortCallsList() {
  const [portCalls, setPortCalls] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [expandedRowKey, setExpandedRowKey] = useState(null);
  const [eventFilter, setEventFilter] = useState(EVENT_FILTER_TABS.ALL);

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
    if (eventFilter === EVENT_FILTER_TABS.ALL) {
      return portCallRows;
    }

    return portCallRows.filter((row) => row.__eventCategory === eventFilter);
  }, [eventFilter, portCallRows]);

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
      onToggleRow: handleToggleRow,
    }),
    [detailFields, expandedRowKey, filteredPortCallRows, handleToggleRow],
  );

  const getRowHeight = useCallback((index, props) => {
    const row = props?.rows?.[index];
    if (!row) {
      return COLLAPSED_ROW_HEIGHT + ROW_GAP;
    }

    return (
      (props.expandedRowKey === row.__rowKey
        ? EXPANDED_ROW_HEIGHT
        : COLLAPSED_ROW_HEIGHT) + ROW_GAP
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

        <Divider />

        {!loading && !error ? (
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
          <Alert severity="info">
            No{" "}
            {eventFilter === EVENT_FILTER_TABS.ARRIVAL
              ? "Arrival"
              : "Departure"}{" "}
            Port Calls found.
          </Alert>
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
