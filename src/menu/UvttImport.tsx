import Stack from "@mui/material/Stack";
import Button from "@mui/material/Button";
import Checkbox from "@mui/material/Checkbox";
import FormControlLabel from "@mui/material/FormControlLabel";
import Typography from "@mui/material/Typography";
import OBR from "@owlbear-rodeo/sdk";
import { ChangeEvent, useState } from "react";
import {
  importUvtt,
  parseUvtt,
  UvttFile,
  UvttOptions,
} from "../uvtt/importUvtt";
import { getPluginId } from "../util/getPluginId";

const mapId = new URLSearchParams(window.location.search).get("item") ?? "";

export function UvttImport() {
  const [file, setFile] = useState<{ name: string; data: UvttFile } | null>(
    null
  );
  const [options, setOptions] = useState<UvttOptions>({
    walls: true,
    doors: true,
    lights: true,
    fitGrid: true,
    replace: true,
    lighting: true,
  });
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0];
    if (!selected) {
      return;
    }
    try {
      const data = parseUvtt(await selected.text());
      setFile({ name: selected.name, data });
      const walls =
        (data.line_of_sight?.length ?? 0) +
        (data.objects_line_of_sight?.length ?? 0);
      setStatus(
        `${walls} walls, ${data.portals?.length ?? 0} doors, ${
          data.lights?.length ?? 0
        } lights${data.dynamic_fog_elevation ? ", with heights" : ""}`
      );
    } catch (error) {
      setFile(null);
      setStatus(error instanceof Error ? error.message : "Could not read file");
    }
  }

  async function handleImport() {
    if (!file) {
      return;
    }
    setBusy(true);
    try {
      const result = await importUvtt(mapId, file.data, options);
      const lit = result.sceneLighting
        ? `; scene set to ${result.sceneLighting === "lit" ? "Lit" : "Dark"} (${result.lightingReason})`
        : "";
      const summary = `Imported ${result.walls} walls, ${result.doors} doors, ${result.lights} lights${lit}`;
      await OBR.notification.show(summary, "SUCCESS");
      await OBR.popover.close(getPluginId("uvtt-import"));
    } catch (error) {
      setStatus(error instanceof Error ? error.message : "Import failed");
      setBusy(false);
    }
  }

  function toggle(key: Exclude<keyof UvttOptions, "setting">, label: string) {
    return (
      <FormControlLabel
        control={
          <Checkbox
            size="small"
            checked={options[key]}
            onChange={(event) =>
              setOptions({ ...options, [key]: event.target.checked })
            }
          />
        }
        label={label}
        sx={{ height: 28 }}
      />
    );
  }

  return (
    <Stack px={2} py={1.5} gap={1}>
      <Typography variant="subtitle1">Import UVTT</Typography>
      <Button variant="outlined" component="label" size="small">
        {file ? file.name : "Choose .uvtt / .dd2vtt file"}
        <input
          type="file"
          accept=".uvtt,.dd2vtt,.df2vtt,.json"
          hidden
          onChange={handleFile}
        />
      </Button>
      <Stack>
        {toggle("walls", "Walls")}
        {toggle("doors", "Doors")}
        {toggle("lights", "Lights")}
        {toggle("fitGrid", "Fit map grid to file")}
        {toggle("replace", "Replace previous import")}
        {toggle("lighting", "Scene lighting from file")}
      </Stack>
      <Typography variant="caption" color="text.secondary" minHeight={20}>
        {status}
      </Typography>
      <Button
        variant="contained"
        disabled={!file || busy || !mapId}
        onClick={handleImport}
      >
        {busy ? "Importing..." : "Import"}
      </Button>
    </Stack>
  );
}
