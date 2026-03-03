export const vesselFields = [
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

const VESSEL_TYPE_LABELS = {
  0: "Not available",
  20: "Wing in ground (WIG)",
  30: "Fishing",
  31: "Towing",
  32: "Towing (length > 200m or breadth > 25m)",
  33: "Dredging or underwater ops",
  34: "Diving ops",
  35: "Military ops",
  36: "Sailing",
  37: "Pleasure craft",
  40: "High speed craft (HSC)",
  49: "High speed craft (no additional information)",
  50: "Pilot vessel",
  51: "Search and rescue vessel",
  52: "Tug",
  53: "Port tender",
  54: "Anti-pollution equipment",
  55: "Law enforcement",
  56: "Local vessel (spare)",
  57: "Local vessel (spare)",
  58: "Medical transport",
  59: "Noncombatant ship",
  60: "Passenger",
  69: "Passenger (no additional information)",
  70: "Cargo",
  79: "Cargo (no additional information)",
  80: "Tanker",
  89: "Tanker (no additional information)",
  90: "Other type",
};

export function getVesselTypeLabel(typeCode) {
  const normalized = Number(typeCode);
  if (!Number.isFinite(normalized)) {
    return "-";
  }

  const base = Math.trunc(normalized);
  const direct = VESSEL_TYPE_LABELS[base];
  if (direct) {
    return `${direct} (${base})`;
  }

  const decade = Math.floor(base / 10) * 10;
  const decadeLabel = VESSEL_TYPE_LABELS[decade];
  if (decadeLabel) {
    return `${decadeLabel} (${base})`;
  }

  return `Unknown type (${base})`;
}

export function formatTimestamp(timestamp) {
  const value = Number(timestamp);
  if (!Number.isFinite(value) || value <= 0) {
    return "-";
  }
  return new Date(value).toLocaleString();
}

export function toDateTimeLocalValue(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return "";
  }
  const pad = (n) => String(n).padStart(2, "0");
  const year = date.getFullYear();
  const month = pad(date.getMonth() + 1);
  const day = pad(date.getDate());
  const hours = pad(date.getHours());
  const minutes = pad(date.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

export function buildRelativeRange(minutesBack) {
  const now = new Date();
  const from = new Date(now.getTime() - minutesBack * 60 * 1000);
  return {
    from: toDateTimeLocalValue(from),
    to: toDateTimeLocalValue(now),
  };
}

function utmToLatLon(easting, northing, zoneNumber, hemisphere = "N") {
  const xNum = Number(easting);
  const yNum = Number(northing);
  if (!Number.isFinite(xNum) || !Number.isFinite(yNum)) {
    return null;
  }

  const a = 6378137.0; // WGS84 semi-major axis
  const e = 0.081819190842622;
  const eSq = e * e;
  const ePrimeSq = eSq / (1 - eSq);
  const k0 = 0.9996;

  const x = xNum - 500000.0;
  const y = hemisphere === "S" ? yNum - 10000000.0 : yNum;

  const m = y / k0;
  const mu = m / (a * (1 - eSq / 4 - (3 * eSq * eSq) / 64 - (5 * eSq * eSq * eSq) / 256));

  const e1 = (1 - Math.sqrt(1 - eSq)) / (1 + Math.sqrt(1 - eSq));
  const j1 = (3 * e1) / 2 - (27 * Math.pow(e1, 3)) / 32;
  const j2 = (21 * e1 * e1) / 16 - (55 * Math.pow(e1, 4)) / 32;
  const j3 = (151 * Math.pow(e1, 3)) / 96;
  const j4 = (1097 * Math.pow(e1, 4)) / 512;

  const fp =
    mu +
    j1 * Math.sin(2 * mu) +
    j2 * Math.sin(4 * mu) +
    j3 * Math.sin(6 * mu) +
    j4 * Math.sin(8 * mu);

  const sinFp = Math.sin(fp);
  const cosFp = Math.cos(fp);
  const tanFp = Math.tan(fp);

  const c1 = ePrimeSq * cosFp * cosFp;
  const t1 = tanFp * tanFp;
  const n1 = a / Math.sqrt(1 - eSq * sinFp * sinFp);
  const r1 = (a * (1 - eSq)) / Math.pow(1 - eSq * sinFp * sinFp, 1.5);
  const d = x / (n1 * k0);

  const latRad =
    fp -
    ((n1 * tanFp) / r1) *
      (d * d / 2 -
        ((5 + 3 * t1 + 10 * c1 - 4 * c1 * c1 - 9 * ePrimeSq) * Math.pow(d, 4)) / 24 +
        ((61 + 90 * t1 + 298 * c1 + 45 * t1 * t1 - 252 * ePrimeSq - 3 * c1 * c1) *
          Math.pow(d, 6)) /
          720);

  const lonOrigin = (zoneNumber - 1) * 6 - 180 + 3;
  const lonRad =
    (d -
      ((1 + 2 * t1 + c1) * Math.pow(d, 3)) / 6 +
      ((5 - 2 * c1 + 28 * t1 - 3 * c1 * c1 + 8 * ePrimeSq + 24 * t1 * t1) *
        Math.pow(d, 5)) /
        120) /
    cosFp;

  return {
    lat: (latRad * 180) / Math.PI,
    lon: lonOrigin + (lonRad * 180) / Math.PI,
  };
}

export function getVesselGeographicCoordinates(vessel) {
  const pointLat = Number(vessel?.__point?.lat ?? vessel?.__geo?.lat);
  const pointLon = Number(vessel?.__point?.lon ?? vessel?.__geo?.lon);
  if (
    Number.isFinite(pointLat) &&
    Number.isFinite(pointLon) &&
    Math.abs(pointLat) <= 90 &&
    Math.abs(pointLon) <= 180
  ) {
    return { lat: pointLat, lon: pointLon };
  }

  const projectedNorthing = Number(vessel?.Latitude);
  const projectedEasting = Number(vessel?.Longitude);
  if (
    Number.isFinite(projectedNorthing) &&
    Number.isFinite(projectedEasting) &&
    projectedNorthing > 0 &&
    projectedEasting > 0
  ) {
    return utmToLatLon(projectedEasting, projectedNorthing, 38, "N");
  }

  return null;
}

export function formatGeographicCoordinates(coords) {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lon)) {
    return "-";
  }
  return `${coords.lat.toFixed(6)}, ${coords.lon.toFixed(6)}`;
}
