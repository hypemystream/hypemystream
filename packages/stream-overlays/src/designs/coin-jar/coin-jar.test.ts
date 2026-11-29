import { describe, expect, it } from "vitest";
import { JarWorld, hashSeed, jarIsFull, seededRandom } from "./physics";
import { GIFT_BODY, giftRadius, jarShape } from "./shapes";

const VALUES = [1, 1, 5, 1, 30, 99, 1, 299, 1000, 1, 29999, 10, 1, 500, 1, 1, 7000, 1];
const shape = jarShape();

function world(): JarWorld {
  return new JarWorld(shape.walls, giftRadius(1e9, shape.innerWidth) * GIFT_BODY, {
    region: shape.innerRegion,
    mouthY: shape.mouthY,
    centreX: 400,
    mouthHalfWidth: 108,
  });
}

/** Drops gifts the way the stage does, `gap` steps apart, then lets everything settle. */
function drop(w: JarWorld, count: number, gap: number, prefix = "drop") {
  for (let i = 0; i < count; i++) {
    const id = `${prefix}-${i}`;
    const rand = seededRandom(hashSeed(id));
    // The physics circle the stage uses (the picture is drawn at full size round it).
    const r = giftRadius(VALUES[i % VALUES.length], shape.innerWidth) * GIFT_BODY;
    const span = Math.max(0, shape.drop.right - shape.drop.left - 2 * r);
    w.add(id, shape.drop.left + r + rand() * span, shape.drop.y - r, r, (rand() - 0.5) * 80, 60 + rand() * 60);
    for (let s = 0; s < gap; s++) w.step();
    // As the stage does: once full, the jar's contents settle for good.
    if (jarIsFull(w, shape.fullY, 279, 521)) w.freezeJar(shape.fullY + 30);
  }
  let steps = 0;
  for (; steps < 4000 && w.awake; steps++) w.step();
  return steps;
}

/** Point in polygon, for checking which side of the glass a gift ended up on. */
function insideJar(x: number, y: number): boolean {
  const poly = shape.innerRegion;
  let hit = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

describe("coin jar gift size", () => {
  const { innerWidth } = shape;
  /** The base size: 9% to 15% of the jar's width across, on a log scale up to a Lion. */
  const base = (value: number) =>
    (innerWidth * 0.09 + innerWidth * 0.06 * Math.sqrt(Math.min(1, Math.log10(value) / Math.log10(30000)))) / 2;

  it("keeps gifts under 199 coins at their base size", () => {
    for (const value of [1, 5, 10, 30, 99, 198]) expect(giftRadius(value, innerWidth)).toBeCloseTo(base(value), 6);
  });

  it("scales every gift with the gift size setting, and the biggest with the big gift setting", () => {
    expect(giftRadius(1, innerWidth, { scale: 1.3 })).toBeCloseTo(base(1) * 1.3, 6);
    expect(giftRadius(29999, innerWidth, { bigMax: 1 })).toBeCloseTo(base(29999), 6);
    expect(giftRadius(199, innerWidth, { bigMax: 1.5 })).toBeCloseTo(base(199) * 1.1, 6);
    expect(giftRadius(29999, innerWidth, { bigMax: 1.5 })).toBeCloseTo(base(29999) * 1.5, 1);
    // The biggest gift at the largest settings still fits through the jar's mouth (216 px across).
    expect(giftRadius(1e9, innerWidth, { scale: 1.3, bigMax: 2 }) * 2).toBeLessThan(216);
  });

  it("draws gifts of 199+ coins 20% bigger, growing to twice the base size (30% of the jar) at a Lion", () => {
    expect(giftRadius(199, innerWidth)).toBeCloseTo(base(199) * 1.2, 6);
    expect(giftRadius(1000, innerWidth)).toBeGreaterThan(base(1000) * 1.2);
    expect(giftRadius(29999, innerWidth)).toBeCloseTo(base(29999) * 2, 1);
    expect(giftRadius(1e9, innerWidth) * 2).toBeLessThanOrEqual(innerWidth * 0.3 + 1e-9);
  });
});

// Real simulations of thousands of physics steps: seconds each, more on a busy CI runner.
describe("coin jar physics", { timeout: 60_000 }, () => {
  it("lands the same drops the same way every time (a reload rebuilds the same jar)", () => {
    const positions = () => {
      const w = world();
      drop(w, 60, 14);
      return w.bodies.map((b) => [Math.round(b.x * 100), Math.round(b.y * 100)]);
    };
    expect(positions()).toEqual(positions());
  });

  it("keeps a jar that isn't full yet entirely inside, at rest", () => {
    const w = world();
    const steps = drop(w, 22, 18);
    expect(steps).toBeLessThan(4000);
    expect(w.bodies).toHaveLength(22);
    for (const b of w.bodies) {
      expect(b.inJar).toBe(true);
      expect(insideJar(b.x, b.y)).toBe(true);
    }
    expect(jarIsFull(w, shape.fullY, 279, 521)).toBe(false);
  });

  for (const gap of [3, 8, 18]) {
    it(`overfills down the outside at any pace (a gift every ${gap} steps) without a gift passing through the glass`, () => {
      const w = world();
      const steps = drop(w, 150, gap, `g${gap}`);
      expect(steps).toBeLessThan(4000);
      expect(jarIsFull(w, shape.fullY, 279, 521)).toBe(true);
      // Nothing lost: the floor runs well past the canvas either side.
      expect(w.bodies).toHaveLength(150);
      const spilled = w.bodies.filter((b) => !b.inJar);
      expect(spilled.filter((b) => b.y > shape.floorY - 80).length).toBeGreaterThan(5);
      for (const b of w.bodies) {
        // Each gift is on the side of the glass it thinks it is: inside the jar, or out (never stuck in the glass).
        expect(insideJar(b.x, b.y)).toBe(b.inJar);
        expect(b.y).toBeLessThan(shape.floorY);
      }
    });
  }
});
