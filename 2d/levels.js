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
  decoy = false,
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
    decoy,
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
    name: "Calibration Sector",
    calibration: true,
    duration: 75,
    decayRate: 1.4,
    targetRescues: 3,
    minIntegrityToAdvance: 50,
    penalties: {
      wrongKey: { score: 5, integrity: 2 },
      corruptRestore: { score: 30, integrity: 12 },
      expire: { score: 20, integrity: 8 },
    },
    spawn: { x: 100, y: 270 },
    records: [
      createRecord({ id: "rec-101", label: "SELECT", prompt: "SELECT", isCorrupted: false, integrity: 100, x: 280, y: 170, vx: 10, vy: 6, radius: 17 }),
      createRecord({ id: "rec-102", label: "COMMIT", prompt: "COMMIT", isCorrupted: false, integrity: 100, x: 520, y: 230, vx: -9, vy: 7, radius: 17 }),
      createRecord({ id: "rec-103", label: "BACKUP", prompt: "BACKUP", isCorrupted: false, integrity: 100, x: 660, y: 340, vx: -8, vy: -9, radius: 17 }),
      createRecord({ id: "rec-x01", label: "DROP", prompt: "DROP", isCorrupted: true, integrity: 25, x: 400, y: 310, vx: 0, vy: 18, radius: 19 }),
    ],
    firewalls: [
      { id: "fw-101", x: 420, y: 410, width: 28, height: 68 },
    ],
  },
  {
    name: "Shifting Core",
    calibration: false,
    duration: 55,
    decayRate: 3.6,
    targetRescues: 8,
    minIntegrityToAdvance: 25,
    penalties: {
      wrongKey: { score: 10, integrity: 4 },
      corruptRestore: { score: 50, integrity: 20 },
      expire: { score: 40, integrity: 15 },
    },
    spawn: { x: 80, y: 340 },
    lanes: [
      { id: "lane-1", axis: "x", ratio: 0.30, height: 48, push: 28, dir: 1 },
      { id: "lane-2", axis: "x", ratio: 0.54, height: 48, push: 34, dir: -1 },
      { id: "lane-3", axis: "x", ratio: 0.78, height: 48, push: 30, dir: 1 },
    ],
    spawnConfig: {
      initialDelay: 2.2,
      interval: 3.4,
      minInterval: 2.2,
      maxActive: 6,
      corruptChance: 0.42,
      validPool: ["SELECT", "COMMIT", "SCHEMA", "BACKUP", "INDEX", "MERGE", "GRANT", "VERIFY", "REPLAY"],
      decoyPool: ["SELEKT", "C0MMIT", "SCHEMX", "BACKDR", "INDEX0", "MERG3", "REVOKE", "VER1FY"],
      corruptPool: ["DROPDB", "LEAKED", "WIPEIT"],
    },
    records: [
      createRecord({ id: "rec-201", label: "INDEX", prompt: "INDEX", isCorrupted: false, integrity: 100, x: 220, y: 150, vx: 42, vy: 22, radius: 16 }),
      createRecord({ id: "rec-202", label: "SCHEMA", prompt: "SCHEMA", isCorrupted: false, integrity: 100, x: 420, y: 270, vx: -38, vy: 26, radius: 16 }),
      createRecord({ id: "rec-203", label: "GRANT", prompt: "GRANT", isCorrupted: false, integrity: 100, x: 640, y: 160, vx: -34, vy: 30, radius: 16 }),
      createRecord({ id: "rec-x02", label: "SCHEMX", prompt: "SCHEMX", isCorrupted: true, decoy: true, integrity: 20, x: 310, y: 210, vx: 52, vy: 18, radius: 18 }),
      createRecord({ id: "rec-x03", label: "REVOKE", prompt: "REVOKE", isCorrupted: true, decoy: true, integrity: 18, x: 540, y: 340, vx: -28, vy: -48, radius: 18 }),
    ],
    firewalls: [
      { id: "fw-201", kind: "wall", x: 300, y: 250, width: 112, height: 24, axis: "x", amp: 85, speed: 1.35, phase: 0 },
      { id: "fw-202", kind: "wall", x: 560, y: 280, width: 24, height: 110, axis: "y", amp: 70, speed: 1.6, phase: 1.2 },
      { id: "gt-201", kind: "gate", x: 430, y: 170, width: 22, height: 104, openDuration: 2.4, closedDuration: 2.6, phase: 0.4 },
      { id: "gt-202", kind: "gate", x: 430, y: 375, width: 22, height: 104, openDuration: 2.6, closedDuration: 2.4, phase: 2.8 },
    ],
  },
];

export function getLevel(index) {
  return LEVELS[index % LEVELS.length];
}
