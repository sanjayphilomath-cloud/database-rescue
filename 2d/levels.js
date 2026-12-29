export const LEVELS = [
  {
    name: "Sector 01",
    spawn: { x: 80, y: 250 },
    nodes: [
      { x: 260, y: 140, radius: 14 },
      { x: 520, y: 250, radius: 14 },
      { x: 690, y: 360, radius: 14 },
    ],
    hazards: [
      { x: 390, y: 250, width: 28, height: 140 },
    ],
  },
  {
    name: "Sector 02",
    spawn: { x: 80, y: 420 },
    nodes: [
      { x: 200, y: 120, radius: 14 },
      { x: 400, y: 250, radius: 14 },
      { x: 640, y: 140, radius: 14 },
      { x: 700, y: 400, radius: 14 },
    ],
    hazards: [
      { x: 300, y: 180, width: 120, height: 24 },
      { x: 540, y: 310, width: 24, height: 120 },
    ],
  },
];

export function getLevel(index) {
  return LEVELS[index % LEVELS.length];
}
