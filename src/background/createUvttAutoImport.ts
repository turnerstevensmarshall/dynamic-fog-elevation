import OBR, { Image, Item } from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";
import { importUvtt, UvttFile } from "../uvtt/importUvtt";

/**
 * Scenes prepared outside Owlbear can't know their map's item id or position,
 * so they carry a hidden marker holding the UVTT data. The first GM to open the
 * scene imports it against the real map and removes the marker.
 */
const PENDING_KEY = getPluginId("uvtt-pending");

interface Pending {
  mapName?: string;
  uvtt?: UvttFile;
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
    if (!pending?.uvtt || !map) {
      continue;
    }
    claimed.add(marker.id);
    try {
      await OBR.scene.items.deleteItems([marker.id]);
      const result = await importUvtt(map.id, pending.uvtt, {
        walls: true,
        doors: true,
        lights: true,
        fitGrid: true,
        replace: true,
      });
      await OBR.notification.show(
        `${map.name}: added ${result.walls} walls, ${result.doors} doors, ${result.lights} lights`,
        "SUCCESS"
      );
    } catch (error) {
      await OBR.notification.show(
        `UVTT import for ${map.name} failed: ${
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
