import OBR, { Item } from "@owlbear-rodeo/sdk";
import { SENSES_KEY } from "./effects/EffectsState";
import { SenseKey, SensesConfig } from "../types/SensesConfig";

/**
 * Library images can't carry metadata, so prep tools describe a token's senses
 * in its description instead, e.g.
 * "Assets/Tokens/PCs/Ifrix.png | senses: darkvision 60 ft. | vision: party".
 * The GM's client turns that into Senses settings the first time the token is
 * placed. Tokens that already have Senses settings are left alone.
 */
const SENSE_NAMES: Record<string, SenseKey> = {
  darkvision: "darkvision",
  blindsight: "blindsight",
  truesight: "truesight",
  tremorsense: "tremorsense",
  devilssight: "devilsSight",
};

const SENSE_PATTERN = /([a-z' ]+?)\s+(\d+)\s*(ft|feet|m)?\b/g;

export function parseSensesDescription(
  description: string,
  feetPerUnit: number
): SensesConfig | null {
  const fields = new Map<string, string>();
  for (const part of description.split("|")) {
    const index = part.indexOf(":");
    if (index > 0) {
      fields.set(
        part.slice(0, index).trim().toLowerCase(),
        part.slice(index + 1).trim().toLowerCase()
      );
    }
  }
  if (!fields.has("senses") && !fields.has("vision")) {
    return null;
  }
  const config: SensesConfig = {
    playerVision: fields.get("vision") === "party",
  };
  for (const match of (fields.get("senses") ?? "").matchAll(SENSE_PATTERN)) {
    const key = SENSE_NAMES[match[1].replace(/[^a-z]/g, "")];
    if (key) {
      const feet = match[3] === "m" ? Number(match[2]) * 3.28084 : Number(match[2]);
      config[key] = Math.round(feet / feetPerUnit);
    }
  }
  return config;
}

async function feetPerUnit() {
  const scale = await OBR.scene.grid.getScale();
  const unit = scale.parsed.unit.toLowerCase();
  return unit === "m" ? 3.28084 : unit === "km" ? 3280.84 : unit === "mi" ? 5280 : 1;
}

let busy = false;
async function apply(items: Item[]) {
  if (busy) {
    return;
  }
  const pending = items.filter(
    (item) =>
      item.type === "IMAGE" &&
      item.layer === "CHARACTER" &&
      !(SENSES_KEY in item.metadata) &&
      /\b(senses|vision):/i.test(item.description ?? "")
  );
  if (pending.length === 0) {
    return;
  }
  busy = true;
  try {
    const perUnit = await feetPerUnit();
    await OBR.scene.items.updateItems(
      pending.map((item) => item.id),
      (items) => {
        for (const item of items) {
          const config = parseSensesDescription(item.description ?? "", perUnit);
          if (config && !(SENSES_KEY in item.metadata)) {
            item.metadata[SENSES_KEY] = config;
          }
        }
      }
    );
  } finally {
    busy = false;
  }
}

export function createTokenSenses() {
  let unsubscribe: (() => void) | null = null;
  async function start(ready: boolean) {
    unsubscribe?.();
    unsubscribe = null;
    if (!ready || (await OBR.player.getRole()) !== "GM") {
      return;
    }
    unsubscribe = OBR.scene.items.onChange(apply);
    await apply(await OBR.scene.items.getItems());
  }
  OBR.scene.onReadyChange(start);
  OBR.scene.isReady().then(start);
}
