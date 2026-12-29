import OBR, { Image, Item } from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";
import { importUvtt, UvttFile } from "../uvtt/importUvtt";
import { setSceneLighting } from "./createSceneLighting";
import {
  describeSetting,
  parseSetting,
  settingLighting,
} from "../util/sceneSetting";

/**
 * Scenes prepared outside Owlbear can't know their map's item id or position,
 * so they carry a hidden marker holding the UVTT data and/or the scene's
 * setting ("covered, night, moonlit"). The first GM to open the scene imports
 * it against the real map, sets the scene lighting and removes the marker.
 */
const PENDING_KEY = getPluginId("uvtt-pending");

interface Pending {
  mapName?: string;
  uvtt?: UvttFile;
  setting?: string;
}

const claimed = new Set<string>();

function findMap(items: Item[], name: string | undefined) {
  const maps = items.filter(
    (item): item is Image => item.type === "IMAGE" && item.layer === "MAP"
  );
  return maps.find((map) => map.name === name) ?? (maps.length === 1 ? maps[0] : null);
}

async function processPending(items: Item[]) {
  const markers = items.filter(
    (item) => PENDING_KEY in item.metadata && !claimed.has(item.id)
  );
  for (const marker of markers) {
    const pending = marker.metadata[PENDING_KEY] as Pending;
    const map = findMap(items, pending?.mapName);
    if (!pending || (!pending.uvtt && !pending.setting) || (pending.uvtt && !map)) {
      continue;
    }
    claimed.add(marker.id);
    const label = map?.name ?? "Scene";
    try {
      await OBR.scene.items.deleteItems([marker.id]);
      if (pending.uvtt && map) {
        const result = await importUvtt(map.id, pending.uvtt, {
          walls: true,
          doors: true,
          lights: true,
          fitGrid: true,
          replace: true,
          lighting: true,
          setting: pending.setting,
        });
        const lighting = result.sceneLighting
          ? `; scene is ${result.sceneLighting === "lit" ? "Lit" : "Dark"} (${result.lightingReason})`
          : "";
        await OBR.notification.show(
          `${label}: added ${result.walls} walls, ${result.doors} doors, ${result.lights} lights${lighting}`,
          "SUCCESS"
        );
      } else {
        const setting = parseSetting(pending.setting);
        if (setting) {
          const lighting = settingLighting(setting);
          await setSceneLighting(lighting);
          await OBR.notification.show(
            `${label} is ${lighting === "lit" ? "Lit" : "Dark"} (${describeSetting(setting)})`,
            "INFO"
          );
        }
      }
    } catch (error) {
      await OBR.notification.show(
        `Scene setup for ${label} failed: ${
          error instanceof Error ? error.message : String(error)
        }`,
        "ERROR"
      );
    }
  }
}

export function createUvttAutoImport() {
  let unsubscribe: (() => void) | null = null;
  async function start(ready: boolean) {
    unsubscribe?.();
    unsubscribe = null;
    if (!ready || (await OBR.player.getRole()) !== "GM") {
      return;
    }
    unsubscribe = OBR.scene.items.onChange(processPending);
    await processPending(await OBR.scene.items.getItems());
  }
  OBR.scene.onReadyChange(start);
  OBR.scene.isReady().then(start);
}
