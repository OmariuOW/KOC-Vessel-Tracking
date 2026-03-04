import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Stack,
  Typography,
} from "@mui/material";
import AccessTimeOutlinedIcon from "@mui/icons-material/AccessTimeOutlined";
import ConfirmationNumberOutlinedIcon from "@mui/icons-material/ConfirmationNumberOutlined";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import LocalShippingOutlinedIcon from "@mui/icons-material/LocalShippingOutlined";
import PlaceOutlinedIcon from "@mui/icons-material/PlaceOutlined";
import { FIELD_ICON_MAP, ROW_GAP } from "../constants";
import { formatValue, getPortCallHeaderTitle } from "../utils";

function LabelWithIcon({ icon: IconComponent, text, sx }) {
  return (
    <Stack direction="row" alignItems="center" spacing={0.5} sx={{ minWidth: 0, ...sx }}>
      <IconComponent sx={{ fontSize: 14, color: "text.secondary" }} />
      <Typography
        variant="caption"
        sx={{
          color: "text.secondary",
          whiteSpace: "nowrap",
          overflow: "hidden",
          textOverflow: "ellipsis",
        }}
      >
        {text}
      </Typography>
    </Stack>
  );
}

function PortCallRow({
  index,
  style,
  rows,
  detailFields,
  expandedRowKey,
  isMobile,
  onToggleRow,
}) {
  const portCall = rows[index];
  if (!portCall) {
    return null;
  }

  const isExpanded = expandedRowKey === portCall.__rowKey;
  const innerHeight =
    typeof style.height === "number"
      ? `${Math.max(style.height - ROW_GAP, 0)}px`
      : `calc(100% - ${ROW_GAP}px)`;

  return (
    <Box style={style}>
      <Box
        sx={{
          height: innerHeight,
          boxSizing: "border-box",
          pb: `${ROW_GAP}px`,
        }}
      >
        <Accordion
          elevation={2}
          expanded={isExpanded}
          onChange={(_event, nextExpanded) =>
            onToggleRow(portCall.__rowKey, nextExpanded)
          }
          TransitionProps={{ unmountOnExit: true }}
          sx={{
            height: "100%",
            m: 0,
            "&.Mui-expanded": {
              m: 0,
            },
            "&:before": {
              display: "none",
            },
          }}
        >
          <AccordionSummary
            expandIcon={<ExpandMoreIcon />}
            sx={{
              minHeight: 0,
              "&.Mui-expanded": {
                minHeight: 0,
              },
              "& .MuiAccordionSummary-content": {
                my: 0.9,
              },
              "& .MuiAccordionSummary-content.Mui-expanded": {
                my: 0.9,
              },
            }}
          >
            <Stack
              direction={isMobile ? "column" : "row"}
              justifyContent="space-between"
              alignItems={isMobile ? "stretch" : "flex-start"}
              spacing={isMobile ? 0.5 : 1}
              sx={{ width: "100%" }}
            >
              <Box sx={{ minWidth: 0, width: "100%" }}>
                <Stack direction="row" alignItems="center" spacing={0.6}>
                  <PlaceOutlinedIcon
                    sx={{ fontSize: 16, color: "primary.main" }}
                  />
                  <Typography
                    variant="subtitle2"
                    sx={{
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                    }}
                  >
                    {getPortCallHeaderTitle(portCall)}
                  </Typography>
                </Stack>
                <Stack
                  direction="row"
                  spacing={1.2}
                  sx={{ mt: 0.3, flexWrap: "wrap", rowGap: 0.4 }}
                >
                  <LabelWithIcon
                    icon={LocalShippingOutlinedIcon}
                    text={formatValue(portCall?.event)}
                  />
                  <LabelWithIcon
                    icon={PlaceOutlinedIcon}
                    text={`Port: ${formatValue(portCall?.port)}`}
                  />
                  <LabelWithIcon
                    icon={ConfirmationNumberOutlinedIcon}
                    text={`IMO: ${formatValue(portCall?.imo)}`}
                  />
                </Stack>
              </Box>
              <LabelWithIcon
                icon={AccessTimeOutlinedIcon}
                text={formatValue(portCall?.timestamp, true)}
                sx={{ alignSelf: isMobile ? "flex-start" : "auto" }}
              />
            </Stack>
          </AccordionSummary>
          <AccordionDetails sx={{ pt: 0 }}>
            <Stack spacing={0.65}>
              {detailFields.map((field) => {
                const IconComponent = FIELD_ICON_MAP[field.key];
                return (
                  <Stack
                    key={field.key}
                    direction={isMobile ? "column" : "row"}
                    justifyContent="space-between"
                    spacing={isMobile ? 0.35 : 2}
                  >
                    <Stack
                      direction="row"
                      alignItems="center"
                      spacing={0.5}
                      sx={{ minWidth: 0 }}
                    >
                      {IconComponent ? (
                        <IconComponent
                          sx={{ fontSize: 14, color: "text.secondary" }}
                        />
                      ) : null}
                      <Typography
                        variant="caption"
                        sx={{ color: "text.secondary", flexShrink: 0 }}
                      >
                        {field.label}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="body2"
                      sx={{
                        fontWeight: 600,
                        textAlign: isMobile ? "left" : "right",
                        wordBreak: "break-word",
                      }}
                    >
                      {formatValue(portCall?.[field.key], field.isDate)}
                    </Typography>
                  </Stack>
                );
              })}
            </Stack>
          </AccordionDetails>
        </Accordion>
      </Box>
    </Box>
  );
}

export default PortCallRow;
