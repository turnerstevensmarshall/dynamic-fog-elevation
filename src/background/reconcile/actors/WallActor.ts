import { buildWall, isCurve, isWall, Item, Vector2, Wall } from "@owlbear-rodeo/sdk";
import { Actor } from "../Actor";
import { Reconciler } from "../Reconciler";
import { Drawing, isDrawing } from "../../../types/Drawing";
import { WallHelpers } from "../../util/WallHelpers";
import { DoorReactor } from "../reactors/DoorReactor";
import { WallConfig } from "../../../types/WallConfig";
import { getMetadata } from "../../../util/getMetadata";
import { getPluginId } from "../../../util/getPluginId";
import { getElevation } from "../../../util/getElevation";

export class WallActor extends Actor {
  // IDs of the current wall items
  private walls: string[] = [];
  private door: DoorReactor;
  constructor(reconciler: Reconciler, parent: Item) {
    super(reconciler);
    const door = reconciler.find(DoorReactor);
    if (!door) {
      throw Error("Unable to create WallReactor: DoorReactor must exist");
    }
    this.door = door;
    if (isDrawing(parent)) {
      const items = this.drawingToWalls(parent);
      this.walls = items.map((item) => item.id);
      this.reconciler.patcher.addItems(...items);
    }
  }

  delete(): void {
    this.reconciler.patcher.deleteItems(...this.walls);
  }

  update(parent: Item) {
    if (!isDrawing(parent)) {
      return;
    }
    const prev = this.walls;
    const next = this.drawingPolylines(parent);
    if (prev.length < next.length) {
      // Need to add more walls as there are new contours
      for (let i = prev.length; i < next.length; i++) {
        const polyline = next[i];
        const wall = this.polylineToWall(parent, polyline);
        prev.push(wall.id);
        this.reconciler.patcher.addItems(wall);
      }
    } else if (prev.length > next.length) {
      // Need to remove walls as there are less contours
      const numRemoved = prev.length - next.length;
      const toDelete = prev.splice(prev.length - numRemoved, numRemoved);
      this.reconciler.patcher.deleteItems(...toDelete.map((wall) => wall));
    }
    // Update remaining walls
    const elevation = this.getDrawingElevation(parent);
    for (let i = 0; i < prev.length; i++) {
      const wall = prev[i];
      const polyline = next[i];
      this.reconciler.patcher.updateItems([
        wall,
        (item) => {
          if (isWall(item)) {
            item.points = polyline;
            item.zIndex = elevation;
          }
        },
      ]);
    }
  }

  private isOneSided(drawing: Drawing) {
    const config = getMetadata<WallConfig>(
      drawing.metadata,
      getPluginId("wall"),
      {}
    );
    return config.oneSided === true && isCurve(drawing);
  }

  /**
   * A one-sided wall (a tall prop's outline) is the curve's own points rather
   * than its stroked outline, so light reaches the prop from the side it
   * faces and only casts a shadow beyond it. The shadowed side follows the
   * point order, which Session Prep sets.
   */
  private drawingPolylines(drawing: Drawing): Vector2[][] {
    if (this.isOneSided(drawing) && isCurve(drawing)) {
      return drawing.points.length > 1 ? [drawing.points] : [];
    }
    return WallHelpers.drawingToPolylines(
      drawing,
      this.reconciler.CanvasKit,
      this.door.getDoors()
    );
  }

  private getDrawingElevation(drawing: Drawing) {
    const config = getMetadata<WallConfig>(
      drawing.metadata,
      getPluginId("wall"),
      {}
    );
    return getElevation(config.elevation);
  }

  private drawingToWalls(drawing: Drawing): Wall[] {
    const walls: Wall[] = [];
    const polylines = this.drawingPolylines(drawing);
    for (const polyline of polylines) {
      walls.push(this.polylineToWall(drawing, polyline));
    }
    return walls;
  }

  private polylineToWall(drawing: Drawing, polyline: Vector2[]): Wall {
    const wall = buildWall()
      .points(polyline)
      .attachedTo(drawing.id)
      .position(drawing.position)
      .rotation(drawing.rotation)
      .scale(drawing.scale)
      .disableAttachmentBehavior(["VISIBLE", "COPY"])
      .zIndex(this.getDrawingElevation(drawing))
      .doubleSided(!this.isOneSided(drawing))
      .build();
    return wall;
  }
}
