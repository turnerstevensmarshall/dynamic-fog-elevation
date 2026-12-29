import { buildLight, isLight, Item, Light } from "@owlbear-rodeo/sdk";
import { Actor } from "../Actor";
import { Reconciler } from "../Reconciler";
import { LightConfig } from "../../../types/LightConfig";
import { getMetadata } from "../../../util/getMetadata";
import { getPluginId } from "../../../util/getPluginId";
import { getElevation } from "../../../util/getElevation";
import { GLOW_KEY, isShown } from "../../effects/EffectsState";

/**
 * Light shed by a named item (Torch, Lantern, Light, Faerie Fire...).
 * It is a secondary light so it only shows where a player token has line of
 * sight, letting glowing things stand out in the dark without granting vision.
 */
export class GlowActor extends Actor {
  private light: string;
  private key = "";
  constructor(reconciler: Reconciler, parent: Item) {
    super(reconciler);
    const light = buildLight()
      .attachedTo(parent.id)
      .position(parent.position)
      .rotation(parent.rotation)
      .lightType("SECONDARY")
      .sourceRadius(0)
      .falloff(0.5)
      .disableAttachmentBehavior(["SCALE", "COPY", "VISIBLE"])
      .build();
    this.apply(parent, light);
    this.light = light.id;
    this.reconciler.patcher.addItems(light);
  }

  delete(): void {
    this.reconciler.patcher.deleteItems(this.light);
  }

  isStale(parent: Item) {
    return this.getState(parent).key !== this.key;
  }

  update(parent: Item) {
    this.reconciler.patcher.updateItems([
      this.light,
      (item) => {
        if (isLight(item)) {
          this.apply(parent, item);
        }
      },
    ]);
  }

  private getState(parent: Item) {
    const emitter = this.reconciler.effects.emitter(parent);
    const config = getMetadata<LightConfig>(
      parent.metadata,
      getPluginId("light"),
      {}
    );
    const glow = getMetadata<{ elevation?: number }>(parent.metadata, GLOW_KEY, {});
    const elevation = getElevation(config.elevation ?? glow.elevation);
    const radius = emitter?.radius ?? 0;
    const angle = emitter?.angle ?? 360;
    const visible = isShown(parent) && radius > 0;
    return {
      radius,
      angle,
      visible,
      elevation,
      key: `${radius}|${angle}|${visible}|${elevation}`,
    };
  }

  private apply(parent: Item, light: Light) {
    const state = this.getState(parent);
    this.key = state.key;
    light.visible = state.visible;
    if (state.radius > 0) {
      light.attenuationRadius = state.radius;
    }
    light.outerAngle = state.angle;
    light.innerAngle = state.angle === 360 ? 360 : state.angle - 10;
    light.zIndex = state.elevation;
  }
}