import { buildShape, isShape, Item, Shape } from "@owlbear-rodeo/sdk";
import { Actor } from "../Actor";
import { Reconciler } from "../Reconciler";
import { distance, hasVision, isShown } from "../../effects/EffectsState";

/**
 * Magical darkness drawn around a Darkness item. Tokens with Devil's Sight
 * or Truesight in range let the party see through it, and the GM always can.
 */
export class DarknessActor extends Actor {
  private shape: string;
  private parentId: string;
  private key = "";
  constructor(reconciler: Reconciler, parent: Item) {
    super(reconciler);
    this.parentId = parent.id;
    const shape = buildShape()
      .shapeType("CIRCLE")
      .attachedTo(parent.id)
      .position(parent.position)
      .fillColor("#000000")
      .strokeWidth(0)
      .strokeOpacity(0)
      .layer("NOTE")
      .zIndex(Number.MAX_SAFE_INTEGER)
      .locked(true)
      .disableHit(true)
      .disableAttachmentBehavior(["SCALE", "ROTATION", "COPY", "VISIBLE"])
      .build();
    this.apply(shape);
    this.shape = shape.id;
    this.reconciler.patcher.addItems(shape);
  }

  delete(): void {
    this.reconciler.patcher.deleteItems(this.shape);
  }

  isStale() {
    return this.getState().key !== this.key;
  }

  update() {
    this.reconciler.patcher.updateItems([
      this.shape,
      (item) => {
        if (isShape(item)) {
          this.apply(item);
        }
      },
    ]);
  }

  private getZone() {
    return this.reconciler.effects.darkness.find(
      (zone) => zone.id === this.parentId
    );
  }

  private getState() {
    const effects = this.reconciler.effects;
    const zone = this.getZone();
    if (!zone) {
      return { size: 0, center: { x: 0, y: 0 }, opacity: 0, key: "none" };
    }
    let seeThrough = false;
    for (const item of effects.items.values()) {
      if (!hasVision(item) || !isShown(item) || !effects.canSee(item)) {
        continue;
      }
      const senses = effects.senses(item);
      const range = Math.max(senses.devilsSight, senses.truesight);
      if (range > 0 && distance(item.position, zone.center) - zone.radius <= range) {
        seeThrough = true;
        break;
      }
    }
    const opacity = seeThrough ? 0.35 : effects.role === "GM" ? 0.6 : 1;
    const size = zone.radius * 2;
    return {
      size,
      center: zone.center,
      opacity,
      key: `${size}|${zone.center.x}|${zone.center.y}|${opacity}`,
    };
  }

  private apply(shape: Shape) {
    const state = this.getState();
    this.key = state.key;
    shape.width = state.size;
    shape.height = state.size;
    shape.position = state.center;
    shape.style.fillOpacity = state.opacity;
    shape.visible = state.size > 0;
  }
}