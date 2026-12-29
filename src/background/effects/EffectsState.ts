import { Item, Vector2 } from "@owlbear-rodeo/sdk";
import { getPluginId } from "../../util/getPluginId";
import { getMetadata } from "../../util/getMetadata";
import { SenseKey, SensesConfig } from "../../types/SensesConfig";

/** Conditions read from attachment names that change how a token sees */
export type Condition =
  | "blinded"
  | "unconscious"
  | "dead"
  | "invisible"
  | "faeriefire";

/** A light shed by a named item, in scene units */
export interface Emitter {
  radius: number;
  angle?: number;
  // Outlines like Faerie Fire glow without lighting the way for the bearer
  outline?: boolean;
}

export interface DarknessZone {
  id: string;
  center: Vector2;
  radius: number;
}

export interface GridInfo {
  dpi: number;
  multiplier: number;
  unit: string;
}

const CONDITIONS: Record<string, Condition> = {
  blinded: "blinded",
  blind: "blinded",
  unconscious: "unconscious",
  dead: "dead",
  invisible: "invisible",
  invisibility: "invisible",
  faeriefire: "faeriefire",
  fairyfire: "faeriefire",
};

// Bright + dim radius from the 5e rules
const EMITTERS: Record<string, Emitter> = {
  candle: { radius: 10 },
  torch: { radius: 40 },
  bonfire: { radius: 40 },
  createbonfire: { radius: 40 },
  campfire: { radius: 40 },
  lamp: { radius: 45 },
  lantern: { radius: 60 },
  hoodedlantern: { radius: 60 },
  bullseyelantern: { radius: 120, angle: 60 },
  light: { radius: 40 },
  continualflame: { radius: 40 },
  dancinglights: { radius: 10 },
  daylight: { radius: 120 },
  faeriefire: { radius: 10, outline: true },
  fairyfire: { radius: 10, outline: true },
};

const DARKNESS_RADIUS = 15;

export const SENSES_KEY = getPluginId("senses");
/** Height level for a named light item, e.g. a lantern hung overhead */
export const GLOW_KEY = getPluginId("glow");
export const INVISIBLE_HIDDEN_KEY = getPluginId("invisible-hidden");

export function normalizeName(name: string) {
  return name
    .toLowerCase()
    .replace(/\.(png|webp|jpe?g|gif|svg|avif)$/, "")
    .replace(/[^a-z]/g, "");
}

export function isDarknessSource(item: Item) {
  return item.type === "IMAGE" && normalizeName(item.name) === "darkness";
}

/** Scene metadata: "lit" when the whole scene is in daylight or other light */
export const SCENE_LIGHTING_KEY = getPluginId("scene-lighting");
export type SceneLighting = "lit" | "dark";

export function readLighting(value: unknown): SceneLighting {
  return value === "lit" ? "lit" : "dark";
}

// Eyes see everything in line of sight in a lit scene
const LIT_SIGHT_FEET = 2000;
// A player token always sees its own space, so it can spot lit areas in the dark
const EYE_FEET = 2.5;

export function hasPlayerVision(item: Item) {
  if (!(SENSES_KEY in item.metadata)) {
    return false;
  }
  const config = getMetadata<SensesConfig>(item.metadata, SENSES_KEY, {});
  return config.playerVision !== false;
}

export function hasVision(item: Item) {
  return getPluginId("light") in item.metadata || hasPlayerVision(item);
}

/** Shown to players, or hidden only because of the Invisible effect */
export function isShown(item: Item) {
  return item.visible || item.metadata[INVISIBLE_HIDDEN_KEY] === true;
}

/** Per reconcile snapshot of every effect in the scene */
export class EffectsState {
  conditions = new Map<string, Set<Condition>>();
  emitters = new Map<string, Emitter>();
  darkness: DarknessZone[] = [];
  items = new Map<string, Item>();
  pxPerUnit: number;
  // Fixed rules distances are in feet
  pxPerFoot: number;
  role: "GM" | "PLAYER";
  lighting: SceneLighting;

  constructor(
    items: Item[],
    grid: GridInfo,
    role: "GM" | "PLAYER",
    lighting: SceneLighting = "dark"
  ) {
    this.pxPerUnit = grid.dpi / (grid.multiplier || 5);
    const unit = grid.unit.toLowerCase();
    const feetPerUnit = unit === "m" ? 3.28084 : unit === "km" ? 3280.84 : unit === "mi" ? 5280 : 1;
    this.pxPerFoot = this.pxPerUnit / feetPerUnit;
    this.role = role;
    this.lighting = lighting;
    for (const item of items) {
      this.items.set(item.id, item);
    }
    for (const item of items) {
      if (item.type !== "IMAGE") {
        continue;
      }
      const name = normalizeName(item.name);
      const parent = item.attachedTo ? this.items.get(item.attachedTo) : undefined;
      // Tokens carry lights attached to them; a candle attached to a table
      // prop still shines from where the candle sits.
      const carried =
        parent !== undefined &&
        (parent.layer === "CHARACTER" || parent.layer === "MOUNT");
      const host = carried ? parent : item;

      const condition = CONDITIONS[name];
      if (condition && parent) {
        let set = this.conditions.get(parent.id);
        if (!set) {
          set = new Set();
          this.conditions.set(parent.id, set);
        }
        set.add(condition);
      }

      // Hidden light and darkness items stay inactive until revealed
      const emitter = EMITTERS[name];
      if (emitter && item.visible) {
        const current = this.emitters.get(host.id);
        if (!current || emitter.radius > current.radius) {
          this.emitters.set(host.id, emitter);
        }
      }

      if (name === "darkness" && item.visible) {
        this.darkness.push({
          id: item.id,
          center: host.position,
          radius: DARKNESS_RADIUS * this.pxPerFoot,
        });
      }
    }
  }

  has(item: Item, condition: Condition) {
    return this.conditions.get(item.id)?.has(condition) ?? false;
  }

  /** Senses converted to pixels */
  senses(item: Item): Record<SenseKey, number> {
    const config = getMetadata<SensesConfig>(item.metadata, SENSES_KEY, {});
    const px = (value: unknown) =>
      typeof value === "number" && value > 0 ? value * this.pxPerUnit : 0;
    return {
      darkvision: px(config.darkvision),
      blindsight: px(config.blindsight),
      truesight: px(config.truesight),
      tremorsense: px(config.tremorsense),
      devilsSight: px(config.devilsSight),
    };
  }

  inDarkness(position: Vector2) {
    return this.darkness.some(
      (zone) => distance(zone.center, position) <= zone.radius
    );
  }

  /** Light shed by items on or as this item, in pixels */
  emitter(item: Item): Emitter | null {
    const emitter = this.emitters.get(item.id);
    if (!emitter || this.inDarkness(item.position)) {
      return null;
    }
    return {
      radius: emitter.radius * this.pxPerFoot,
      angle: emitter.angle,
      outline: emitter.outline,
    };
  }

  /**
   * Vision range of a token after senses and effects, in pixels.
   * `eyes` is false for environment lights, which scene lighting doesn't extend.
   */
  visionRadius(item: Item, base: number, eyes = true) {
    if (this.has(item, "dead") || this.has(item, "unconscious")) {
      return 0;
    }
    const s = this.senses(item);
    const nonSight = Math.max(s.blindsight, s.tremorsense);
    if (this.has(item, "blinded")) {
      return nonSight;
    }
    if (this.inDarkness(item.position)) {
      return Math.max(nonSight, s.devilsSight, s.truesight);
    }
    const carried = this.emitter(item);
    const lit = eyes && this.lighting === "lit" ? LIT_SIGHT_FEET * this.pxPerFoot : 0;
    const eye = hasPlayerVision(item) ? EYE_FEET * this.pxPerFoot : 0;
    return Math.max(
      base,
      lit,
      eye,
      s.darkvision,
      s.devilsSight,
      s.truesight,
      nonSight,
      carried && carried.angle === undefined && !carried.outline
        ? carried.radius
        : 0
    );
  }

  /** Whether a token can currently use its eyes */
  canSee(item: Item) {
    return !(
      this.has(item, "dead") ||
      this.has(item, "unconscious") ||
      this.has(item, "blinded")
    );
  }
}

export function distance(a: Vector2, b: Vector2) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
