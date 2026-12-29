export const RECORD_STATES = {
  ACTIVE: "active",
  RESCUED: "rescued",
  CORRUPTED: "corrupted",
  DESTROYED: "destroyed",
};

/**
 * Creates a normalized database record entity.
 */
export function createRecord({
  id,
  label,
  prompt = label,
  isCorrupted = false,
  integrity = 100,
  x = 0,
  y = 0,
  vx = 0,
  vy = 0,
  radius = 18,
  state = isCorrupted ? RECORD_STATES.CORRUPTED : RECORD_STATES.ACTIVE,
}) {
  return {
    id,
    label,
    prompt,
    isCorrupted,
    integrity,
    x,
    y,
    vx,
    vy,
    radius,
    state,
  };
}

export const LEVELS = [
  {
    name: "Sector 01",
    spawn: { x: 80, y: 250 },
    records: [
      createRecord({ id: "rec-101", label: "SELECT", prompt: "SELECT", isCorrupted: false, integrity: 100, x: 260, y: 140, vx: 35, vy: 25, radius: 16 }),
      createRecord({ id: "rec-102", label: "COMMIT", prompt: "COMMIT", isCorrupted: false, integrity: 100, x: 520, y: 250, vx: -30, vy: 20, radius: 16 }),
      createRecord({ id: "rec-103", label: "BACKUP", prompt: "BACKUP", isCorrupted: false, integrity: 100, x: 690, y: 360, vx: -25, vy: -30, radius: 16 }),
      createRecord({ id: "rec-x01", label: "DROP *", prompt: "DROP *", isCorrupted: true, integrity: 25, x: 390, y: 250, vx: 0, vy: 55, radius: 18 }),
    ],
    firewalls: [
      { id: "fw-101", x: 340, y: 300, width: 32, height: 110 },
    ],
  },
  {
    name: "Sector 02",
    spawn: { x: 80, y: 420 },
    records: [
      createRecord({ id: "rec-201", label: "INDEX", prompt: "INDEX", isCorrupted: false, integrity: 100, x: 200, y: 120, vx: 40, vy: 25, radius: 16 }),
      createRecord({ id: "rec-202", label: "SCHEMA", prompt: "SCHEMA", isCorrupted: false, integrity: 100, x: 400, y: 250, vx: -35, vy: 30, radius: 16 }),
      createRecord({ id: "rec-203", label: "REPLAY", prompt: "REPLAY", isCorrupted: false, integrity: 100, x: 640, y: 140, vx: -30, vy: 35, radius: 16 }),
      createRecord({ id: "rec-204", label: "VERIFY", prompt: "VERIFY", isCorrupted: false, integrity: 100, x: 700, y: 400, vx: -40, vy: -25, radius: 16 }),
      createRecord({ id: "rec-x02", label: "CORRUPT", prompt: "CORRUPT", isCorrupted: true, integrity: 20, x: 300, y: 180, vx: 55, vy: 20, radius: 18 }),
      createRecord({ id: "rec-x03", label: "LEAK", prompt: "LEAK", isCorrupted: true, integrity: 15, x: 540, y: 310, vx: -25, vy: -55, radius: 18 }),
    ],
    firewalls: [
      { id: "fw-201", x: 280, y: 260, width: 120, height: 26 },
      { id: "fw-202", x: 540, y: 190, width: 28, height: 120 },
    ],
  },
];

export function getLevel(index) {
  return LEVELS[index % LEVELS.length];
}
