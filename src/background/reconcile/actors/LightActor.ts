import { buildLight, isLight, Item, Light } from "@owlbear-rodeo/sdk";
import { Actor } from "../Actor";
import { Reconciler } from "../Reconciler";
import { LightConfig } from "../../../types/LightConfig";
import { getMetadata } from "../../../util/getMetadata";
import { getPluginId } from "../../../util/getPluginId";
import { getElevation } from "../../../util/getElevation";
import { isShown } from "../../effects/EffectsState";

// buildLight()'s default range. Builders need OBR to be ready, so it can't be built at import time.
const DEFAULT_ATTENUATION_RADIUS = 12 * 150;

/** Token vision: its light settings combined with senses and effects */
export class LightActor extends Actor {
  // ID of the current light item
  private light: string;
  private key = "";
  constructor(reconciler: Reconciler, parent: Item) {
    super(reconciler);
    const item = this.parentToLight(parent);
    this.light = item.id;
    this.reconciler.patcher.addItems(item);
  }

  delete(): void {
    this.reconciler.patcher.deleteItems(this.light);
  }

  isStale(parent: Item) {
    return this.getKey(parent) !== this.key;
  }

  update(parent: Item) {
    const config = this.getConfig(parent);
    this.reconciler.patcher.updateItems([
      this.light,
      (item) => {
        if (isLight(item)) {
          this.applyLightConfig(parent, item, config);
        }
      },
    ]);
  }

  private getConfig(parent: Item) {
    return getMetadata<LightConfig>(
      parent.metadata,
      getPluginId("light"),
      {}
    );
  }

  private getVision(parent: Item) {
    const hasLight = getPluginId("light") in parent.metadata;
    const config = this.getConfig(parent);
    const base = hasLight
      ? config.attenuationRadius ?? DEFAULT_ATTENUATION_RADIUS
      : 0;
    // Secondary and auxiliary lights are fixtures, not a token's eyes
    const eyes = !hasLight || (config.lightType ?? "PRIMARY") === "PRIMARY";
    const radius = this.reconciler.effects.visionRadius(parent, base, eyes);
    return { radius, visible: isShown(parent) && radius > 0 };
  }

  private getKey(parent: Item) {
    const { radius, visible } = this.getVision(parent);
    return `${radius}|${visible}`;
  }

  private parentToLight(parent: Item) {
    const config = this.getConfig(parent);
    const light = buildLight()
      .attachedTo(parent.id)
      .position(parent.position)
      .rotation(parent.rotation)
      .disableAttachmentBehavior(["SCALE", "COPY", "VISIBLE"])
      .build();

    this.applyLightConfig(parent, light, config);

    return light;
  }

  private applyLightConfig(parent: Item, light: Light, config: LightConfig) {
    if (!(getPluginId("light") in parent.metadata)) {
      // Senses only tokens use the same defaults as Add Light
      config = {
        sourceRadius: 25,
        falloff: 0.2,
        innerAngle: 360,
        outerAngle: 360,
        lightType: "PRIMARY",
        rotation: 0,
      };
    }
    const { radius, visible } = this.getVision(parent);
    this.key = `${radius}|${visible}`;
    if (light.visible !== visible) {
      light.visible = visible;
    }
    if (radius > 0 && radius !== light.attenuationRadius) {
      light.attenuationRadius = radius;
    }
    if (
      config.sourceRadius !== undefined &&
      config.sourceRadius !== light.sourceRadius
    ) {
      light.sourceRadius = config.sourceRadius;
    }
    if (config.falloff !== undefined && config.falloff !== light.falloff) {
      light.falloff = config.falloff;
    }
    if (
      config.innerAngle !== undefined &&
      config.innerAngle !== light.innerAngle
    ) {
      light.innerAngle = config.innerAngle;
    }
    if (
      config.outerAngle !== undefined &&
      config.outerAngle !== light.outerAngle
    ) {
      light.outerAngle = config.outerAngle;
    }
    if (
      config.lightType !== undefined &&
      config.lightType !== light.lightType
    ) {
      light.lightType = config.lightType;
    }
    if (config.rotation !== undefined) {
      light.rotation = parent.rotation + config.rotation;
    }
    const elevation = getElevation(config.elevation);
    if (light.zIndex !== elevation) {
      light.zIndex = elevation;
    }

    return light;
  }
}