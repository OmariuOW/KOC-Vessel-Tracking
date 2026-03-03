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
