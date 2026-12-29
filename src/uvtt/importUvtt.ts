import OBR, {
  buildCurve,
  buildLine,
  Image,
  Item,
  Math2,
  MathM,
  Vector2,
} from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";
import { getElevation } from "../util/getElevation";
import { Door } from "../types/Door";
import { buildLightItem } from "./lightItems";
import { SceneLighting } from "../background/effects/EffectsState";
import { setSceneLighting } from "../background/createSceneLighting";
import {
  describeSetting,
  parseSetting,
  settingLighting,
} from "../util/sceneSetting";

export interface UvttFile {
  resolution: {
    map_origin?: Vector2;
    map_size: Vector2;
    pixels_per_grid?: number;
  };
  line_of_sight?: Vector2[][];
  objects_line_of_sight?: Vector2[][];
  portals?: {
    position?: Vector2;
    bounds: Vector2[];
    closed?: boolean;
  }[];
  lights?: {
    position: Vector2;
    range?: number;
    intensity?: number;
  }[];
  environment?: {
    ambient_light?: string;
  };
  /** Optional per-entry levels for this extension, parallel to the arrays above */
  dynamic_fog_elevation?: {
    /** Where and when the scene happens, e.g. "covered, night, moonlit" */
    setting?: string;
    /** Scene lighting: "lit" for daylight or bright interiors, "dark" otherwise */
    lighting?: string;
    line_of_sight?: number[];
    objects_line_of_sight?: number[];
    portals?: number[];
    lights?: number[];
    light_soft_edges?: boolean[];
    labels?: {
      line_of_sight?: string[];
      objects_line_of_sight?: string[];
      portals?: string[];
      lights?: string[];
    };
  };
}

export interface UvttOptions {
  walls: boolean;
  doors: boolean;
  lights: boolean;
  fitGrid: boolean;
  replace: boolean;
  lighting: boolean;
  /** Overrides the file's setting, e.g. from the session note */
  setting?: string;
}

export interface UvttResult {
  walls: number;
  doors: number;
  lights: number;
  removed: number;
  sceneLighting: SceneLighting | null;
  /** Why the scene got its lighting, e.g. "covered, moonlit night: dark" */
  lightingReason: string | null;
}

/** Metadata key marking items created by the importer, keyed to the map */
export const UVTT_KEY = getPluginId("uvtt");

export function parseUvtt(text: string): UvttFile {
  const data = JSON.parse(text);
  const size = data?.resolution?.map_size;
  if (
    !size ||
    typeof size.x !== "number" ||
    typeof size.y !== "number" ||
    size.x <= 0 ||
    size.y <= 0
  ) {
    throw new Error("Not a UVTT file (missing resolution.map_size)");
  }
  return data as UvttFile;
}

/**
 * Scene lighting, in order: a setting passed in (from the session note), the
 * file's `dynamic_fog_elevation.setting`, its explicit `lighting`, and last the
 * UVTT ambient light colour (lit when at least moderately bright).
 */
export function uvttLighting(
  uvtt: UvttFile,
  override?: string
): { lighting: SceneLighting; reason: string } | null {
  const extra = uvtt.dynamic_fog_elevation;
  for (const value of [override, extra?.setting]) {
    const setting = parseSetting(value);
    if (setting) {
      return { lighting: settingLighting(setting), reason: describeSetting(setting) };
    }
  }
  const explicit = extra?.lighting?.toLowerCase();
  if (explicit === "lit" || explicit === "dark") {
    return { lighting: explicit, reason: "set in file" };
  }
  const hex = uvtt.environment?.ambient_light;
  if (typeof hex !== "string" || !/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(hex)) {
    return null;
  }
  // UVTT colours are AARRGGBB (or RRGGBB)
  const rgb = hex.length === 8 ? hex.slice(2) : hex;
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(rgb.slice(i, i + 2), 16) / 255);
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return {
    lighting: luminance >= 0.35 ? "lit" : "dark",
    reason: "file ambient light",
  };
}

/** Image pixels per UVTT grid square, measured from the actual map image */
export function imagePixelsPerGrid(map: Image, uvtt: UvttFile) {
  return map.image.width / uvtt.resolution.map_size.x;
}

/** Build a function that maps UVTT grid coordinates to scene coordinates */
export function createGridToWorld(map: Image, uvtt: UvttFile, sceneDpi: number) {
  const origin = uvtt.resolution.map_origin ?? { x: 0, y: 0 };
  const ppg = imagePixelsPerGrid(map, uvtt);
  const localScale = sceneDpi / map.grid.dpi;
  const transform = MathM.fromItem(map);
  return (point: Vector2): Vector2 => {
    const pixel = {
      x: (point.x - origin.x) * ppg,
      y: (point.y - origin.y) * ppg,
    };
    const local = {
      x: (pixel.x - map.grid.offset.x) * localScale,
      y: (pixel.y - map.grid.offset.y) * localScale,
    };
    return MathM.decompose(MathM.multiply(transform, MathM.fromPosition(local)))
      .position;
  };
}

function label(prefix: string, labels: string[] | undefined, index: number) {
  const name = labels?.[index];
  return name ? `${prefix}: ${name}` : `${prefix} ${index + 1}`;
}

function wallMetadata(mapId: string, level: number | undefined) {
  const metadata: Item["metadata"] = { [UVTT_KEY]: { map: mapId } };
  const elevation = getElevation(level);
  if (elevation > 0) {
    metadata[getPluginId("wall")] = { elevation };
  }
  return metadata;
}

export async function importUvtt(
  mapId: string,
  uvtt: UvttFile,
  options: UvttOptions
): Promise<UvttResult> {
  const [found] = await OBR.scene.items.getItems([mapId]);
  if (!found || found.type !== "IMAGE") {
    throw new Error("Selected item is not a map image");
  }
  let map = found as Image;

  if (options.fitGrid) {
    const dpi = imagePixelsPerGrid(map, uvtt);
    await OBR.scene.items.updateItems([map.id], (items) => {
      for (const item of items as Image[]) {
        item.grid.dpi = dpi;
        item.grid.offset = { x: 0, y: 0 };
      }
    });
    const [updated] = await OBR.scene.items.getItems([mapId]);
    map = updated as Image;
  }

  let removed = 0;
  if (options.replace) {
    const previous = await OBR.scene.items.getItems((item) => {
      const value = item.metadata[UVTT_KEY] as { map?: string } | undefined;
      return value?.map === mapId;
    });
    removed = previous.length;
    if (removed > 0) {
      await OBR.scene.items.deleteItems(previous.map((item) => item.id));
    }
  }

  const sceneDpi = await OBR.scene.grid.getDpi();
  const fogColor = await OBR.scene.fog.getColor();
  const fogStroke = await OBR.scene.fog.getStrokeWidth();
  const toWorld = createGridToWorld(map, uvtt, sceneDpi);
  const unitsPerGrid = Math2.distance(
    toWorld({ x: 0, y: 0 }),
    toWorld({ x: 1, y: 0 })
  );
  const extra = uvtt.dynamic_fog_elevation;
  const zBase = Date.now();
  const items: Item[] = [];
  const result: UvttResult = {
    walls: 0,
    doors: 0,
    lights: 0,
    removed,
    sceneLighting: null,
    lightingReason: null,
  };
  if (options.lighting) {
    const found = uvttLighting(uvtt, options.setting);
    if (found) {
      result.sceneLighting = found.lighting;
      result.lightingReason = found.reason;
      await setSceneLighting(found.lighting);
    }
  }

  if (options.walls) {
    const groups: [Vector2[][] | undefined, number[] | undefined, string[] | undefined][] = [
      [uvtt.line_of_sight, extra?.line_of_sight, extra?.labels?.line_of_sight],
      [
        uvtt.objects_line_of_sight,
        extra?.objects_line_of_sight,
        extra?.labels?.objects_line_of_sight,
      ],
    ];
    for (const [lines, levels, labels] of groups) {
      (lines ?? []).forEach((line, index) => {
        if (!Array.isArray(line) || line.length < 2) {
          return;
        }
        const world = line.map(toWorld);
        const start = world[0];
        const curve = buildCurve()
          .points(world.map((p) => Math2.subtract(p, start)))
          .position(start)
          .tension(0)
          .closed(false)
          .fillOpacity(0)
          .strokeColor(fogColor)
          .strokeWidth(fogStroke)
          .layer("FOG")
          .attachedTo(map.id)
          .name(label("UVTT Wall", labels, index))
          .metadata(wallMetadata(map.id, levels?.[index]))
          .zIndex(zBase + items.length)
          .build();
        items.push(curve);
        result.walls++;
      });
    }
  }

  if (options.doors) {
    (uvtt.portals ?? []).forEach((portal, index) => {
      const bounds = portal.bounds;
      if (!Array.isArray(bounds) || bounds.length < 2) {
        return;
      }
      const start = toWorld(bounds[0]);
      const end = Math2.subtract(toWorld(bounds[1]), start);
      const length = Math2.magnitude(end);
      if (length <= 0) {
        return;
      }
      const metadata = wallMetadata(map.id, extra?.portals?.[index]);
      const door: Door = {
        open: portal.closed === false,
        start: { distance: 0, index: 0 },
        end: { distance: length, index: 0 },
      };
      metadata[getPluginId("doors")] = [door];
      const line = buildLine()
        .position(start)
        .startPosition({ x: 0, y: 0 })
        .endPosition(end)
        .strokeColor(fogColor)
        .strokeWidth(fogStroke)
        .layer("FOG")
        .attachedTo(map.id)
        .name(label("UVTT Door", extra?.labels?.portals, index))
        .metadata(metadata)
        .zIndex(zBase + items.length)
        .build();
      items.push(line);
      result.doors++;
    });
  }

  if (options.lights) {
    (uvtt.lights ?? []).forEach((light, index) => {
      if (!light?.position) {
        return;
      }
      items.push(
        buildLightItem({
          position: toWorld(light.position),
          label: extra?.labels?.lights?.[index] || `Light ${index + 1}`,
          customRadius: Math.max(light.range ?? 6, 0.5) * unitsPerGrid,
          elevation: extra?.lights?.[index],
          soft: extra?.light_soft_edges?.[index] ?? true,
          color: (light as { color?: string }).color,
          attachedTo: map.id,
          metadata: { [UVTT_KEY]: { map: map.id } },
        })
      );
      result.lights++;
    });
  }

  if (items.length > 0) {
    await OBR.scene.items.addItems(items);
  }
  return result;
}
