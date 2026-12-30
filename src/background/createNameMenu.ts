import OBR, { Image, isImage } from "@owlbear-rodeo/sdk";
import { getPluginId } from "../util/getPluginId";

import hideIcon from "../assets/name-hide.svg";
import showIcon from "../assets/name-show.svg";

/** The label text a token had before the GM hid it (also set by Session Prep) */
export const HIDDEN_NAME_KEY = getPluginId("hidden-name");

export interface HiddenName {
  plainText: string;
  richText?: Image["text"]["richText"];
}

const EMPTY_RICH_TEXT: Image["text"]["richText"] = [
  { type: "paragraph", children: [{ text: "" }] },
];

/** GM-only "Hide Name" / "Show Name" for the label under a token */
export function createNameMenu() {
  OBR.contextMenu.create({
    id: getPluginId("name-menu/hide"),
    icons: [
      {
        icon: hideIcon,
        label: "Hide Name",
        filter: {
          every: [
            { key: "type", value: "IMAGE" },
            { key: "layer", value: "CHARACTER" },
            { key: ["metadata", HIDDEN_NAME_KEY], value: undefined },
          ],
          roles: ["GM"],
        },
      },
    ],
    async onClick(context) {
      await OBR.scene.items.updateItems(context.items.filter(isImage), (items) => {
        for (const item of items) {
          const hidden: HiddenName = {
            plainText: item.text.plainText,
            richText: item.text.richText,
          };
          item.metadata[HIDDEN_NAME_KEY] = hidden;
          item.text.plainText = "";
          item.text.richText = EMPTY_RICH_TEXT;
        }
      });
    },
  });

  OBR.contextMenu.create({
    id: getPluginId("name-menu/show"),
    icons: [
      {
        icon: showIcon,
        label: "Show Name",
        filter: {
          every: [
            { key: "type", value: "IMAGE" },
            { key: ["metadata", HIDDEN_NAME_KEY], value: undefined, operator: "!=" },
          ],
          roles: ["GM"],
        },
      },
    ],
    async onClick(context) {
      await OBR.scene.items.updateItems(context.items.filter(isImage), (items) => {
        for (const item of items) {
          const hidden = item.metadata[HIDDEN_NAME_KEY] as HiddenName | undefined;
          if (hidden) {
            item.text.plainText = hidden.plainText;
            if (hidden.richText) {
              item.text.richText = hidden.richText;
            }
          }
          delete item.metadata[HIDDEN_NAME_KEY];
        }
      });
    },
  });
}
