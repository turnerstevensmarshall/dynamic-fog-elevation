import OBR from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";
import {
  readLighting,
  SCENE_LIGHTING_KEY,
  SceneLighting,
} from "./effects/EffectsState";

import sceneLitIcon from "../assets/scene-lit.svg";

const FOG_TOOL = "rodeo.owlbear.tool/fog";

export async function setSceneLighting(lighting: SceneLighting) {
  await OBR.scene.setMetadata({ [SCENE_LIGHTING_KEY]: lighting });
}

/**
 * Fog toolbar button for the scene's ambient light. Lit scenes (daylight, a
 * bright hall) let player tokens see everything in line of sight; dark scenes
 * show only what their senses and the scene's lights reveal.
 */
export function createSceneLighting() {
  OBR.tool.createAction({
    id: getPluginId("scene-lighting"),
    icons: [
      {
        icon: sceneLitIcon,
        label: "Scene Lighting: Lit / Dark",
        filter: {
          activeTools: [FOG_TOOL],
          roles: ["GM"],
        },
      },
    ],
    async onClick() {
      const current = readLighting(
        (await OBR.scene.getMetadata())[SCENE_LIGHTING_KEY]
      );
      const next = current === "lit" ? "dark" : "lit";
      await setSceneLighting(next);
      await OBR.notification.show(
        next === "lit"
          ? "Scene is now Lit: players see everything in line of sight"
          : "Scene is now Dark: players see only by senses and the scene's lights",
        "INFO"
      );
    },
  });
}
