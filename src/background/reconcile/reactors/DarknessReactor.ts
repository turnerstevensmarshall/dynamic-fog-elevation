import { Item } from "@owlbear-rodeo/sdk";
import { Reactor } from "../Reactor";
import { Reconciler } from "../Reconciler";
import { DarknessActor } from "../actors/DarknessActor";
import { isDarknessSource } from "../../effects/EffectsState";

export class DarknessReactor extends Reactor {
  constructor(reconciler: Reconciler) {
    super(reconciler, DarknessActor);
  }

  filter(item: Item): boolean {
    return isDarknessSource(item);
  }
}