---
name: my
description: Create a playable, standalone personal world from memories the user chooses to share. Use for “生成我的世界”, “把回忆做成有居民、能互动和回访的世界”, “可以自由走动、进入建筑的 3D 回忆小镇”, “深度生成我的世界”, “把我的日记做成可探索的世界”, “3D 微缩雨夜便利店”, “根据我的记忆生成 3D 世界”, or a request for an interactive HTML world about the user's experiences.

---

# My · AI Personal World Generator

Turn selected memories into an original playable world with places to explore, inspectable memories, and collectibles. Give the setting a local atmosphere that changes as the player explores. Deliver a runnable and self-contained `My World.html`.

## Mode and capabilities

- **Quick** is the default. Use the authorized material already available and build without routine confirmation. When there is no usable personal material, ask for one small detail or offer a clearly fictional example if requested.
- **Deep** first presents a short concept with the world structure, themes, landmarks and art. Build after approval or an explicit instruction to apply the user's latest changes.
- **Custom** follows the supplied style, focus, structure and reference material. An explicit mode takes precedence.

Use the [mode budgets](references/quality-polish.md) before generating images. Each run builds one world in one style. Repair only the failing data or artwork when possible.

Check actual host capabilities. Read only personal context authorized for this world. Use [memory analysis](references/memory-analysis.md) for sources and redaction. If the host lacks image generation, use the renderer's procedural background or a legally usable local image, and disclose the choice. If the host cannot write, package, or otherwise deliver a verified playable file, state which capability is missing and the current result. Keep the session free of unauthorized paid services and external requests involving user material.

## Choose the renderer (V0.8)

- For personal worlds, walkable 3D worlds and world plans, read [memory analysis](references/memory-analysis.md) and [the walkable world workflow](references/walkable-world.md). Turn authorized episodes into up to ten reviewed cards per chapter. Use [resident interactions](references/encounters.md) to design actions, fictional responses and revisits. Run the V0.8 builder and audit the scene. Check play, cancellation, choices and reloading before delivery. In Deep mode, present the plan before building. This branch uses procedural 3D models and needs no image generation. Stop after the chosen branch.
- Use the V0.7 builder from the walkable world workflow only when specifically requested. Do not add V0.8 interaction fields to a V0.7 build.
- For an explicit V0.6 request or a guided sketch, use [the V0.6 workflow](references/memory-world.md) and respect its six-card limit.
- Use [the WebGL street corner](references/rain-corner.md) for a 3D miniature convenience store, rain corner, or a request to use this 3D prototype. Apply the same mode and [memory privacy rules](references/memory-analysis.md). Follow that branch through delivery and skip the 2D pipeline.
- For an explicitly illustrated 2D world, a V0.4 style, or clients without WebGL, use the V0.4 renderer below. Honor the specific rain-corner branch over the general world. If the request exceeds the 3D assets, explain the scope and offer an illustrated alternative. Never present a flat miniature illustration as a rotatable model.

## Build a 2D world

1. **Find the spatial story.** Combine episodes, interests, projects and goals into a coherent theme. Choose a world structure based on the relationship between memories. Mark future goals and inventions separately. See [world design](references/world-design.md).
2. **Lay out the geometry.** Organize connected regions at a scale that fits the memories. Define tile joins, walkable space, obstacles, and reachable approaches. Choose up to three significant buildings for furnished interiors when the story supports them and give each a working return. Keep identifiers stable. Use the [world schema](references/world-schema-v03.md) and the [collision, prop, and seam fields](references/quality-polish.md).
3. **Direct the art.** Use an explicit style first. Otherwise infer it from a clear aesthetic preference, then the theme, then default to Pixel World. In Deep, present the preferred style at the concept check. Use the [style index](references/style-system.md) to read one style brief and follow [image generation](references/image-generation.md) for native-resolution layouts, foot baselines, and foreground clipping. Integrate authorized Custom visual references into the selected style.
4. **Give each place a rhythm.** Author scene-local effects, lights, audio zones and footstep materials. Choose weather weights suited to the geography, a starting hour, and a few entities with plausible routines. Use invented residents for original dialogue. Represent real people or pets only with authorization, and use only approved factual material for their portrayal. See [world design](references/world-design.md).
5. **Author interactions and package.** Use explicit typed interactions and independent pickup points where appropriate. Build with `scripts/build_v04.py` and check connectivity using `scripts/audit_v031.cjs`. Embed shareable text and approved local art. Use engine-synthesized sound. See [HTML exploration](references/html-exploration.md).
6. **Verify and deliver.** Match collision to the final raster and probe railings and clear gaps. Test running, ground-click travel, manual cancellation, overlapping targets, collectibles, saves and portals. Exercise NPCs, weather, audio and low-performance mode as applicable. Check a narrow viewport and offline play. Label an experimental style or a sample that falls short of its visual gate. Report what the host actually tested and put the playable file first.
