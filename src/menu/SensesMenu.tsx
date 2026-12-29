import Stack from "@mui/material/Stack";
import FormControl from "@mui/material/FormControl";
import FormControlLabel from "@mui/material/FormControlLabel";
import FormLabel from "@mui/material/FormLabel";
import InputAdornment from "@mui/material/InputAdornment";
import Skeleton from "@mui/material/Skeleton";
import Switch from "@mui/material/Switch";
import styled from "@mui/material/styles/styled";
import OBR, { GridScale, Item } from "@owlbear-rodeo/sdk";
import { useEffect, useState } from "react";
import { getPluginId } from "../util/getPluginId";
import { getMetadata } from "../util/getMetadata";
import { SENSE_KEYS, SenseKey, SensesConfig } from "../types/SensesConfig";
import NumberField from "./util/NumberField";

const SmallLabel = styled(FormLabel)({
  fontSize: "0.75rem",
  marginBottom: 4,
});

const SENSES_KEY = getPluginId("senses");

const LABELS: Record<(typeof SENSE_KEYS)[number], string> = {
  darkvision: "Darkvision",
  blindsight: "Blindsight",
  truesight: "Truesight",
  tremorsense: "Tremorsense",
  devilsSight: "Devil's Sight",
};

export function SensesMenu() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [scale, setScale] = useState<GridScale | null>(null);
  useEffect(() => {
    let mounted = true;
    let selection: string[] = [];
    const initialize = async () => {
      selection = (await OBR.player.getSelection()) ?? [];
      const [items, scale] = await Promise.all([
        OBR.scene.items.getItems(selection),
        OBR.scene.grid.getScale(),
      ]);
      if (mounted) {
        setItems(items);
        setScale(scale);
      }
    };
    initialize();
    const unsubscribe = OBR.scene.items.onChange((items) => {
      if (mounted) {
        setItems(items.filter((item) => selection.includes(item.id)));
      }
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  if (!items || !scale) {
    return (
      <Stack px={2} py={1} gap={0.5}>
        <Skeleton height={38} />
        <Skeleton variant="rectangular" height={40} sx={{ borderRadius: 0.5 }} />
        <Skeleton variant="rectangular" height={40} sx={{ borderRadius: 0.5 }} />
      </Stack>
    );
  }

  const first = items[0];
  const config = first
    ? getMetadata<SensesConfig>(first.metadata, SENSES_KEY, {})
    : {};
  const enabled = first
    ? SENSES_KEY in first.metadata && config.playerVision !== false
    : false;

  async function handleEnabled(value: boolean) {
    await OBR.scene.items.updateItems(items ?? [], (items) => {
      for (const item of items) {
        const current = getMetadata<SensesConfig>(
          item.metadata,
          SENSES_KEY,
          {}
        );
        // Keep the senses when vision is turned off so NPCs remember them
        item.metadata[SENSES_KEY] = { ...current, playerVision: value };
      }
    });
  }

  async function handleChange(key: SenseKey, value: number) {
    await OBR.scene.items.updateItems(items ?? [], (items) => {
      for (const item of items) {
        const current = getMetadata<SensesConfig>(
          item.metadata,
          SENSES_KEY,
          {}
        );
        const next: SensesConfig = { ...current };
        if (!(SENSES_KEY in item.metadata)) {
          // Recording senses doesn't grant players this token's view
          next.playerVision = false;
        }
        if (value > 0) {
          next[key] = value;
        } else {
          delete next[key];
        }
        item.metadata[SENSES_KEY] = next;
      }
    });
  }

  return (
    <Stack px={2} py={1}>
      <FormControlLabel
        control={
          <Switch
            size="small"
            checked={enabled}
            onChange={(_, checked) => handleEnabled(checked)}
          />
        }
        label="Player vision"
        slotProps={{ typography: { fontSize: "0.875rem" } }}
        sx={{ mb: 1 }}
      />
      <Stack direction="row" flexWrap="wrap" columnGap={1} rowGap={1}>
        {SENSE_KEYS.map((key) => (
          <FormControl key={key} sx={{ width: "calc(50% - 4px)" }}>
            <SmallLabel>{LABELS[key]}</SmallLabel>
            <NumberField
              aria-label={LABELS[key]}
              variant="outlined"
              size="small"
              autoComplete="off"
              value={config[key] ?? 0}
              min={0}
              step={scale.parsed.multiplier}
              numberToText={(value) => `${Math.round(value)}`}
              onChange={(value) => handleChange(key, value)}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      {scale.parsed.unit}
                    </InputAdornment>
                  ),
                },
              }}
            />
          </FormControl>
        ))}
      </Stack>
    </Stack>
  );
}