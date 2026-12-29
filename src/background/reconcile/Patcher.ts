import OBR, { Item } from "@owlbear-rodeo/sdk";

/**
 * A helper class that buffers incoming changes to the local OBR scene and submits
 * those changes as a batch update at a later time
 */
export class Patcher {
  // Staged changes
  private additions: Item[] = [];
  private deletions: string[] = [];
  private updates: Map<string, ((item: Item) => void)[]> = new Map();
  private ready = false;
  // Batches run one after another so a later batch can't race an earlier one
  private queue: Promise<void> = Promise.resolve();

  setReady(ready: boolean) {
    this.ready = ready;
  }

  /**
   * Stage additions to the local scene that will be submitted after this reconcile step
   */
  addItems(...items: Item[]) {
    this.additions.push(...items);
  }

  /**
   * Stage deletions to the local scene that will be submitted after this reconcile step
   */
  deleteItems(...ids: string[]) {
    this.deletions.push(...ids);
  }

  /**
   * Stage updates to the local scene that will be submitted after this reconcile step
   */
  updateItems(...updates: [string, (item: Item) => void][]) {
    for (const [id, updater] of updates) {
      const values = this.updates.get(id);
      if (values) {
        values.push(updater);
      } else {
        this.updates.set(id, [updater]);
      }
    }
  }

  /**
   * Submit all staged changes to the OBR local scene
   */
  submitChanges() {
    const deletions = this.deletions;
    const additions = this.additions;
    const updates = this.updates;
    const ready = this.ready;
    this.deletions = [];
    this.additions = [];
    this.updates = new Map();
    if (!ready) {
      return this.queue;
    }
    this.queue = this.queue
      .then(async () => {
        if (deletions.length > 0) {
          await OBR.scene.local.deleteItems(deletions);
        }
        if (additions.length > 0) {
          await OBR.scene.local.addItems(additions);
        }
        if (updates.size > 0) {
          await OBR.scene.local.updateItems([...updates.keys()], (items) => {
            for (const item of items) {
              for (const update of updates.get(item.id) ?? []) {
                update(item);
              }
            }
          });
        }
      })
      .catch((error) => console.error("Dynamic Fog: local update failed", error));
    return this.queue;
  }
}
