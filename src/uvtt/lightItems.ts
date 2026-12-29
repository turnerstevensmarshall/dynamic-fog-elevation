import { buildImage, Image, Vector2 } from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";
import { getElevation } from "../util/getElevation";
import { GLOW_KEY } from "../background/effects/EffectsState";
import { LightConfig } from "../types/LightConfig";

/**
 * Map lights become real items: a "Lantern" item on the map lights like the
 * Lantern a PC carries (the 5e radius from the effects rules), can be moved,
 * and goes out when hidden. Lights with no 5e source (embers, a glowing ward)
 * keep their own range on a custom secondary light.
 */
interface LightSource {
  name: string;
  icon: string;
}

// Longest names first so "hooded lantern" wins over "lantern"
const SOURCES: [string, LightSource][] = [
  ["hooded lantern", { name: "Hooded Lantern", icon: "hooded-lantern" }],
  ["bullseye lantern", { name: "Bullseye Lantern", icon: "bullseye-lantern" }],
  ["continual flame", { name: "Continual Flame", icon: "glow" }],
  ["dancing lights", { name: "Dancing Lights", icon: "glow" }],
  ["candle", { name: "Candle", icon: "candle" }],
  ["torch", { name: "Torch", icon: "torch" }],
  ["bonfire", { name: "Bonfire", icon: "bonfire" }],
  ["campfire", { name: "Campfire", icon: "campfire" }],
  ["lantern", { name: "Lantern", icon: "lantern" }],
  ["lamp", { name: "Lamp", icon: "lamp" }],
  ["daylight", { name: "Daylight", icon: "glow" }],
];

const ICON_PIXELS = 128;

export function lightSource(label: string): LightSource | null {
  const text = label.toLowerCase();
  for (const [key, source] of SOURCES) {
    if (text.includes(key)) {
      return source;
    }
  }
  return null;
}

function iconUrl(icon: string) {
  return new URL(
    `${import.meta.env.BASE_URL}lights/${icon}.png`,
    window.location.href
  ).href;
}

/** Ward, rune and magic glows read as cold light; everything else as firelight */
function customIcon(label: string, color?: string) {
  if (/ward|rune|arcane|magic|moon|glass|crystal|sigil/i.test(label)) {
    return "glow-blue";
  }
  if (color && /^(ff)?[0-9a-f]{6}$/i.test(color)) {
    const rgb = color.slice(-6);
    const [r, , b] = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16));
    if (b > r) {
      return "glow-blue";
    }
  }
  return "glow";
}

export interface LightItemOptions {
  position: Vector2;
  label: string;
  /** Range for lights with no 5e source, in scene pixels */
  customRadius: number;
  elevation?: number;
  soft?: boolean;
  color?: string;
  attachedTo?: string;
  metadata?: Record<string, unknown>;
}

export function buildLightItem(options: LightItemOptions): Image {
  const source = lightSource(options.label);
  const icon = source ? source.icon : customIcon(options.label, options.color);
  const metadata: Record<string, unknown> = { ...(options.metadata ?? {}) };
  const elevation = getElevation(options.elevation);
  if (source) {
    if (elevation > 0) {
      metadata[GLOW_KEY] = { elevation };
    }
  } else {
    const config: LightConfig = {
      attenuationRadius: options.customRadius,
      sourceRadius: 0,
      falloff: options.soft === false ? 0.2 : 1.5,
      innerAngle: 360,
      outerAngle: 360,
      lightType: "SECONDARY",
    };
    if (elevation > 0) {
      config.elevation = elevation;
    }
    metadata[getPluginId("light")] = config;
  }
  // Half a grid square, centered on the light
  const builder = buildImage(
    {
      url: iconUrl(icon),
      width: ICON_PIXELS,
      height: ICON_PIXELS,
      mime: "image/png",
    },
    {
      dpi: ICON_PIXELS * 2,
      offset: { x: ICON_PIXELS / 2, y: ICON_PIXELS / 2 },
    }
  )
    // The effects rules find light sources by item name
    .name(source ? source.name : options.label)
    .description(options.label)
    .position(options.position)
    .layer("PROP")
    .locked(true)
    .metadata(metadata);
  if (options.attachedTo) {
    builder.attachedTo(options.attachedTo);
  }
  return builder.build();
}
