// Lamps that go on in the evening. Those in rooms come first; light.mjs lets them light the rooms, with shadows; those marked `day` burn faintly by day too, where little daylight comes in. Those marked `within` shine into their room only: outside they would be seen through the walls.
const warm = [1, .62, .30], room = [1, .70, .42], white = [1, .9, .8];
export const LAMPS = [
  // ground floor: the two rooms on the street, television, kitchen, bath, vestibule, lavatory
  { at: [-2.75, 5.72, -2.25], day: 1, reach: 5, color: room, power: 2.6 }, { at: [2.1, 5.72, -2.55], day: 1, reach: 5, color: room, power: 2.8 }, { at: [1.8, 6.4, -6.5], day: 1, reach: 4.4, color: room, power: 2.2 },
  { at: [-1.7, 6.35, -6.6], day: 1, reach: 4, color: white, power: 2 }, { at: [-4.1, 6.35, -6.3], day: 1, reach: 3.6, color: room, power: 1.7 }, { at: [4.25, 6.2, -6.1], day: 1, reach: 3.4, color: white, power: 1.4 }, { at: [4.15, 6.4, -8.2], day: 1, reach: 2.6, color: room, power: 0.8 },
  // first floor: front left and right, the wing at the back, bath, kitchen
  { at: [-3, 9.2, -2.4], reach: 4.5, color: room, power: 2.8 }, { at: [2.6, 9.2, -2.4], reach: 4.5, color: room, power: 2.8 },
  { at: [2.6, 8.9, -9.8], reach: 4.3, color: room, power: 2.5 },
  { at: [-1.76, 9.18, -6.31], reach: 3.8, color: room, power: 2 }, { at: [3.97, 9.22, -5.91], reach: 3.7, color: room, power: 1.8 },
  { at: [.65, 8.62, -6.57], reach: 3.2, color: room, power: 1.1 }, { at: [-4.02, 9.18, -6.26], reach: 3.6, color: room, power: 1.8 },
  // under the roof: hall, guest room, bedroom, kitchen, craft room, store
  { at: [-0.5, 12.0, -6.3], reach: 3.6, color: room, power: 1.5 }, { at: [-3.4, 12.0, -6.4], reach: 3.6, color: room, power: 1.5 }, { at: [-3.5, 12.0, -3.2], reach: 3.2, color: room, power: 1.3 },
  { at: [2.4, 12.0, -2.9], reach: 4.4, color: room, power: 2 }, { at: [2.8, 12.0, -6.1], reach: 4.4, color: room, power: 2.2 }, { at: [3.4, 11.5, -9.7], reach: 3, color: room, power: 0.9 },
  // the garage: strip lights under the beams, floodlight behind the door
  { at: [-8.72, 1.94, 3], day: 1, within: 1, reach: 4, color: white, power: 2.4 }, { at: [-8.72, 1.94, 4.8], day: 1, within: 1, reach: 4, color: white, power: 2.4 }, { at: [-7.45, 3.42, 6.95], day: 1, within: 1, reach: 4.5, color: room, power: 2 },
  // outside: gate, entrance, passage beside the garage, terrace, court, steps, summer house, aviary
  { at: [6.75, 2.35, 7.0], reach: 5, color: warm, power: 5 }, { at: [6.35, 5.7, -5.7], reach: 5.5, color: warm, power: 6 }, { at: [-6.2, 4.0, -1.5], reach: 5.5, color: warm, power: 9 }, { at: [-6.3, 4.1, 0.9], reach: 4.5, color: warm, power: 6 },
  { at: [2.5, 9.35, -11.75], reach: 7, color: warm, power: 9 }, { at: [6.5, 7.9, -11.1], reach: 5, color: warm, power: 4 }, { at: [6.4, 9.6, -18.6], reach: 5.5, color: warm, power: 5 }, { at: [10.6, 9.7, -15.2], reach: 6, color: warm, power: 10 },
  { at: [-2.6, 13.2, -23.2], reach: 6.5, color: warm, power: 9 }, { at: [2.6, 13.2, -23.2], reach: 6.5, color: warm, power: 9 }, { at: [5.0, 13.6, -26.6], reach: 5, color: warm, power: 6 }, { at: [0, 14, -28], reach: 6, color: room, power: 8 },
];
