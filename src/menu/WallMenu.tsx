import Stack from "@mui/material/Stack";
import FormControl from "@mui/material/FormControl";
import FormLabel from "@mui/material/FormLabel";
import Skeleton from "@mui/material/Skeleton";
import styled from "@mui/material/styles/styled";
import OBR, { Item } from "@owlbear-rodeo/sdk";
import { useEffect, useState } from "react";
import { getPluginId } from "../util/getPluginId";
import { getMetadata } from "../util/getMetadata";
import { getElevation } from "../util/getElevation";
import { WallConfig } from "../types/WallConfig";
import { ElevationField } from "./util/ElevationField";

const SmallLabel = styled(FormLabel)({
  fontSize: "0.75rem",
  marginBottom: 4,
});

export function WallMenu() {
  const [items, setItems] = useState<Item[] | null>(null);
  useEffect(() => {
    let mounted = true;
    let selection: string[] = [];
    const initialize = async () => {
      selection = (await OBR.player.getSelection()) ?? [];
      const items = await OBR.scene.items.getItems(selection);
      if (mounted) {
        setItems(items);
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

  if (!items) {
    return (
      <Stack px={2} py={1} gap={0.5}>
        <Skeleton height={17.25} width={40} />
        <Skeleton variant="rectangular" height={40} sx={{ borderRadius: 0.5 }} />
      </Stack>
    );
  }

  const first = items[0];
  const value = first
    ? getElevation(
        getMetadata<WallConfig>(first.metadata, getPluginId("wall"), {})
          .elevation
      )
    : 0;

  async function handleChange(value: number) {
    const elevation = getElevation(value);
    await OBR.scene.items.updateItems(items ?? [], (items) => {
      for (const item of items) {
        const { elevation: _old, ...rest } = getMetadata<WallConfig>(
          item.metadata,
          getPluginId("wall"),
          {}
        );
        if (elevation === 0 && Object.keys(rest).length === 0) {
          delete item.metadata[getPluginId("wall")];
        } else {
          item.metadata[getPluginId("wall")] =
            elevation === 0 ? rest : { ...rest, elevation };
        }
      }
    });
  }

  return (
    <Stack px={2} py={1}>
      <FormControl fullWidth>
        <SmallLabel>Wall Height</SmallLabel>
        <ElevationField
          aria-label="Wall Height"
          value={value}
          onChange={handleChange}
        />
      </FormControl>
    </Stack>
  );
}
