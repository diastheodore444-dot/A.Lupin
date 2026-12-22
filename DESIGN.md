# A.Lupin

Player's brief: 3D, Megabonk-like graphics/animation, Arsène Lupin, pickpocket progression, *intelligent* heist planning.
Player's choices: **computer browser** · **fast streets with skill shots** · **plan it, then play it** · **Paris only, very deep** ·
**modern-day Paris** (cameras, lasers, phones, hacking) · **all 4 heists** (Louvre, Opera masked ball, Bank of France, Night Express) ·
**caught = lose the night's unbanked loot** · extras: **disguises + crew, rival detectives, hideout filled with loot, big chases**.

## Loop
Hideout (ghost metro station) -> Night out in Paris (steal, gather intel, bank at a metro) -> Planning board -> Heist (play the plan) -> Chase -> Newspaper -> Hideout (trophy, upgrades).

## Controls
WASD move · mouse look · Space jump · Shift slide (fast) / sneak (slow) · E or left click steal/interact (hold on rich marks = skill lift)
· Q or right click grapple cane · F gadget, 1-4 pick gadget · R disguise quick-change · G crew signal · V monocle focus (slow-mo + vision) · Tab map/plan · Esc pause. Gamepad supported. Never bind Ctrl (Ctrl+W closes tabs).

## Tech
- Three.js + TypeScript + Vite. Everything drawn is generated in code except the rig/animation clips (KayKit, CC0) in `src/data/rig.json`.
- `gfx/textures.ts`: 64x64 pixel textures painted in code into ONE texture array. Alpha: 255 opaque, 0 cutout, between = emissive (if vertex emis>0).
- `gfx/builder.ts`: MeshBuilder -> chunked static meshes + collider triangles. `gfx/worldmat.ts`: Lambert + texture array + top-down light map (all lamps, constant cost) + camera cutaway.
- `gfx/rig.ts` + `gfx/chars.ts`: 23-bone rig, CPU sampled/blended, bones+tints in a data texture (row = character slot), body parts are instanced meshes. Player, NPCs, guards all use it.
- `game/physics.ts`: three-mesh-bvh capsule controller + raycasts.
- Internal resolution is low and upscaled with nearest filtering for the retro look; bloom + grade in `gfx/post.ts`.
- Heist levels are tile grids (1.5 m). Guards/cameras/lasers are pure functions of heist time `t`, so planner and 3D play match exactly; disturbed guards leave the schedule and return to it.
- UI is DOM + CSS over the canvas, pixel fonts bundled. Icons are 3D props rendered to tiny canvases.
- Save: localStorage behind `core/save.ts`.

## Cast (all public-domain Leblanc characters)
Arsène Lupin · Victoire (granny getaway driver) · Grognard (safecracker/tunneller) · Gilbert (hacker) · Joséphine "Josine" Balsamo (acrobat) · Inspector Ganimard · Herlock Sholmes · newspaper L'Écho de France.
