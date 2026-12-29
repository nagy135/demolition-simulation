# Demolition Simulation

Buildings brought down in the browser: a hotel imploded floor by floor, a concrete silo felled like a tree, a cooling tower folding in on itself, and a brick house that meets a wrecking ball. Every scene is simulated once on your graphics card, then plays like a film you can walk around in: orbit, zoom, slow it down, or drag the timeline back and forth.

![The hotel, the silo, the cooling tower and the house, each halfway down](docs/scenes.jpg)

```sh
npm start
```

This installs what is needed and opens the page. It needs [Node.js](https://nodejs.org) 20.19 or newer and a current Chrome or Edge (WebGPU) on a computer with a decent graphics card; it was built and tested on an Apple M5 Pro.

## Controls

| | |
|---|---|
| Drag / two fingers or right button / wheel | turn / move / zoom |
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
- **Splinters.** Every crack throws small debris that bounces off the pieces and comes to rest on them.
- **Dust.** An air simulation pushed around by the falling pieces carries the dust that cracks, charges and impacts release. It is stored sparsely and drawn by marching rays through it, with the sun's shadow in the cloud (`src/dust`). What the cloud reaches stays covered in grey: streets, roofs and cars (`fallout` in each scene).
- **Picture.** Physically based materials, sun shadows, ambient occlusion and image-based light (`src/render`). Each picture depends only on the moment and the camera, so nothing flickers or needs to settle. Where the graphics card can't keep up, moving pictures get a little coarser; paused ones are always sharp.
- **Sound.** Synthesised from what the simulation reports: charges, breaking, glass, rubble, each delayed by its distance (`src/ui/sound.ts`).

No game engine and no runtime dependencies; textures and skies are CC0, see [CREDITS](src/render/CREDITS.md).

## Making a scene

A scene is one file in `src/scenes`: it puts up panels, blocks and windows with `Builder`, says which pieces carry charges and when they go off, and names a few camera views. `src/physics/lab.html?scene=<id>` runs the bare physics for quick experiments.

## Development

```sh
npm run dev      # development server
npm run build    # type check and production build in dist/
```
