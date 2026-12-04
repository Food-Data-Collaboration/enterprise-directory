import { describe, expect, it } from "vitest";
import { Address } from "$lib/models/address";
import { Enterprise } from "$lib/models/enterprise";
import { enterprisesWithin, type Bounds } from "./config";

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
