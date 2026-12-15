import { describe, expect, it } from "vitest";
import { Address } from "#lib/models/address.ts";
import { Enterprise } from "#lib/models/enterprise.ts";
import { boundsCentre, enterprisesByDistance, enterprisesWithin, type Bounds } from "./config";

function enterprise(name: string, lnglat: { lng: number; lat: number } | null): Enterprise {
    const address = Object.assign(new Address(), { lnglat });
    return Object.assign(new Enterprise(), { id: name, name, addresses: [address] });
}

const bath = enterprise("Bath", { lng: -2.36, lat: 51.38 });
const bristol = enterprise("Bristol", { lng: -2.6, lat: 51.45 });
const london = enterprise("London", { lng: -0.12, lat: 51.5 });
const nowhere = enterprise("Nowhere", null);
const noAddress = Object.assign(new Enterprise(), { id: "none", name: "No address" });

// Roughly the West Country
const west: Bounds = [
    { lng: -3, lat: 51 },
    { lng: -2, lat: 52 },
];
const names = (enterprises: Enterprise[]) => enterprises.map((each) => each.name);

describe("enterprisesWithin", () => {
    it("keeps enterprises inside the bounds, in input order", () => {
        expect(names(enterprisesWithin([london, bristol, bath], west))).toEqual(["Bristol", "Bath"]);
    });

    it("includes points on the edge", () => {
        const edge = enterprise("Edge", { lng: -2, lat: 51 });
        expect(names(enterprisesWithin([edge], west))).toEqual(["Edge"]);
    });

    it("drops enterprises without coordinates", () => {
        expect(enterprisesWithin([nowhere, noAddress], west)).toEqual([]);
    });

    it("is empty when nothing is in view", () => {
        expect(enterprisesWithin([london], west)).toEqual([]);
        expect(enterprisesWithin([], west)).toEqual([]);
    });
});

describe("boundsCentre", () => {
    it("is the midpoint in longitude", () => {
        expect(boundsCentre(west).lng).toBe(-2.5);
    });

    it("uses the Mercator midpoint in latitude, north of the plain average", () => {
        const { lat } = boundsCentre([
            { lng: -10, lat: 40 },
            { lng: 10, lat: 60 },
        ]);
        expect(lat).toBeGreaterThan(50);
        expect(lat).toBeCloseTo(51.07, 2);
    });

    it("is exact for bounds symmetric about the equator", () => {
        expect(boundsCentre([{ lng: 0, lat: -30 }, { lng: 10, lat: 30 }]).lat).toBeCloseTo(0, 10);
    });
});

describe("enterprisesByDistance", () => {
    it("puts the nearest to the centre first", () => {
        const centre = { lng: -2.6, lat: 51.45 }; // Bristol
        expect(names(enterprisesByDistance([london, bath, bristol], centre))).toEqual(["Bristol", "Bath", "London"]);
    });

    it("scales longitude by latitude", () => {
        // 1° east at 60°N is about half as far as 0.6° north.
        const centre = { lng: 0, lat: 60 };
        const east = enterprise("East", { lng: 1, lat: 60 });
        const north = enterprise("North", { lng: 0, lat: 60.6 });
        expect(names(enterprisesByDistance([north, east], centre))).toEqual(["East", "North"]);
    });

    it("keeps enterprises without coordinates, last and in input order", () => {
        const sorted = enterprisesByDistance([nowhere, london, noAddress, bath], bristol.addresses[0].lnglat!);
        expect(names(sorted)).toEqual(["Bath", "London", "Nowhere", "No address"]);
    });

    it("does not mutate its input", () => {
        const input = [london, bristol];
        enterprisesByDistance(input, { lng: -2.6, lat: 51.45 });
        expect(names(input)).toEqual(["London", "Bristol"]);
    });
});
