import OBR from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";

import uvttIcon from "../assets/uvtt-import.svg";

export function createUvttMenu() {
  OBR.contextMenu.create({
    id: getPluginId("uvtt-menu/import"),
    icons: [
      {
        icon: uvttIcon,
        label: "Import UVTT",
        filter: {
          every: [
            { key: "type", value: "IMAGE" },
            { key: "layer", value: "MAP" },
          ],
          max: 1,
          roles: ["GM"],
        },
      },
    ],
    onClick(context, elementId) {
      const item = context.items[0];
      if (!item) {
        return;
      }
      OBR.popover.open({
        id: getPluginId("uvtt-import"),
        url: `${import.meta.env.BASE_URL}uvtt.html?item=${encodeURIComponent(
          item.id
        )}`,
        width: 280,
        height: 360,
        anchorElementId: elementId,
      });
    },
  });
}
