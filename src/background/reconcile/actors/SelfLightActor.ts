import { buildLight, isLight, Item } from "@owlbear-rodeo/sdk";
import { Actor } from "../Actor";
import { Reconciler } from "../Reconciler";
import { LightConfig } from "../../../types/LightConfig";
import { getMetadata } from "../../../util/getMetadata";
import { getPluginId } from "../../../util/getPluginId";
import { getElevation } from "../../../util/getElevation";

export class SelfLightActor extends Actor {
  // ID of the current light item
  private light: string;
  constructor(reconciler: Reconciler, parent: Item) {
    super(reconciler);
    const item = this.buildSelfLight(parent);
    this.light = item.id;
    this.reconciler.patcher.addItems(item);
  }

  delete(): void {
    this.reconciler.patcher.deleteItems(this.light);
  }

  update(parent: Item) {
    const elevation = this.getParentElevation(parent);
    this.reconciler.patcher.updateItems([
      this.light,
      (item) => {
        if (isLight(item) && item.zIndex !== elevation) {
          item.zIndex = elevation;
        }
      },
    ]);
  }

  private getParentElevation(parent: Item) {
    const config = getMetadata<LightConfig>(
      parent.metadata,
      getPluginId("light"),
      {}
    );
    return getElevation(config.elevation);
  }

  private buildSelfLight(parent: Item) {
    const light = buildLight()
      .attachedTo(parent.id)
      .position(parent.position)
      .rotation(parent.rotation)
      .visible(parent.visible)
      .disableAttachmentBehavior(["SCALE", "COPY"])
      .attenuationRadius(75)
      .falloff(2)
      .sourceRadius(0)
      .zIndex(this.getParentElevation(parent))
      .build();

    return light;
  }
}
