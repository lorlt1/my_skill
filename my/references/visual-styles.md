# My V0.1 visual styles

For V0.4, see the [current style registry and individual briefs](style-system.md).

Pixel World is the first production style for the offline HTML exploration game. The seven other entries are design specifications for future implementation. Each defines its own composition, geometry, surfaces, character, and interface. Use those differences to redraw the world for the chosen style. A palette change or filter alone fails style acceptance.

## Build the layout before the art

1. Extract a personal landmark, an object the player can handle, and a playable route from the selected memories. Establish the landmark’s silhouette and the object’s identifying details before styling them.
2. Block out spawn, walkable surfaces, walls, doors, interaction approach points, and exits in the style’s projection. Reserve space for the player, prompts, and touch controls. Check traversal and collision on the blockout.
3. Draw in game layers. Use a base for terrain and room surfaces, separate layers for props and architecture, feet-based depth sorting for the player and props, foreground occluders, and a lighting or atmosphere pass. Keep personal objects that can move in their own layer. Use the same coordinates for drawing, collision, and interaction. Keep labels and controls in HTML.
4. Use original artwork or authorized source assets. Use host art generation only when the host exposes the capability and the user authorizes its use. Build around original silhouettes, maps, and interfaces. When generated art is unavailable, draw the layers in the runtime or use authorized assets. Embed the finished layers and required assets with the HTML for offline use.
5. Test at desktop and phone sizes. With UI hidden, identify the landmark and style from silhouettes, projection, and surfaces. Restore the UI and confirm the player, next route, and interactive object are distinguishable in motion and at rest, including over bright or busy art. Keep text and focus cues readable, and supplement color cues with shape or text. Apply the style-specific gate before delivery.

## Pixel World · 高精细像素 RPG

- **Composition** — Use an elevated three-quarter view with clean roof, wall, and ground planes. Frame a recognizable landmark around a turn, with quieter terrain around the spawn and action points.
- **Palette and lighting** — Start with ink `#263345`, cool grass `#456F66`, slate `#76868B`, and amber `#E6AF67`. Use stepped shades and an upper-left light. Reserve concentrated warm light for meaningful objects or occupied rooms.
- **Materials** — Draw cohesive pixel clusters for shingle rows, timber grain, stone joints, and plant mass. Give each material a distinct cluster rhythm. Keep fine texture away from route edges and interaction prompts.
- **Spatial layout and architecture** — Lay paths and room boundaries on the collision grid. Use walkable door thresholds, inset windows, visibly distinct floors, and eaves that can occlude the player. Turn the personal landmark into an original silhouette using its actual proportions and remembered features.
- **Character and UI** — Use a sprite with visible feet, clear facing changes, and a recognizably personal accessory when supported by the memory. Use compact squared panels and crisp item icons with readable HTML text. Show an input hint beside the focused object.
- **Recognition gate** — Pixel clusters and silhouettes stay crisp at the normal display scale. The tile paths, door openings, player, and signature item remain readable with the HUD hidden. Verify the item at its starting point, in inventory, and after placement.

## Storybook World · 童话手绘

- **Composition** — Stage the scene as an illustrated spread. Arrange broad painted shapes to lead from a quiet opening to a single scene the player can enter, using a curving line of sight and open space around the focal silhouette.
- **Palette and lighting** — Start with parchment `#F1DFC2`, periwinkle `#777CA7`, pine `#456052`, and coral `#B85C59`. Paint a pool of soft light around the emotional center and use translucent washes to recede into shade.
- **Materials** — Use matte gouache, dry-brush edges, and watercolor washes. Place paper tooth in broad flats and let contours vary where the brush turns.
- **Spatial layout and architecture** — Link clearings and interiors as sequential scenes along a curved path. Bend rooflines, stairs, and garden walls into expressive shapes while keeping doors upright enough to read and routes wide enough for movement.
- **Character and UI** — Use a softly outlined figure with an expressive stride and an identifiable accessory. Put memory text on a warm paper panel with a restrained serif heading. Keep action labels and touch targets simple, with a visible focus outline.
- **Recognition gate** — The building and figure read as hand-painted silhouettes even in grayscale. The player can trace the entire walkable path through its curves, and dark washes leave doors and items legible.

## Miniature World · 微缩模型

- **Composition** — Frame an axonometric tabletop diorama with a visible plinth and a cutaway where an interior matters. Use tight clusters of detail within the model and clear space beyond its edge.
- **Palette and lighting** — Start with plaster `#D9C6A6`, terracotta `#B65C48`, moss `#677858`, and shadow `#514741`. Use a large, soft light source and small contact shadows where pieces meet. Keep playable surfaces in focus.
- **Materials** — Show model construction through painted wood grain, cast plaster edges, flocked grass, and scored stone. Preserve a consistent model scale across props, steps, and figures.
- **Spatial layout and architecture** — Put rooms, ramps, and paths onto clearly readable platforms. Use removable-looking roofs, cutaway walls, stepped terrain, and model seams to reveal where rooms connect and levels change.
- **Character and UI** — Shape the player as a small figurine with a contrasting base or foot shadow. Use a miniature exhibit-label treatment for memory cards and short, legible item labels.
- **Recognition gate** — The plinth, cutaway, and contact shadows read as a crafted physical model. At each ramp or stair, the connected floors are apparent and the player remains visible behind railings and along cutaway walls.

## Future World · 未来科幻

- **Composition** — Establish a long sightline along a transit spine. Frame the personal landmark between structural masses, with large quiet surfaces and a distinct skyline silhouette.
- **Palette and lighting** — Start with graphite `#1D2734`, warm white `#E3E3D9`, muted teal `#356C79`, and luminous cyan `#72D8DC`. Give light a visible source, such as a station canopy or sign. Reserve emissive details for route signals and active fixtures.
- **Materials** — Use matte composite panels, brushed alloy, patterned glass, and rubberized floors. Make panel seams and joints follow how each structure is assembled.
- **Spatial layout and architecture** — Connect transit platforms, galleries, and rooms with visible ramps and gateways. Use level identifiers where paths overlap. Shape the signature location with a practical structure such as a canopy, modular bay, or observation bridge.
- **Character and UI** — Use a streamlined silhouette with a recognizable personal item. Keep any emissive trim small. Use clear status labels, large focus rings, and a compact transit-diagram style for navigation cues.
- **Recognition gate** — With emissive accents disabled, the transit spine and modular construction still convey the style. At every crossing, the player can identify the accessible level and its next exit.

## Nature World · 自然岛屿

- **Composition** — Compose around a shoreline, ridge, or watershed. Use a landform to frame the personal landmark and a quieter clearing to give that location room.
- **Palette and lighting** — Start with deep green `#345D49`, grass `#829459`, sand `#D8C49F`, and water `#4B8790`. Choose a time of day and one seasonal cue. Use atmospheric recession and keep moving canopy shadows away from key prompts.
- **Materials** — Shape water by depth bands and shore edges. Group rocks, roots, grasses, and leaf litter according to where they grow or gather.
- **Spatial layout and architecture** — Follow contours with paths, mark playable shallows and slopes, and cross gaps on clear stepping stones or bridges. Fit huts, terraces, or boardwalks into the terrain and retain the remembered landmark’s distinctive outline.
- **Character and UI** — Use a compact outdoor silhouette with strong value contrast against vegetation. Build a field-journal panel with simple trail and memory icons, including text labels for interactions.
- **Recognition gate** — The shoreline or watershed explains the route at a glance. Traversable banks, bridge approaches, and slopes remain distinct among vegetation, and the signature object stands out at phone size.

## Paper World · 纸艺拼贴

- **Composition** — Build a shallow stage of offset paper shapes. Use a broad cut silhouette as the focal point and open cutouts to frame the next room or clearing.
- **Palette and lighting** — Start with ivory `#F1E5CD`, ink `#252F43`, teal `#4F8881`, and vermilion `#CB5848`. Give each stacked sheet a narrow cast shadow from one fixed side. Use color blocks to establish depth and focus before adding texture.
- **Materials** — Give large sheets visible fiber, use deliberate torn or cut edges, and show scored folds on standing pieces. Use solid faces on small objects and interaction targets.
- **Spatial layout and architecture** — Draw routes as continuous folded or layered strips. Make thresholds actual apertures and bridge elevation changes with visible fold-out ramps. Use slotted walls, folded roofs, and pop-up frames for buildings.
- **Character and UI** — Use a paper-cut figure with simple articulated movement and a firm outline. Style memory panels as caption slips and controls as thumb tabs, with clear type and a high-contrast focus state.
- **Recognition gate** — In grayscale, sheet edges and their repeated offset shadows still reveal the paper construction. True apertures and playable folds remain distinguishable from decorative cutouts.

## Ancient World · 古风山海

- **Composition** — Break the route into scroll-like sequences of rock, open water, and architecture. Use negative space between silhouettes to carry the eye toward the next crossing or vista.
- **Palette and lighting** — Start with soot ink `#303D40`, warm rice paper `#E9DFC8`, mineral green `#5A7770`, and cinnabar `#A74C3B`. Use mist and diffuse value transitions for distance. Reserve detailed light and the strongest pigment for the nearby landmark.
- **Materials** — Use dry ink for near rocks and timber, washed forms for distant ridges, and mineral color on selected roof or garment surfaces. Let empty paper suggest the sky and mist.
- **Spatial layout and architecture** — Place footpaths, stairs, ferries, or bridges at readable crossings between terraces. Use the remembered site or a coherent period and region to shape eaves, gates, paving, and joinery. Keep navigable crossings visible through atmospheric layers.
- **Character and UI** — Draw the player with a clear ink contour, a readable gait, and attire grounded in the setting. Use a scroll-mount or paper-label treatment with readable UI text and an optional seal motif for confirmed actions.
- **Recognition gate** — The sequence of near ink, open paper, and distant wash remains visible after removing UI. At every vista, the player can distinguish navigable stairs, bridges, or ferries from atmospheric scenery.

## Dreamscape World · 超现实梦境

- **Composition** — Center the scene on one impossibility tied to the memory, such as a hallway opening onto a suspended courtyard. Put familiar spatial cues on either side so the transition has a readable reveal.
- **Palette and lighting** — Start with midnight `#302C50`, fog violet `#9189AD`, peach `#EDA993`, and pearl `#E7DED8`. Use a repeated light color on both sides of the transition and tie each interactable to a clear silhouette or outline.
- **Materials** — Draw familiar personal objects with recognizable surfaces. Use softened reflections, layered gauze, or impossible shadows only where they express the chosen spatial idea.
- **Spatial layout and architecture** — Anchor spawn and return to familiar rooms. Give the impossible doorway, stair, or reflection a consistent approach, destination, and exit cue. Use repeated architectural details to orient the player after crossing.
- **Character and UI** — Preserve a stable player silhouette and controls across the transition. Use a quiet, high-contrast panel and repeat one small symbol to mark the portal and its return point.
- **Recognition gate** — The intended impossibility can be described from the scene in one sentence. The player can enter and return, with a legible approach and exit in both directions. Preserve this route when motion effects are reduced.
