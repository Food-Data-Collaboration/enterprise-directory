import { describe, expect, it } from "vitest";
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

    it("tolerates missing and malformed containers", () => {
        expect(mapGraph([null, undefined, {}, "nope"])).toEqual(emptyGraph());
    });
});
