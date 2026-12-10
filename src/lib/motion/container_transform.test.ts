import { describe, expect, it } from "vitest";
import { morphInsets } from "./container_transform";

const box = (left: number, top: number, right: number, bottom: number) => ({
    left,
    top,
    right,
    bottom,
});

describe("morphInsets", () => {
    it("crops the target down to a card inside it", () => {
        expect(morphInsets(box(20, 100, 380, 400), box(0, 0, 400, 800))).toEqual({
            top: 100,
            right: 20,
            bottom: 400,
            left: 20,
        });
    });

    it("clamps a card that pokes out of the target", () => {
        expect(morphInsets(box(-10, 700, 380, 1000), box(0, 0, 400, 800))).toEqual({
            top: 700,
            right: 20,
            bottom: 0,
            left: 0,
        });
    });

    it("is all zeros for identical rects", () => {
        const rect = box(0, 0, 400, 800);
        expect(morphInsets(rect, rect)).toEqual({ top: 0, right: 0, bottom: 0, left: 0 });
    });
});
