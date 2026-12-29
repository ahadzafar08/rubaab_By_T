// public/lib/motion.js
export function wrapIndex(index, count) {
    if (!Number.isInteger(index) || !Number.isInteger(count) || count < 1) {
        throw new RangeError("Carousel indices must be integers and the item count must be positive.");
    }
    return ((index % count) + count) % count;
}

export function carouselSlot(index, activeIndex, count) {
    if (!Number.isInteger(index) || !Number.isInteger(activeIndex)) {
        throw new RangeError("Carousel indices must be integers.");
    }
    const offset = wrapIndex(index - activeIndex, count);
    if (offset === 0) return "front";
    if (offset === 1) return "right";
    if (offset === count - 1) return "left";
    return "back";
}

export function pointerPose(clientX, clientY, rectangle) {
    const { left, top, width, height } = rectangle;
    if (![clientX, clientY, left, top, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
        throw new RangeError("Pointer motion requires finite coordinates and a visible surface.");
    }
    const x = Math.max(0, Math.min(1, (clientX - left) / width));
    const y = Math.max(0, Math.min(1, (clientY - top) / height));
    return {
        lightX: x * 100,
        lightY: y * 100,
        tiltX: (0.5 - y) * 6,
        tiltY: (x - 0.5) * 8,
        shiftX: (x - 0.5) * 18,
        shiftY: (y - 0.5) * 12,
    };
}

export function dragOffset(distance) {
    if (!Number.isFinite(distance)) throw new RangeError("Drag distance must be finite.");
    return Math.max(-60, Math.min(60, distance * 0.25));
}

// test/motion.test.mjs
// import { describe, it } from "node:test";
// import assert from "node:assert/strict";
// import { wrapIndex, carouselSlot, pointerPose, dragOffset } from "../public/lib/motion.js";
// import { initialState } from "../public/lib/commerce.js";
// import { heroLooks, heroStage } from "../public/lib/views.js";
//
// describe("continuous hero scene state", () => {
//     it("wraps both directions and large jumps without invalid positions", () => {
//         assert.equal(wrapIndex(4, 4), 0);
//         assert.equal(wrapIndex(-1, 4), 3);
//         assert.equal(wrapIndex(13, 4), 1);
//         assert.equal(wrapIndex(-9, 4), 3);
//         assert.equal(wrapIndex(0, 1), 0);
//     });
//     it("keeps exactly one model in each depth slot for every featured look", () => {
//         for (let active = 0; active < 4; active++) {
//             const slots = Array.from({ length: 4 }, (_, index) => carouselSlot(index, active, 4));
//             assert.deepEqual([...slots].sort(), ["back", "front", "left", "right"]);
//             assert.equal(slots[active], "front");
//             assert.equal(slots[wrapIndex(active - 1, 4)], "left");
//             assert.equal(slots[wrapIndex(active + 1, 4)], "right");
//         }
//     });
//     it("rejects invalid indices and counts explicitly", () => {
//         for (const [index, count] of [[0, 0], [0, -1], [NaN, 4], [1.5, 4], ["1", 4], [1, 2.5]]) {
//             assert.throws(() => wrapIndex(index, count), RangeError);
//         }
//         assert.throws(() => carouselSlot("0", 0, 4), RangeError);
//         assert.throws(() => carouselSlot(0, NaN, 4), RangeError);
//     });
//     it("renders the same four model keys and one accessible selected look at each position", () => {
//         const state = initialState();
//         const looks = heroLooks(state);
//         for (let active = 0; active < looks.length; active++) {
//             const html = heroStage(state, active);
//             const modelKeys = [...html.matchAll(/data-hero-model="([^"]+)"/g)].map((match) => match[1]);
//             assert.deepEqual(modelKeys, looks.map((product) => product.id));
//             assert.equal((html.match(/data-slot="front"/g) || []).length, 1);
//             assert.equal((html.match(/class="stage-figure"[^>]*aria-hidden="false"/g) || []).length, 1);
//             assert.equal((html.match(/aria-pressed="true"/g) || []).length, 1);
//             assert.match(html, new RegExp(`data-action="hero-select" data-index="${active}"[^>]*aria-pressed="true"`));
//             assert.ok(html.includes(`data-hero-link href="/products/${looks[active].slug}"`));
//             assert.ok(html.includes(`<h3 data-hero-name>${looks[active].name}</h3>`));
//             assert.match(html, /The looks do not rotate automatically/);
//         }
//     });
//     it("normalizes a wrapped initial render", () => {
//         const html = heroStage(initialState(), -1);
//         assert.match(html, /data-hero-name>Dusk Blue/);
//         assert.match(html, /data-hero-count>04 \/ 04/);
//     });
// });
//
// describe("bounded interaction motion", () => {
//     const rectangle = { left: 100, top: 50, width: 200, height: 300 };
//     it("keeps a centered pointer neutral", () => {
//         assert.deepEqual(pointerPose(200, 200, rectangle), {
//             lightX: 50, lightY: 50, tiltX: 0, tiltY: 0, shiftX: 0, shiftY: 0,
//         });
//     });
//     it("limits tilt, image displacement and lighting at the surface edges", () => {
//         assert.deepEqual(pointerPose(-500, -500, rectangle), {
//             lightX: 0, lightY: 0, tiltX: 3, tiltY: -4, shiftX: -9, shiftY: -6,
//         });
//         assert.deepEqual(pointerPose(5000, 5000, rectangle), {
//             lightX: 100, lightY: 100, tiltX: -3, tiltY: 4, shiftX: 9, shiftY: 6,
//         });
//     });
//     it("rejects invalid geometry instead of producing NaN CSS values", () => {
//         assert.throws(() => pointerPose(NaN, 200, rectangle), RangeError);
//         assert.throws(() => pointerPose(200, 200, { ...rectangle, width: 0 }), RangeError);
//         assert.throws(() => pointerPose(200, 200, { ...rectangle, height: -1 }), RangeError);
//         assert.throws(() => pointerPose(200, 200, { ...rectangle, left: Infinity }), RangeError);
//     });
//     it("gives drag feedback without allowing a model to escape its stage", () => {
//         assert.equal(dragOffset(80), 20);
//         assert.equal(dragOffset(-80), -20);
//         assert.equal(dragOffset(1000), 60);
//         assert.equal(dragOffset(-1000), -60);
//         assert.throws(() => dragOffset(Infinity), RangeError);
//     });
// });
