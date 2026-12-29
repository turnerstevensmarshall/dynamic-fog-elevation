import OBR, { Item } from "@owlbear-rodeo/sdk";
import {
  distance,
  EffectsState,
  hasVision,
  INVISIBLE_HIDDEN_KEY,
  isShown,
} from "./EffectsState";

let pending = false;
let queued: [Item[], EffectsState] | null = null;

/**
 * Hide tokens with the Invisible effect unless Faerie Fire outlines them or a
 * token with Truesight is in range. Only the GM writes this shared state, and
 * only tokens hidden here are revealed again.
 */
export async function syncInvisibility(items: Item[], effects: EffectsState) {
  if (effects.role !== "GM") {
    return;
  }
  if (pending) {
    // Re-check with the newest scene once the current write lands
    queued = [items, effects];
    return;
  }

  const hide: string[] = [];
  const show: string[] = [];
  for (const item of items) {
    const flagged = item.metadata[INVISIBLE_HIDDEN_KEY] === true;
    const wantsHidden =
      effects.has(item, "invisible") &&
      !effects.has(item, "faeriefire") &&
      !seenByTruesight(item, effects);
    if (wantsHidden && !flagged && item.visible) {
      hide.push(item.id);
    } else if (!wantsHidden && flagged) {
      show.push(item.id);
    }
  }

  if (hide.length === 0 && show.length === 0) {
    return;
  }

  pending = true;
  try {
    await OBR.scene.items.updateItems([...hide, ...show], (items) => {
      for (const item of items) {
        if (hide.includes(item.id)) {
          item.visible = false;
          item.metadata[INVISIBLE_HIDDEN_KEY] = true;
        } else {
          item.visible = true;
          delete item.metadata[INVISIBLE_HIDDEN_KEY];
        }
      }
    });
  } finally {
    pending = false;
    const next = queued;
    queued = null;
    if (next) {
      syncInvisibility(...next);
    }
  }
}

function seenByTruesight(target: Item, effects: EffectsState) {
  for (const item of effects.items.values()) {
    if (
      item.id === target.id ||
      !hasVision(item) ||
      !isShown(item) ||
      !effects.canSee(item)
    ) {
      continue;
    }
    const truesight = effects.senses(item).truesight;
    if (truesight > 0 && distance(item.position, target.position) <= truesight) {
      return true;
    }
  }
  return false;
}