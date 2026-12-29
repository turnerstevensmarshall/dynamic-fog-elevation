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

## Senses and Effects

Right-click a character token and open **Senses** to turn on **Player vision**
and set ranges for Darkvision, Blindsight, Truesight, Tremorsense and Devil's
Sight (in the grid's units). A token's vision is the largest of its light range,
its senses and any light it carries.

Attachments change vision by name (case and spacing don't matter):

| Attachment | Effect |
| --- | --- |
| **Blinded** | Only Blindsight and Tremorsense work |
| **Unconscious**, **Dead** | No vision |
| **Invisible** | The GM's client hides the token from players unless Faerie Fire is on it or a token with Truesight is in range; removing it reveals the token again |
| **Faerie Fire** | The target glows (10 ft) so it shows in the dark when a player has line of sight |
| **Darkness** | 15 ft of magical darkness around the item. Tokens inside only use Blindsight, Tremorsense, Devil's Sight and Truesight. It is opaque to players unless a token with Devil's Sight or Truesight is in range, and faint for the GM |

Light-source items shed light whether they are attached to a token or placed on
their own as props: **Candle** (10 ft), **Torch** (40 ft), **Bonfire** / **Create Bonfire** /
**Campfire** (40 ft), **Lamp** (45 ft),
**Lantern** / **Hooded Lantern** (60 ft), **Bullseye Lantern** (120 ft cone),
**Light** / **Continual Flame** (40 ft), **Dancing Lights** (10 ft) and
**Daylight** (120 ft). These are secondary lights, so they show only where a
player token can see them. A carried light also extends its bearer's vision.
Hidden light and Darkness items do nothing until revealed, and magical darkness
puts out the light items inside it. Vision is shared by the party, as it is in
Dynamic Fog itself.

Any image can still be given a custom light with **Add Light**.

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
