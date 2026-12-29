import { Item } from "@owlbear-rodeo/sdk";
import { Reactor } from "../Reactor";
import { Reconciler } from "../Reconciler";
import { GlowActor } from "../actors/GlowActor";

export class GlowReactor extends Reactor {
  constructor(reconciler: Reconciler) {
    super(reconciler, GlowActor);
  }

  filter(item: Item): boolean {
    return this.reconciler.effects.emitters.has(item.id);
  }
}