import { EVENT_FILTER_TABS } from "./constants";

export function formatValue(value, isDate = false) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }

  if (isDate) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) {
      return date.toLocaleString();
    }
  }

  return String(value);
}

export function getEventCategory(eventValue) {
  const normalized = String(eventValue || "").toLowerCase();
  if (!normalized) {
    return "other";
  }

  if (
    normalized.includes("arrival") ||
    normalized.includes("arrived") ||
    normalized.includes("inbound") ||
    normalized.includes("berth")
  ) {
    return EVENT_FILTER_TABS.ARRIVAL;
  }

  if (
    normalized.includes("departure") ||
    normalized.includes("departed") ||
    normalized.includes("outbound") ||
    normalized.includes("sailing")
  ) {
    return EVENT_FILTER_TABS.DEPARTURE;
  }

  return "other";
}

export function buildPortCallKey(portCall, index) {
  return [
    portCall?.mmsi ?? "",
    portCall?.imo ?? "",
    portCall?.timestamp ?? "",
    portCall?.event ?? "",
    portCall?.port ?? "",
    portCall?.country ?? "",
    index,
  ].join("|");
}

export function getPortCallHeaderTitle(portCall) {
  const shipName = [
    portCall?.shipName,
    portCall?.vesselName,
    portCall?.name,
    portCall?.Name,
  ]
    .map((value) => String(value || "").trim())
    .find(Boolean);
  if (shipName) {
    return shipName;
  }

  const mmsi = String(portCall?.mmsi || "").trim();
  if (mmsi) {
    return `MMSI ${mmsi}`;
  }

  const imo = String(portCall?.imo || "").trim();
  if (imo) {
    return `IMO ${imo}`;
  }

  const port = formatValue(portCall?.port);
  const country = formatValue(portCall?.country);

  if (port !== "-" && country !== "-") {
    return `${port}, ${country}`;
  }
  if (port !== "-") {
    return port;
  }
  if (country !== "-") {
    return country;
  }
  return "Unknown Port";
}
