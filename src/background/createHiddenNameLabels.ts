import OBR, { buildLabel, Image, isImage, Item } from "@owlbear-rodeo/sdk";
import { HIDDEN_NAME_KEY, HiddenName } from "./createNameMenu";

/**
 * A hidden name is cleared from the token, which everyone shares, so the GM
 * gets a local copy under the token that only their screen draws.
 */
export function createHiddenNameLabels() {
  // Token ID -> the GM's local label for it
  const labels = new Map<string, { id: string; key: string }>();
  let isGM = false;
  let queue = Promise.resolve();

  function hiddenName(item: Item) {
    const hidden = item.metadata[HIDDEN_NAME_KEY] as HiddenName | undefined;
    return isImage(item) && hidden?.plainText ? hidden.plainText : null;
  }

  function keyOf(token: Image, name: string) {
    return `${name}|${token.position.x}|${token.position.y}|${token.scale.x}|${token.scale.y}`;
  }

  async function sync(items: Item[]) {
    const wanted = new Map<string, { token: Image; name: string }>();
    if (isGM) {
      for (const item of items) {
        const name = hiddenName(item);
        if (name && isImage(item)) {
          wanted.set(item.id, { token: item, name });
        }
      }
    }
    const stale: string[] = [];
    for (const [tokenId, label] of labels) {
      const want = wanted.get(tokenId);
      if (!want || keyOf(want.token, want.name) !== label.key) {
        stale.push(label.id);
        labels.delete(tokenId);
      }
    }
    if (stale.length) {
      await OBR.scene.local.deleteItems(stale);
    }
    const added = [];
    for (const [tokenId, { token, name }] of wanted) {
      if (labels.has(tokenId)) {
        continue;
      }
      const bounds = await OBR.scene.items.getItemBounds([tokenId]);
      // Not attached: Owlbear dims what's attached to a hidden NPC token for
      // the GM. The label is redrawn whenever the token moves instead.
      const label = buildLabel()
        .plainText(name)
        .position({ x: bounds.center.x, y: bounds.max.y })
        .pointerDirection("UP")
        .pointerHeight(0)
        .locked(true)
        .disableHit(true)
        .name(`${name} (name hidden from players)`)
        .build();
      labels.set(tokenId, { id: label.id, key: keyOf(token, name) });
      added.push(label);
    }
    if (added.length) {
      await OBR.scene.local.addItems(added);
    }
  }

  function schedule(items?: Item[]) {
    queue = queue
      .then(async () => {
        if (!(await OBR.scene.isReady())) {
          return;
        }
        await sync(items ?? (await OBR.scene.items.getItems()));
      })
      .catch((error) => console.error("Hidden name labels", error));
  }

  OBR.player.getRole().then((role) => {
    isGM = role === "GM";
    schedule();
  });
  OBR.player.onChange((player) => {
    const gm = player.role === "GM";
    if (gm !== isGM) {
      isGM = gm;
      schedule();
    }
  });
  OBR.scene.onReadyChange((ready) => {
    // Local items go with the scene
    labels.clear();
    if (ready) {
      schedule();
    }
  });
  OBR.scene.items.onChange((items) => schedule(items));
}
