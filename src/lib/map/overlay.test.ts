import { describe, expect, it } from "vitest";
import { Address } from "$lib/models/address";
import { Enterprise } from "$lib/models/enterprise";
import { Geometry } from "$lib/models/geometry";
import { overlayBounds, overlayFeatures, overlayForEnterprise, type MapOverlay } from "./overlay";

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

describe("overlayFeatures", () => {
    it("makes one feature per area, leaving points to markers", () => {
        const features = overlayFeatures({ areas: [square, twoSquares], points: [bristol] }).features;
        expect(features.map((feature) => feature.geometry.type)).toEqual(["Polygon", "MultiPolygon"]);
        expect(features[0].geometry).toEqual({ type: "Polygon", coordinates: square.coordinates });
    });
});

describe("overlayBounds", () => {
    it("covers areas, points and the anchor", () => {
        const overlay: MapOverlay = { areas: [twoSquares], points: [bristol], anchor: { lng: 0, lat: 50 } };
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
        const enterprise = Object.assign(new Enterprise(), {
            addresses: [address],
            deliveryArea: square,
            distributionPoints: [bristol],
        });
        expect(overlayForEnterprise(enterprise)).toEqual({ areas: [square], points: [bristol], anchor: bath });
    });

    it("has no areas when there's no delivery area", () => {
        const overlay = overlayForEnterprise(new Enterprise());
        expect(overlay).toEqual({ areas: [], points: [], anchor: undefined });
    });
});
