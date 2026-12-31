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
| Walk (Orange House) | use the joystick and drag to look, or use WASD and the arrow keys, with Shift to sprint. Esc or Exit walk returns to the previous camera |
| Patterns (Orange House) | another way to place and time the charges; the camera or the walk goes on where it is. Links keep the choice, e.g. `#hillside/split` |
| Charges, C | show where the charges sit until they go off, through the walls. Once all have gone off it returns to the start and pauses |
| Smoke, D | toggle the smoke: a breeze clears it, and it billows back |
| Recorder, R | make a film with a flying camera, see below |
| M, H, F | sound, hide the controls, full screen; in the recorder F shows the film alone on the full screen |

In Orange House, choose **Walk** at the top to start on the street, or select **Garden** first to start on the lawn. **Patterns**, **Charges** and **Smoke** stay at the bottom right while walking, without their keys. The timeline stays available. From the street you can walk through the gate, up the steps, along the front of the house and down the passage beside the garage to the mosaic. There the white door leads into the pottery workshop, and the open steps lead up to the back patio. Both ways are open at any point in the recording. **Workshop** among the views starts inside. Choose **Back door** then **Walk** to enter the first floor from the garden, or **First floor** then **Walk** to start by the living room fireplace. The stairs lead on up to the rooms under the roof; **Second floor** then **Walk** starts at the top of them. The brown door in the brick recess beside the house stands open and leads to the ground floor; **Ground floor** then **Walk** starts just inside it. The paths follow the original terrain even after the house falls.

### Recording a film

**Recorder** at the top right opens a second bar under the timeline. It has seconds of its own: as many as you set, 10 to begin with. The picture then takes the shape of the film: 1920 × 1080, or 1080 × 1920 in an upright window.

1. Pick a second on the film's line. Then pick a moment on the timeline above, aim the camera and press **Add** (K). At that second the film now shows that moment from that place. The next point may lie earlier in the simulation than the one before: time then runs backwards on the way there. Leave the moment alone and it follows from the speed.
2. The white line is the speed of the simulation: 1× is real time, 0 stands still, below that it runs backwards. Press it anywhere (or V) to get a point and pull that up or down. The number under each camera point tells which moment it shows. Behind them you see the charges and impacts, drawn out where time runs slowly: that is where slowing down shows, for the camera itself keeps its pace.
3. A camera point with a pink underline holds its moment. Between two of them the line is only the shape: slow down one part and the rest makes up for it. Switch **Hold** off and the moment follows from the speeds instead.
4. Drag points to move them in the film, scroll along the line in both directions to see it, and play it with the button in front of it (Space): from the beginning if you have just worked on a point, otherwise from where you are. **Update** gives a point the camera and the moment you see now, **Remove** (Delete) takes a point away, **Reset all** clears every point, speed and switch at once and can be undone right after. Adding another point without moving on puts it after the time a calm flight there takes. Points can also be stored while walking.
5. The two lines at the bottom say when **smoke** and **charges** are seen: filled where they are on. The smoke takes 1.2 seconds to clear and 0.8 to billow back, which its line shows as a slope from the switch on. Press a line where it should switch, drag the grips, or remove one with Delete. The buttons in front of the lines switch at the playhead, and so do **Smoke** (D) and **Charges** (C) while the recorder is open, even while the film is playing.
6. **Record** writes the whole length as an MP4 into your downloads.

**Templates** in the same bar holds camera paths that are ready to record, so far five for the Orange House. *Into the workshop* walks from the street past the mosaic into the pottery and watches the blast through its window. *Through the explosion* starts on the street, shows the charges for a moment, flies in through the window while the charges go off, circles the house into the garden, ends at the rubble in front, then loses the smoke, runs back in time and shows the fall once more without moving. Choosing it replaces the film with a copy: change whatever you like, choose it again to get the original back, or press **Undo** right after for the film you had. Templates are written in `src/film/templates.ts`, one line for each camera point. *Round and through the house* belongs to *Room by room*: while time all but stands still it goes through the gate, past the entrance door and up the steps to the garden, looks round, flies in at the back door and out of the living room window, and turns to see the house go off. Then time runs back, and it goes in at the other window and through bedroom, bathroom, kitchen, dining room and living room while the charges in each of them go off around the camera, and out as the front bursts. *Through the split* is the counterpart of *Through the explosion* for *Split in half*: it watches the cut and the fall from outside, loses the smoke, runs back in time, and in the second fall goes in through the upper window once the charges are through, while the bedroom tears apart. *Rooms laid open* belongs to *Tip forward*: the fall in its smoke from far off in front, then without smoke back in time into the bedroom, through the door into the living room while it breaks in slow motion, out where the window was, along the open rooms like a doll's house, and the rest of the fall from afar. A template made for one pattern chooses that pattern too; you can pick another one afterwards.

Every picture is drawn for its own moment, 60 for each second, so the film is smooth even where the graphics card is too slow for that. It has the sound as heard from the camera, slowed down or backwards like the picture, unless the sound is off. The film of each scene is kept in the browser. Needs a browser with WebCodecs, such as Chrome or Edge.

While a scene is being computed you already see it happen in slow motion; when the bar is full, the film starts over at full speed.

## How it works

- **Pieces.** Walls, slabs, columns and shells are cut into irregular convex pieces, bricks are bricks. Neighbours are bonded over the area they share. Every bond knows its material: how much tension, shear, bending and crushing it takes, and how far the reinforcement stretches after the concrete has cracked (`src/build`).
- **Structure.** Before the clock starts, the solver finds the load in every joint of the standing building. Charges remove a few columns; everything after that follows from weight, strength and momentum. Nothing is keyframed (`src/physics`).
- **Solver.** Rigid bodies with vertex block descent on the GPU, 240 steps per second, tens of thousands of pieces, contacts between corners and faces with friction, so that rubble piles up instead of sinking into itself. Checked on every scene: at the hardest moment fewer than one corner in a thousand sits more than 3 cm inside another piece.
- **Charges.** In the Orange House every piece of wall next to a charge has been cut into its fragments beforehand. They hide inside it until the charge goes off, then take over its place, weight and motion and are thrown out from the hole, the small ones fastest, together with the windows around them. Nothing is lost: what was wall lies about as rubble (`src/build/shatter.ts`).
- **Blasts.** What the gas of a charge does belongs to the simulated air: it shoots out of the hole and carries dust, needs room and so pushes the air on, and a few of the thrown fragments trail dust (`src/blast/gas.ts`). Flash, fire, sparks and the jolt of the camera follow from the moment alone and are drawn afresh for each picture, so they cost no memory and run backwards and in slow motion like everything else (`src/blast/fire.ts`, `src/blast/sparks.ts`; the fire is marched together with the dust in `src/dust/painter.ts`).
- **Patterns.** The Orange House can come down in eight ways. Seven of them use charges: straight down, straight down with more charges in every room of the first floor, tipped forward, split in half, folded inwards, in a wave from side to side, or from the top down. They differ only in where the charges sit, when they fire and what was sawn through beforehand; the fall is simulated afresh each time (`charge` in `src/scenes/hillside.ts`). The walls are blockwork tied by thin bars, which cracks through on the way down and breaks up on landing; only *Tip forward* and *Split in half* have walls of reinforced concrete, because there large parts have to stay whole. The roof tiles just hang on their battens, so they slide off as soon as the roof bends, and the blast breaks the windows and shakes loose what stands in the rooms.
- **Car.** The eighth way needs no charges: a car races up a ramp, jumps across the yard and goes through the kitchen window at 58 m/s, a good 200 km/h. It is led along its path until it is in the air; from there on it is some fifty pieces of bodywork that bend and tear, and what happens to the house follows from the hit alone. For this one the walls are plain blockwork: the tied walls of the other six only get a hole. The engine is the one sound that isn't recorded but calculated (`src/scenes/car.ts`).
- **Splinters.** Every crack throws small debris that bounces off the pieces and comes to rest on them.
- **Dust.** The air is simulated and pushed around by the falling pieces. It carries the dust that cracks, charges and impacts release, on a grid twice as fine as its own and only where there is dust. Eddies too small for the grid wind it up further, dense dust clumps and drops, the rest thins out and drifts off with the wind (`wind` in each scene). Every frame is recorded and drawn as it was simulated, by marching rays through it with the sun's shadow in the cloud; nothing in it can flicker or pop (`src/dust`). At the Orange House finer billows than the grid can hold are laid over the dust and carried along by it (`rough`). What the cloud reaches stays covered in grey: streets, roofs and cars (`fallout` in each scene).
- **Picture.** Physically based materials, sun shadows, ambient occlusion and image-based light (`src/render`). Each picture depends only on the moment and the camera, so nothing flickers or needs to settle. Where the graphics card can't keep up, moving pictures get a little coarser; paused ones are always sharp.
- **Films.** The camera follows one smooth curve through the points. Pictures and sound are worked out moment by moment, compressed by the browser and put into an MP4 file on the spot; nothing is uploaded (`src/film`).
- **Sound.** Cut from real recordings and played by what the simulation reports: every charge, every heavy landing with its weight and material, concrete, timber and glass giving way, and the roar when much of it happens at once. All of it is delayed and dulled by its distance and answered by the surroundings (`src/ui/sound.ts`, recordings in `src/ui/CREDITS.md`).

No game engine and no runtime dependencies in the simulation; textures, skies and recordings are CC0, see the credits for [pictures](src/render/CREDITS.md) and [sounds](src/ui/CREDITS.md).

## The house page

The Orange House also has a page of its own, without the explosives: walk around the house and up its garden, cut the hill open to look into the rooms, or switch to evening. `npm run house` writes it to `dist/house.html`, one file that works on any static host and in browsers without WebGPU.

Choose **Walk** beside the evening button to start at eye level. From Overview, walk straight through the open gate and follow the steps up the right side of the house. You can also choose a view like Garden or Landing before starting to walk.

Use **WASD** to move, hold **Shift** to sprint and drag to look around, or use **↑ ↓** to walk and **← →** to turn. On a touchscreen, move with the stick and drag with another finger to look around. **Esc** or **Exit walk** returns to the previous view. For a shortcut to the back patio, take the passage beside the garage and go up the open steps on the left of the mosaic. The white door opposite leads into the pottery workshop; **Workshop** among the views starts in there. Choose **Back door** then **Walk** to enter from the garden. Go past the stairs and the glass blocks to reach the dining table. The kitchen leads through the bathroom into the bedroom, which opens back into the living room. **First floor** starts you beside the fireplace. Up the stairs are a guest room, a bedroom, the kitchen with the desk, the craft room and a store; **Second floor** starts you at the top of the stairs. The open brown door in the brick recess beside the house leads to the ground floor: coats, the room with the television, kitchen, bathroom, study and the room with the plants. **Ground floor** starts you just inside. Use Cutaway to see the other floors.

Both pages use `src/ui/walk.ts` and `src/ui/walk.css` for walking. The standalone page lives in `house/` and draws the same model as the demolition scene (`src/props/home`, `src/props/hillside.ts`, `src/scenes/hillside.ts`) with [three.js](https://threejs.org), so a change to the house shows up in both. The pictures in `house/textures` and `house/sky` are smaller copies of those in `public`.

The light in the rooms is worked out in advance: `node house/light.mjs` follows it from the sky, the sun and the lamps through every room and writes it to `public/light`, which takes about a minute. Run it again after moving walls, windows, lamps or large furniture. `src/light.ts` says where the light is known. In the demolition scene it fades from each piece as it starts to move.

## Making a scene

A scene is one file in `src/scenes`: it puts up panels, blocks and windows with `Builder`, says which pieces carry charges and when they go off, and names a few camera views. `src/physics/lab.html?scene=<id>` runs the bare physics for quick experiments.

## Development

```sh
npm run dev      # development server
npm run build    # type check and production build of both pages in dist/
npm run house    # only the house page, dist/house.html
```
