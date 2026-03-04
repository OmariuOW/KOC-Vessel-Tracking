import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import AltRouteOutlinedIcon from "@mui/icons-material/AltRouteOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import PublicOutlinedIcon from "@mui/icons-material/PublicOutlined";

export const PORT_CALLS_API_URL =
  "https://dev.openware.com.kw/KOC/Marine/api/portcalls";

export const PORT_CALL_FIELDS = [
  { key: "mmsi", label: "MMSI" },
  { key: "imo", label: "IMO" },
  { key: "locode", label: "LOCODE" },
  { key: "event", label: "Event" },
  { key: "timestamp", label: "Timestamp", isDate: true },
  { key: "port", label: "Port" },
  { key: "country", label: "Country" },
  { key: "voyageLocode", label: "Voyage LOCODE" },
  { key: "departure", label: "Departure", isDate: true },
  { key: "lastPort", label: "Last Port" },
  { key: "lastCountry", label: "Last Country" },
];

export const HEADER_FIELD_KEYS = new Set([
  "event",
  "port",
  "country",
  "timestamp",
  "mmsi",
  "imo",
]);

export const FIELD_ICON_MAP = {
  mmsi: ConfirmationNumberOutlinedIcon,
  imo: ConfirmationNumberOutlinedIcon,
  locode: AltRouteOutlinedIcon,
  event: LocalShippingOutlinedIcon,
  timestamp: AccessTimeOutlinedIcon,
  port: PlaceOutlinedIcon,
  country: PublicOutlinedIcon,
  voyageLocode: AltRouteOutlinedIcon,
  departure: AccessTimeOutlinedIcon,
  lastPort: PlaceOutlinedIcon,
  lastCountry: PublicOutlinedIcon,
};

export const EVENT_FILTER_TABS = {
  ALL: "all",
  ARRIVAL: "arrival",
  DEPARTURE: "departure",
};

export const ROW_GAP = 4;
export const COLLAPSED_ROW_HEIGHT = 112;
export const EXPANDED_ROW_HEIGHT = 272;
export const MOBILE_COLLAPSED_ROW_HEIGHT = 146;
export const MOBILE_EXPANDED_ROW_HEIGHT = 388;
