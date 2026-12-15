import { describe, expect, it } from "vitest";
import type { Coordinates } from "#lib/data/ld/mapping.ts";
import { Geometry } from "./geometry";

const ring = (lng: number, lat: number): Coordinates => [
    [lng, lat],
    [lng + 0.1, lat],
    [lng + 0.1, lat + 0.1],
    [lng, lat + 0.1],
    [lng, lat],
];
const west = ring(-2.8, 51.5);
const east = ring(-2.2, 51.3);

describe("Geometry.area", () => {
    it("reads a single ring as a Polygon", () => {
        const area = Geometry.area([west]);
        expect(area?.kind).toBe("Polygon");
        expect(area?.coordinates).toEqual([west]);
    });

    it("reads several rings as separate polygons, not holes", () => {
        const area = Geometry.area([west, east]);
        expect(area?.kind).toBe("MultiPolygon");
        expect(area?.coordinates).toEqual([[west], [east]]);
    });

    it("keeps a list of polygons as a MultiPolygon", () => {
        const area = Geometry.area([[west], [east]]);
        expect(area?.kind).toBe("MultiPolygon");
        expect(area?.coordinates).toEqual([[west], [east]]);
    });

    it("is null when empty or not an area", () => {
        expect(Geometry.area(null)).toBeNull();
        expect(Geometry.area([])).toBeNull();
        expect(Geometry.area(west)).toBeNull();
    });
});
