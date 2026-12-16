import { describe, expect, it } from "vitest";
import { Address } from "#lib/models/address.ts";
import { Enterprise } from "#lib/models/enterprise.ts";
import { Geometry } from "#lib/models/geometry.ts";
import { Place } from "#lib/models/place.ts";
import type { Coordinates } from "#lib/data/ld/mapping.ts";
import { overlayBounds, overlayFeatures, overlayForEnterprise, overlayOutlines, type MapOverlay } from "./overlay";

const square = Geometry.of("Polygon", [
    [
        [-2.4, 51.3],
        [-2.3, 51.3],
        [-2.3, 51.4],
        [-2.4, 51.4],
        [-2.4, 51.3],
    ],
]);
const twoSquares = Geometry.of("MultiPolygon", [
    square.coordinates,
    [
        [
            [-1, 52],
            [-0.9, 52],
            [-0.9, 52.1],
            [-1, 52],
        ],
    ],
]);
const bath = { lng: -2.36, lat: 51.38 };
const bristol = { lng: -2.6, lat: 51.45 };
const depot = { lnglat: bristol, title: "Days Road Local Depot" };

describe("overlayFeatures", () => {
    it("makes one feature per area, leaving points to markers", () => {
        const features = overlayFeatures({ areas: [square, twoSquares], points: [depot] }).features;
        expect(features.map((feature) => feature.geometry.type)).toEqual(["Polygon", "MultiPolygon"]);
        expect(features[0].geometry).toEqual({ type: "Polygon", coordinates: square.coordinates });
    });
});

describe("overlayOutlines", () => {
    it("makes one LineString per ring, holes and multipolygon parts included", () => {
        const hole: Coordinates = [
            [-2.38, 51.32],
            [-2.32, 51.32],
            [-2.35, 51.36],
            [-2.38, 51.32],
        ];
        const withHole = Geometry.of("Polygon", [...(square.coordinates as Coordinates[]), hole]);
        const features = overlayOutlines({ areas: [withHole, twoSquares], points: [depot] }).features;
        expect(features.map((feature) => feature.geometry.type)).toEqual(Array(4).fill("LineString"));
        expect(features[0].geometry).toEqual({ type: "LineString", coordinates: square.coordinates[0] });
        expect(features[1].geometry).toEqual({ type: "LineString", coordinates: hole });
        expect(features[3].geometry).toEqual({ type: "LineString", coordinates: (twoSquares.coordinates[1] as Coordinates[])[0] });
    });
});

describe("overlayBounds", () => {
    it("covers areas, points and the anchor", () => {
        const overlay: MapOverlay = { areas: [twoSquares], points: [depot], anchor: { lng: 0, lat: 50 } };
        expect(overlayBounds(overlay)).toEqual([
            { lng: -2.6, lat: 50 },
            { lng: 0, lat: 52.1 },
        ]);
    });

    it("is null with only an anchor, or nothing", () => {
        expect(overlayBounds({ areas: [], points: [], anchor: bath })).toBeNull();
        expect(overlayBounds({ areas: [], points: [] })).toBeNull();
    });
});

describe("overlayForEnterprise", () => {
    it("uses the delivery area, distribution points and pin", () => {
        const address = Object.assign(new Address(), { lnglat: bath });
        const place = Object.assign(new Place(), { name: "Days Road Local Depot" });
        const enterprise = Object.assign(new Enterprise(), {
            addresses: [address],
            deliveryArea: square,
            distributionPoints: [{ lnglat: bristol, place }],
        });
        expect(overlayForEnterprise(enterprise)).toEqual({ areas: [square], points: [depot], anchor: bath });
    });

    it("titles a distribution point generically when its place is unknown or unnamed", () => {
        const enterprise = Object.assign(new Enterprise(), {
            distributionPoints: [
                { lnglat: bristol, place: null },
                { lnglat: bath, place: new Place() },
            ],
        });
        expect(overlayForEnterprise(enterprise).points.map((point) => point.title)).toEqual([
            "Distribution point",
            "Distribution point",
        ]);
    });

    it("has no areas when there's no delivery area", () => {
        const overlay = overlayForEnterprise(new Enterprise());
        expect(overlay).toEqual({ areas: [], points: [], anchor: undefined });
    });
});
