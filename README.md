# Dynamic Fog

An Owlbear Rodeo extension to add walls, doors and lights for a simple dynamic fog experience

## Elevation

This modified version adds height levels to walls and lights. Owlbear's fog engine
compares them directly: a light or token's vision at height N is only blocked by
walls at height N or higher. Everything starts at level 0, so existing maps behave
exactly as before.

- **Wall height:** as GM, select a wall drawing on the fog layer and open **Wall Height**.
- **Light / vision height:** open **Light Settings** on a token or light and set **Height**.

Examples: put a balcony token at level 1 so it sees over ground-floor walls (level 0),
or raise a tower or cliff wall to level 1 so it blocks everyone below. Walls at higher
levels block all lower lights, so separate floors with their own layouts are best kept
as separate scenes.

## UVTT Import

As GM, right-click a map image and choose **Import UVTT**, then pick a `.uvtt`,
`.dd2vtt`, or `.df2vtt` file exported for that image. It creates:

- **Walls** from `line_of_sight` and `objects_line_of_sight` as fog-layer lines.
- **Doors** from `portals`, open or closed as the file says.
- **Lights** from `lights` as invisible, locked markers with the file's range.

Everything is attached to the map, so moving or scaling the map moves its walls.
**Fit map grid to file** sets the image's grid size so one file square equals one
scene square. **Replace previous import** removes items from an earlier import of
the same map. If the file has a `dynamic_fog_elevation` block (arrays of levels
parallel to `line_of_sight`, `portals`, and `lights`, plus optional
`light_soft_edges` and `labels`), wall, door, and light heights are set too.

Scenes can also be prepared ahead of time with the walls built in. Add a hidden
item to the scene whose metadata has `rodeo.owlbear.dynamic-fog/uvtt-pending` set
to `{ "mapName": "<map image name>", "uvtt": <UVTT data> }`. The first time a GM
opens the scene, the import runs against that map (or the only map in the scene)
and the item is removed.

This replaces the official Dynamic Fog extension and uses the same saved data, so
existing walls and lights carry over. Do not enable both in the same room.

## Install

In Owlbear Rodeo, open **Extensions**, choose **Add Custom Extension**, and paste:

```
https://turnerstevensmarshall.github.io/dynamic-fog-elevation/manifest.json
```

Turn off the official Dynamic Fog first. Every push to `main` rebuilds the site.

## License

GNU GPLv3

## Contributing

This project is provided as an example of how to use the Owlbear Rodeo SDK. As such it is unlikely that we will accept pull requests for new features.

Copyright (C) 2024 Owlbear Rodeo
