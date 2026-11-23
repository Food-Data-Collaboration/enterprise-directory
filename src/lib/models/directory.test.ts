import { describe, expect, it } from "vitest";
import { emptyGraph, mapGraph } from "$lib/data/ld/mapping";
import { sioldata } from "$lib/data/ld/__fixtures__/sioldata";
import { ukEnterpriseGraph } from "$lib/data/uk_enterprises";
import { Directory } from "./directory";

const directory = () => Directory.fromData(mapGraph(Object.values(sioldata())));

describe("Directory.fromData", () => {
    it("builds enterprises with their scalar fields", () => {
        const [enterprise] = directory().enterprises;

        expect(enterprise).toMatchObject({
            name: "Blackdown Hills Orchard",
            profileId: "6",
            email: "hello@blackdown.example",
            logoUrl: "https://img.test/logo.png", // falls back to ofn:logo_url
            contactName: "Priya Brown",
            vatNumber: "GB238849696",
            vatStatus: false,
        });
    });

    it("joins addresses and products, including /enterprise_addresses/ ids", () => {
        const [enterprise] = directory().enterprises;

        expect(enterprise.addresses.map((address) => address.city)).toEqual(["Bath"]);
        expect(enterprise.addresses[0].lnglat).toEqual({ lng: -2.38335, lat: 51.46762 });
        expect(enterprise.products.map((product) => product.name)).toEqual(["Sourdough Loaf", "Strawberries"]);
        expect(enterprise.products[0]).toMatchObject({
            enterpriseId: "6",
            enterpriseName: "Blackdown Hills Orchard",
            profileId: "14",
            typeLabel: "Local grocery store",
        });
    });

    it("lists catalog items with their product and offers", () => {
        const [item] = directory().enterprises[0].catalogItems;

        expect(item.sku).toBe("SD-1");
        expect(item.stock).toBe(64);
        expect(item.product?.name).toBe("Sourdough Loaf");
        expect(item.offers.map((offer) => offer.id)).toEqual(["https://data.test/offers/1/"]);
    });

    it("resolves services through the join record, despite trailing-slash mismatches", () => {
        expect(directory().enterprises[0].services.map((service) => service.name)).toEqual(["Venue hire"]);
    });

    it("finds places, sale sessions and pickup options via template sale sessions", () => {
        const [enterprise] = directory().enterprises;
        const [place] = enterprise.places;

        expect(place.name).toBe("Farm Gate Shop");
        expect(place.address?.street).toBe("Farm Lane");
        expect(enterprise.saleSessions).toHaveLength(1);
        expect(enterprise.saleSessions[0].start).toEqual(new Date("2026-06-06T08:00:00Z"));
        expect(enterprise.saleSessions[0].placeId).toBe(place.id);
        expect(place.shippingOptions.map((option) => option.kind)).toEqual(["pickup"]);
        expect(enterprise.shippingOptions.map((option) => [option.kind, option.fee, option.placeId])).toEqual([
            ["pickup", 0, place.id],
        ]);
    });

    it("maps social media, coordinations and people", () => {
        const all = directory();
        const [enterprise] = all.enterprises;

        expect(enterprise.socialMedia[0]).toMatchObject({ label: "Whatsapp phone", url: "https://wa.test/987645" });
        expect(enterprise.coordinations[0]).toMatchObject({ name: "Bath Saturday Market Hub", marginPercent: 10 });
        expect(enterprise.coordinations[0].saleSessions).toHaveLength(1);
        expect(all.persons[0].fullName).toBe("Carrot Admin");
    });

    it("finds shipping options through their place when the session doesn't list them", () => {
        const data = sioldata();
        data.saleSessions["ldp:contains"][0]["dfc-b:hasOption"] = { "@id": "x", "@type": "ldp:Container", "ldp:contains": [] };

        const [enterprise] = Directory.fromData(mapGraph(Object.values(data))).enterprises;
        expect(enterprise.saleSessions[0].shippingOptions).toEqual([]);
        expect(enterprise.shippingOptions.map((option) => option.kind)).toEqual(["pickup"]);
    });

    it("looks things up by @id with or without a trailing slash", () => {
        const all = directory();

        expect(all.enterprise("https://data.test/organizations/6")?.name).toBe("Blackdown Hills Orchard");
        expect(all.product("https://data.test/supplied_products/15/")?.name).toBe("Strawberries");
        expect(all.place("https://data.test/physicalplaces/9/")?.address).toBeNull();
        expect(all.enterprise("https://data.test/organizations/404/")).toBeNull();
    });

    it("produces models free of cycles", () => {
        expect(() => JSON.stringify(directory().enterprises)).not.toThrow();
    });

    it("drops unnamed organisations and handles an empty graph", () => {
        const graph = mapGraph(Object.values(sioldata()));
        graph.organizations[0].name = null;

        expect(Directory.fromData(graph).enterprises).toEqual([]);
        expect(Directory.fromData(emptyGraph()).enterprises).toEqual([]);
    });

    it("builds the dummy graph", () => {
        const dummy = Directory.fromData(ukEnterpriseGraph());

        expect(dummy.enterprises.length).toBeGreaterThan(0);
        expect(dummy.enterprises.every((enterprise) => enterprise.addresses[0]?.lnglat)).toBe(true);
    });
});
