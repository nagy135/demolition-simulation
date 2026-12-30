# Demolition Simulation

Buildings brought down in the browser: a hotel imploded floor by floor, a concrete silo felled like a tree, a cooling tower folding in on itself, a brick house that meets a wrecking ball, and a family home on a slope dropped into its own cellar. Every scene is simulated once on your graphics card, then plays like a film you can walk around in: orbit, zoom, slow it down, or drag the timeline back and forth.

![The hotel, the silo, the cooling tower and the house, each halfway down](docs/scenes.jpg)

```sh
npm start
```

This installs what is needed and opens the page. It needs [Node.js](https://nodejs.org) 20.19 or newer and a current Chrome or Edge (WebGPU) on a computer with a decent graphics card; it was built and tested on an Apple M5 Pro.

## Controls

| | |
|---|---|
| Drag / two fingers or right button / wheel or pinch | turn / move / zoom; keep zooming to go through the walls and into the rooms |
| Space | play and pause |
| Drag the timeline, ← → | scrub, single frames |
| 1 – 9, N, P | scenes |
| Camera buttons | named places to watch from; *Film* cuts between them until you take over |
| D | dust on and off, to see what happens inside the cloud |
| M, H, F | sound, hide the controls, full screen |

While a scene is being computed you already see it happen in slow motion; when the bar is full, the film starts over at full speed.

## How it works

- **Pieces.** Walls, slabs, columns and shells are cut into irregular convex pieces, bricks are bricks. Neighbours are bonded over the area they share. Every bond knows its material: how much tension, shear, bending and crushing it takes, and how far the reinforcement stretches after the concrete has cracked (`src/build`).
- **Structure.** Before the clock starts, the solver finds the load in every joint of the standing building. Charges remove a few columns; everything after that follows from weight, strength and momentum. Nothing is keyframed (`src/physics`).
- **Solver.** Rigid bodies with vertex block descent on the GPU, 240 steps per second, tens of thousands of pieces, contacts between corners and faces with friction, so that rubble piles up instead of sinking into itself. Checked on every scene: at the hardest moment fewer than one corner in a thousand sits more than 3 cm inside another piece.
- **Charges.** In the Orange House every piece of wall next to a charge has been cut into its fragments beforehand. They hide inside it until the charge goes off, then take over its place, weight and motion and are thrown out from the hole, the small ones fastest, together with the windows around them. Nothing is lost: what was wall lies about as rubble (`src/build/shatter.ts`).
- **Splinters.** Every crack throws small debris that bounces off the pieces and comes to rest on them.
- **Dust.** The air is simulated and pushed around by the falling pieces. It carries the dust that cracks, charges and impacts release, on a grid twice as fine as its own and only where there is dust. Eddies too small for the grid wind it up further, dense dust clumps and drops, the rest thins out and drifts off with the wind (`wind` in each scene). Every frame is recorded and drawn as it was simulated, by marching rays through it with the sun's shadow in the cloud; nothing is added for the picture, so nothing in it can flicker or pop (`src/dust`). What the cloud reaches stays covered in grey: streets, roofs and cars (`fallout` in each scene).
- **Picture.** Physically based materials, sun shadows, ambient occlusion and image-based light (`src/render`). Each picture depends only on the moment and the camera, so nothing flickers or needs to settle. Where the graphics card can't keep up, moving pictures get a little coarser; paused ones are always sharp.
- **Sound.** Cut from real recordings and played by what the simulation reports: every charge, every heavy landing with its weight and material, concrete, timber and glass giving way, and the roar when much of it happens at once. All of it is delayed and dulled by its distance and answered by the surroundings (`src/ui/sound.ts`, recordings in `src/ui/CREDITS.md`).

No game engine and no runtime dependencies in the simulation; textures, skies and recordings are CC0, see the credits for [pictures](src/render/CREDITS.md) and [sounds](src/ui/CREDITS.md).

## The house page

The Orange House also has a page of its own, without the explosives: walk around the house and up its garden, cut the hill open to look into the rooms, or switch to evening. `npm run house` writes it to `dist/house.html`, one file that works on any static host and in browsers without WebGPU.

It lives in `house/` and draws the same model as the demolition scene (`src/props/home`, `src/props/hillside.ts`, `src/scenes/hillside.ts`) with [three.js](https://threejs.org), so a change to the house shows up in both. The pictures in `house/textures` and `house/sky` are smaller copies of those in `public`.

## Making a scene

A scene is one file in `src/scenes`: it puts up panels, blocks and windows with `Builder`, says which pieces carry charges and when they go off, and names a few camera views. `src/physics/lab.html?scene=<id>` runs the bare physics for quick experiments.

## Development

```sh
npm run dev      # development server
npm run build    # type check and production build of both pages in dist/
npm run house    # only the house page, dist/house.html
```
