import { describe, expect, it } from "vitest";
import { emptyGraph, mapGraph } from "#lib/data/ld/mapping.ts";
import { sioldata } from "#lib/data/ld/__fixtures__/sioldata.ts";
import { ukEnterpriseGraph } from "#lib/data/uk_enterprises.ts";
import { Directory } from "./directory";
import { Geometry } from "./geometry";
import { openDays, recurrenceHours, weekHours } from "./opening_hours";
import { Vevent } from "./vevent";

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

    it("fills images from the enterprise's photos", () => {
        const [enterprise] = directory().enterprises;

        expect(enterprise.photos.map((photo) => photo.id)).toEqual(["https://data.test/imageurls/1/"]);
        expect(enterprise.images).toEqual(["https://img.test/photo.png"]);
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

    it("joins categories and certifications from either end", () => {
        const all = directory();
        const [enterprise] = all.enterprises;

        expect(enterprise.categories).toEqual(["Fruits", "Eggs"]);
        expect(enterprise.organizationCategories.map((category) => category.id)).toEqual([
            "https://data.test/organizationcategorys/2/",
            "https://data.test/organizationcategorys/3/",
        ]);
        expect(enterprise.certifications.map((certification) => certification.operatorId)).toEqual(["GB-ORG-05"]);
        expect(all.organizationCategories).toHaveLength(3);
    });

    it("gives template sale sessions their place and vevent schedules", () => {
        const [enterprise] = directory().enterprises;
        const [template] = enterprise.templateSaleSessions;

        expect(template.place).toBe(enterprise.places[0]);
        expect(template.place?.geometry?.lnglat).toEqual({ lng: -2.3618954, lat: 51.3759993 });
        expect(template.vevents).toHaveLength(1);
        expect(template.vevents[0].start).toEqual(new Date("2026-11-28T09:00:00Z"));
        expect(template.vevents[0].recurrence).toMatchObject({ frequency: "WEEKLY", interval: 1, byDay: ["SA"] });
    });

    it("gives an enterprise one schedule per place, in its time zone", () => {
        const [enterprise] = directory().enterprises;
        const [schedule] = enterprise.schedules;

        expect(enterprise.schedules).toHaveLength(1);
        expect(schedule.place.name).toBe("Farm Gate Shop");
        expect(schedule.timeZone).toBe("Europe/London");
        expect(weekHours(schedule)).toEqual([
            ["Monday", "Closed"],
            ["Tuesday", "Closed"],
            ["Wednesday", "Closed"],
            ["Thursday", "Closed"],
            ["Friday", "Closed"],
            ["Saturday", "9:00AM-3:00PM"],
            ["Sunday", "Closed"],
        ]);
        expect(openDays(schedule)).toEqual([["Saturday", "9:00AM-3:00PM"]]);
        expect(recurrenceHours(schedule)).toEqual([["Every Saturday", "9:00AM-3:00PM"]]);

        const newYork = enterprise.templateSaleSessions[0].schedule("America/New_York");
        expect(newYork && openDays(newYork)).toEqual([["Saturday", "4:00AM-10:00AM"]]);
    });

    it("finds a template's vevent from the vevent's end when the template doesn't link it", () => {
        const data = sioldata();
        data.templateSaleSessions["ldp:contains"][0]["dfc-b:occursAt"] = null;

        const [enterprise] = Directory.fromData(mapGraph(Object.values(data))).enterprises;
        expect(enterprise.templateSaleSessions[0].vevents.map((vevent) => vevent.rrule)).toEqual(["FREQ=WEEKLY;BYDAY=SA"]);
    });

    it("finds a template's place from the place's end when the template doesn't link it", () => {
        const data = sioldata();
        data.templateSaleSessions["ldp:contains"][0]["dfc-b:hostedAt"] = null;

        const [enterprise] = Directory.fromData(mapGraph(Object.values(data))).enterprises;
        expect(enterprise.templateSaleSessions[0].place?.name).toBe("Farm Gate Shop");
        expect(enterprise.places.map((place) => place.name)).toEqual(["Farm Gate Shop"]);
    });

    it("locates places by address or GeoJSON feature, and reads distribution points", () => {
        const all = directory();
        const [enterprise] = all.enterprises;
        const [farmGate] = enterprise.places;

        expect(farmGate.isVirtual).toBe(false);
        expect(farmGate.geometry?.lnglat).toEqual({ lng: -2.3618954, lat: 51.3759993 });
        expect(farmGate.lnglat).toEqual({ lng: -2.3, lat: 51.4 }); // address first
        expect(all.place("https://data.test/physicalplaces/9/")).toMatchObject({ isVirtual: true, geometry: null });
        expect(enterprise.distributionPoints).toEqual([{ lnglat: { lng: -2.3618954, lat: 51.3759993 }, place: farmGate }]);
        expect(enterprise.deliveryArea).toBeNull();
        expect(all.features[0].geometry?.kind).toBe("Point");
    });

    it("leaves a distribution point without a place when none is there", () => {
        const data = sioldata();
        data.organizations["ldp:contains"][0].distribution_points = [[0, 50]];

        const [enterprise] = Directory.fromData(mapGraph(Object.values(data))).enterprises;
        expect(enterprise.distributionPoints).toEqual([{ lnglat: { lng: 0, lat: 50 }, place: null }]);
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
        expect(dummy.enterprises[0].categories).toEqual(["Bakery", "Pastries", "Bread"]);
        expect(dummy.enterprises.every((enterprise) => enterprise.images.length === 3)).toBe(true);
    });
});

describe("Vevent.parseRrule", () => {
    it("reads frequency, interval, weekdays, count and until", () => {
        expect(Vevent.parseRrule("FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR")).toEqual({
            frequency: "WEEKLY",
            interval: 1,
            byDay: ["MO", "TU", "WE", "TH", "FR"],
            positions: ["MO", "TU", "WE", "TH", "FR"].map((day) => ({ day, ordinal: null })),
            bySetPos: [],
            byMonthDay: [],
            count: null,
            until: null,
        });
        expect(Vevent.parseRrule("RRULE:FREQ=MONTHLY;INTERVAL=2;BYDAY=1SA;COUNT=6;UNTIL=20271231T120000Z")).toEqual({
            frequency: "MONTHLY",
            interval: 2,
            byDay: ["SA"],
            positions: [{ day: "SA", ordinal: 1 }],
            bySetPos: [],
            byMonthDay: [],
            count: 6,
            until: new Date("2027-12-31T12:00:00Z"),
        });
    });

    it("reads ordinals, set positions and days of the month", () => {
        expect(Vevent.parseRrule("FREQ=MONTHLY;BYDAY=-1FR,+2SA,SU")).toMatchObject({
            byDay: ["FR", "SA", "SU"],
            positions: [
                { day: "FR", ordinal: -1 },
                { day: "SA", ordinal: 2 },
                { day: "SU", ordinal: null },
            ],
        });
        expect(Vevent.parseRrule("FREQ=MONTHLY;BYDAY=SA;BYSETPOS=2,-1;BYMONTHDAY=1,-1,0,x")).toMatchObject({
            bySetPos: [2, -1],
            byMonthDay: [1, -1],
        });
    });

    it("is null without a frequency", () => {
        expect(Vevent.parseRrule("")).toBeNull();
        expect(Vevent.parseRrule(null)).toBeNull();
        expect(Vevent.parseRrule("BYDAY=MO")).toBeNull();
    });
});

describe("Geometry.area", () => {
    const ring = [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
    ];

    it("tells polygons from multipolygons by depth", () => {
        expect(Geometry.area([ring])?.kind).toBe("Polygon");
        expect(Geometry.area([[ring]])?.kind).toBe("MultiPolygon");
        expect(Geometry.area(ring)).toBeNull();
        expect(Geometry.area([])).toBeNull();
        expect(Geometry.area(null)).toBeNull();
    });
});
