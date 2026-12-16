import { describe, expect, it } from "vitest";
import { coordinates } from "./jsonld";
import { emptyGraph, mapGraph } from "./mapping";
import { container, sioldata } from "./__fixtures__/sioldata";

const graph = () => mapGraph(Object.values(sioldata()));

describe("mapGraph", () => {
    it("maps organisations with every link kept as @ids", () => {
        const [organization] = graph().organizations;

        expect(organization).toMatchObject({
            $id: "https://data.test/organizations/6/",
            name: "Blackdown Hills Orchard",
            description: "Pasture-fed livestock.",
            logo: null,
            logoUrl: "https://img.test/logo.png",
            contactName: "Priya Brown",
            vatStatus: false,
            addressIds: ["https://data.test/enterprise_addresses/5/"],
            productIds: ["https://data.test/supplied_products/14/", "https://data.test/supplied_products/15/"],
            organizationServiceIds: ["https://data.test/sorgainzation-ervices/1"],
            shippingOptionIds: [],
            customerCategoryIds: [],
        });
    });

    it("reads all four link shapes: container, single stub, plain array and null", () => {
        const data = graph();
        const [farmGate, online] = data.places;

        expect(data.catalogItems[0].productId).toBe("https://data.test/supplied_products/14/");
        expect(data.catalogItems[0].offerIds).toEqual(["https://data.test/offers/1/"]);
        expect(farmGate.addressId).toBe("https://data.test/physicalplaceaddresss/1/");
        expect(farmGate.saleSessionIds).toEqual(["https://data.test/salesessions/1/"]);
        expect(farmGate.templateSaleSessionIds).toEqual(["https://data.test/templatesalesessions/1/"]);
        expect(online.addressId).toBeNull();
        expect(data.offers[0].priceId).toBeNull();
    });

    it("pools addresses from both address containers", () => {
        expect(graph().addresses.map((address) => address.$id)).toEqual([
            "https://data.test/enterprise_addresses/5/",
            "https://data.test/physicalplaceaddresss/1/",
        ]);
    });

    it("reads numbers and unprefixed terms", () => {
        const data = graph();
        expect(data.catalogItems[0].stock).toBe(64);
        expect(data.coordinations[0].marginPercent).toBe(10);
        expect(data.shippingOptions[0]).toMatchObject({ fee: 0, kind: expect.stringContaining("#PickupOption") });
        expect(data.products[0].variantOfId).toBe("https://shop.test/api/dfc/product_groups/361194");
    });

    it("reads @value objects and arrays as literals", () => {
        const data = sioldata();
        const [org] = data.organizations["ldp:contains"];
        org["dfc-b:name"] = [{ "@value": "Blackdown Hills Orchard", "@language": "en" }];
        org["dfc-b:hasPhoneNumber"] = { "@value": 1234 };

        const [organization] = mapGraph(Object.values(data)).organizations;
        expect(organization.name).toBe("Blackdown Hills Orchard");
        expect(organization.phone).toBe("1234");
    });

    it("uses records embedded in place of stubs, preferring the fuller copy", () => {
        const data = sioldata();
        const [org] = data.organizations["ldp:contains"];
        org["dfc-b:supplies"] = container("https://data.test/organizations/6/supplied_products/", [
            { "@id": "https://data.test/supplied_products/99/", "@type": "dfc-b:SuppliedProduct", "dfc-b:name": "Embedded Jam" },
            { "@id": "https://data.test/supplied_products/14/", "@type": "dfc-b:SuppliedProduct" },
        ]);

        const products = mapGraph(Object.values(data)).products;
        expect(products.map((product) => product.name).sort()).toEqual(["Embedded Jam", "Sourdough Loaf", "Strawberries"]);
    });

    it("splits members by @type, wherever they were served", () => {
        const data = sioldata();
        data.organizations["ldp:contains"].push({
            "@id": "https://data.test/persons/9/",
            "@type": "dfc-b:Person",
            "dfc-b:firstName": "Not an organisation",
        });

        const mapped = mapGraph(Object.values(data));
        expect(mapped.organizations).toHaveLength(1);
        expect(mapped.persons.map((person) => person.firstName).sort()).toEqual(["Carrot", "Not an organisation"]);
    });

    it("maps the new organisation, place, person and catalog item fields", () => {
        const data = graph();
        const [farmGate, online] = data.places;

        expect(data.organizations[0]).toMatchObject({
            categoryIds: ["https://data.test/organizationcategorys/2/"],
            certificationIds: [],
            distributionPoints: [[-2.3618954, 51.3759993]],
            totalDeliveryArea: [],
            photoIds: ["https://data.test/imageurls/1/"],
        });
        expect(data.photos).toEqual([{ $id: "https://data.test/imageurls/1/", url: "https://img.test/photo.png" }]);
        expect(farmGate).toMatchObject({ isVirtual: false, featureId: "https://data.test/geofeature/1" });
        expect(online).toMatchObject({ isVirtual: true, featureId: null });
        expect(data.persons[0]).toMatchObject({ logoUrl: "https://img.test/carrot.png", promoImage: null, organizationIds: [] });
        expect(data.catalogItems[0]).toMatchObject({ extraAvailabilityTime: null, extraDeliveryCondition: null });
    });

    it("maps organisation categories, certifications and vevents", () => {
        const data = graph();

        expect(data.organizationCategories.map((category) => [category.name, category.organizationIds.length])).toEqual([
            ["Grains & Cereals", 0],
            ["Fruits", 1],
            ["Eggs", 1],
        ]);
        expect(data.certifications[0]).toMatchObject({
            operatorId: "GB-ORG-05",
            certifierReference: "AB25822",
            score: "",
            organizationId: "https://data.test/organizations/6/",
        });
        expect(data.vevents[0]).toMatchObject({
            $id: "https://data.test/vevents/3",
            start: "2026-11-28T09:00:00Z",
            rrule: "FREQ=WEEKLY;BYDAY=SA",
            templateSaleSessionIds: ["https://data.test/templatesalesessions/1/"],
        });
        expect(data.templateSaleSessions[0].veventIds).toEqual(["https://data.test/vevents/3"]);
    });

    it("maps features and every geometry kind into one list", () => {
        const data = graph();

        expect(data.features[0].geometryId).toBe("https://data.test/points/1/");
        expect(data.geometries.map((geometry) => geometry.kind)).toEqual(["geojson:Point", "geojson:Polygon"]);
        // The full /points/ record wins over the feature's stub, which only adds `permissions`.
        expect(data.geometries[0].plainCoordinates).toEqual([-2.3618954, 51.3759993]);
        expect(data.geometries[1].coordinates).toHaveLength(1);
    });

    it("reads coordinates from arrays, JSON strings and \"lng, lat\" strings", () => {
        expect(coordinates("-2.36, 51.37")).toEqual([-2.36, 51.37]);
        expect(coordinates("-2.36 51.37")).toEqual([-2.36, 51.37]);
        expect(coordinates("[[-2.36, 51.37], [0, 1]]")).toEqual([
            [-2.36, 51.37],
            [0, 1],
        ]);
        expect(coordinates([["-2.36", "51.37"]])).toEqual([[-2.36, 51.37]]);
        expect(coordinates({ "@list": [1, 2] })).toEqual([1, 2]);
        expect(coordinates([])).toEqual([]);
        for (const bad of [null, "", "nope", "1", [[1, "x"]], "[oops", true]) expect(coordinates(bad)).toBeNull();
    });

    it("tolerates missing and malformed containers", () => {
        expect(mapGraph([null, undefined, {}, "nope"])).toEqual(emptyGraph());
    });
});
