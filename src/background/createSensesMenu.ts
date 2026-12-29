import OBR from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";

import sensesIcon from "../assets/senses.svg";

export function createSensesMenu() {
  OBR.contextMenu.create({
    id: getPluginId("senses-menu"),
    icons: [
      {
        icon: sensesIcon,
        label: "Senses",
        filter: {
          every: [
            { key: "type", value: "IMAGE" },
            { key: "layer", value: "CHARACTER" },
          ],
          permissions: ["UPDATE"],
        },
      },
    ],
    embed: {
      url: `${import.meta.env.BASE_URL}senses.html`,
      height: 260,
    },
  });
}