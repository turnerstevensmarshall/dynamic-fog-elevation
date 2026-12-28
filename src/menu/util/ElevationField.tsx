import InputAdornment from "@mui/material/InputAdornment";
import NumberField from "./NumberField";
import { getElevation, MAX_ELEVATION } from "../../util/getElevation";

export function ElevationField({
  value,
  onChange,
  "aria-label": ariaLabel,
}: {
  value: number;
  onChange: (value: number) => void;
  "aria-label": string;
}) {
  return (
    <NumberField
      aria-label={ariaLabel}
      variant="outlined"
      size="small"
      autoComplete="off"
      value={value}
      min={0}
      max={MAX_ELEVATION}
      step={1}
      numberToText={(value) => `${getElevation(value)}`}
      textToNumber={(text) => Math.round(parseFloat(text))}
      onChange={(value) => onChange(getElevation(value))}
      slotProps={{
        input: {
          endAdornment: <InputAdornment position="end">level</InputAdornment>,
        },
      }}
    />
  );
}
