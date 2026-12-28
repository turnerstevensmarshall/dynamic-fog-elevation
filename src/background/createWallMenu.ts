import OBR from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";

import wallHeightIcon from "../assets/wall-height.svg";

export function createWallMenu() {
  OBR.contextMenu.create({
    id: getPluginId("wall-menu/height"),
    icons: [
      {
        icon: wallHeightIcon,
        label: "Wall Height",
        filter: {
          every: [
            { key: "layer", value: "FOG" },
            { key: "type", value: "IMAGE", operator: "!=" },
          ],
          roles: ["GM"],
          permissions: ["UPDATE"],
        },
      },
    ],
    embed: {
      url: `${import.meta.env.BASE_URL}wall-menu.html`,
      height: 82,
    },
  });
}
