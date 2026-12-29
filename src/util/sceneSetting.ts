import { SceneLighting } from "../background/effects/EffectsState";

/**
 * Where and when a scene happens, e.g. "covered, night, moonlit".
 *
 * Sky light by time: day is bright; dawn, dusk and moonlit nights are dim;
 * other nights are dark. Location then adjusts it: outdoors as is; covered
 * (under piers or a canopy) and indoors with windows one step darker, so at
 * most dim; enclosed rooms and underground always dark. Bright and dim are Lit
 * in Owlbear because 5e dim light still lets creatures see. Dark scenes are
 * lit only by their lights and the party's senses.
 */
export type SettingLocation = "outdoor" | "covered" | "indoor" | "enclosed";
export type SettingTime = "day" | "dawn" | "dusk" | "night";

export interface SceneSetting {
  location: SettingLocation;
  time: SettingTime;
  moonlit: boolean;
}

type Level = 0 | 1 | 2; // dark, dim, bright

const LOCATION_WORDS: Record<string, SettingLocation> = {
  outdoor: "outdoor",
  outdoors: "outdoor",
  outside: "outdoor",
  open: "outdoor",
  covered: "covered",
  sheltered: "covered",
  canopy: "covered",
  underpier: "covered",
  underpiers: "covered",
  piers: "covered",
  pilings: "covered",
  awning: "covered",
  indoor: "indoor",
  indoors: "indoor",
  inside: "indoor",
  windows: "indoor",
  enclosed: "enclosed",
  windowless: "enclosed",
  underground: "enclosed",
  cave: "enclosed",
  cellar: "enclosed",
  sewer: "enclosed",
  dungeon: "enclosed",
};

const TIME_WORDS: Record<string, SettingTime> = {
  day: "day",
  daytime: "day",
  morning: "day",
  noon: "day",
  afternoon: "day",
  dawn: "dawn",
  sunrise: "dawn",
  dusk: "dusk",
  sunset: "dusk",
  twilight: "dusk",
  evening: "dusk",
  night: "night",
  nighttime: "night",
  midnight: "night",
};

export function parseSetting(value: unknown): SceneSetting | null {
  if (typeof value !== "string") {
    return null;
  }
  let location: SettingLocation | null = null;
  let time: SettingTime | null = null;
  let moonlit = false;
  for (const word of value.toLowerCase().split(/[^a-z]+/)) {
    if (word === "moonlit" || word === "moonlight" || word === "moon") {
      moonlit = true;
    } else if (!location && LOCATION_WORDS[word]) {
      location = LOCATION_WORDS[word];
    } else if (!time && TIME_WORDS[word]) {
      time = TIME_WORDS[word];
    }
  }
  if (!location && !time) {
    return null;
  }
  return { location: location ?? "outdoor", time: time ?? "day", moonlit };
}

function skyLevel(setting: SceneSetting): Level {
  if (setting.time === "day") {
    return 2;
  }
  if (setting.time === "dawn" || setting.time === "dusk") {
    return 1;
  }
  return setting.moonlit ? 1 : 0;
}

export function settingLevel(setting: SceneSetting): Level {
  const sky = skyLevel(setting);
  switch (setting.location) {
    case "outdoor":
      return sky;
    case "covered":
    case "indoor":
      return Math.max(sky - 1, 0) as Level;
    default:
      return 0;
  }
}

export function settingLighting(setting: SceneSetting): SceneLighting {
  return settingLevel(setting) > 0 ? "lit" : "dark";
}

export function describeSetting(setting: SceneSetting) {
  const level = ["dark", "dim light", "bright light"][settingLevel(setting)];
  const time = setting.time === "night" && setting.moonlit ? "moonlit night" : setting.time;
  return `${setting.location}, ${time}: ${level}`;
}
