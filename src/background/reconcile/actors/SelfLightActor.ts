import { buildLight, isLight, Item } from "@owlbear-rodeo/sdk";
import { Actor } from "../Actor";
import { Reconciler } from "../Reconciler";
import { LightConfig } from "../../../types/LightConfig";
import { getMetadata } from "../../../util/getMetadata";
import { getPluginId } from "../../../util/getPluginId";
import { getElevation } from "../../../util/getElevation";
import { isShown } from "../../effects/EffectsState";

export class SelfLightActor extends Actor {
  // ID of the current light item
  private light: string;
  private visible = false;
  constructor(reconciler: Reconciler, parent: Item) {
    super(reconciler);
    const item = this.buildSelfLight(parent);
    this.light = item.id;
    this.reconciler.patcher.addItems(item);
  }

  delete(): void {
    this.reconciler.patcher.deleteItems(this.light);
  }

  isStale(parent: Item) {
    return this.getVisible(parent) !== this.visible;
  }

  update(parent: Item) {
    const elevation = this.getParentElevation(parent);
    const visible = this.getVisible(parent);
    this.visible = visible;
    this.reconciler.patcher.updateItems([
      this.light,
      (item) => {
        if (isLight(item) && item.zIndex !== elevation) {
          item.zIndex = elevation;
        }
        if (isLight(item) && item.visible !== visible) {
          item.visible = visible;
        }
      },
    ]);
  }

  // Hide the light around the token when its senses or effects leave it no vision
  private getVisible(parent: Item) {
    return (
      isShown(parent) && this.reconciler.effects.visionRadius(parent, 1) > 0
    );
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
    this.visible = this.getVisible(parent);
    const light = buildLight()
      .attachedTo(parent.id)
      .position(parent.position)
      .rotation(parent.rotation)
      .visible(this.visible)
      .disableAttachmentBehavior(["SCALE", "COPY", "VISIBLE"])
      .attenuationRadius(75)
      .falloff(2)
      .sourceRadius(0)
      .zIndex(this.getParentElevation(parent))
      .build();

    return light;
  }
}
