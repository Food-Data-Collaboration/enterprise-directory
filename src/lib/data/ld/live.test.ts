import { describe, expect, it } from "vitest";
import { Directory } from "$lib/models/directory";
import { fetchGraph } from "./fetch";

// Smoke test against the real endpoint. Run with: LIVE=1 bun run test live
const HOST = process.env.LIVE_DATA_HOST ?? "https://dev.data.sioldata.com";

describe.skipIf(!process.env.LIVE)(`live graph from ${HOST}`, () => {
    it("fetches, maps and joins every container", { timeout: 60_000 }, async () => {
        const graph = await fetchGraph(HOST);
        const directory = Directory.fromData(graph);
        const counts = Object.fromEntries(Object.entries(graph).map(([key, records]) => [key, records.length]));
        console.info(counts);

        for (const key of ["organizations", "addresses", "products", "catalogItems", "places", "saleSessions", "services"] as const)
            expect(graph[key].length, key).toBeGreaterThan(0);

        expect(directory.enterprises.length).toBe(graph.organizations.length);
        expect(directory.enterprises.every((enterprise) => enterprise.addresses.length > 0)).toBe(true);

        // Every link to a mapped container resolves.
        const linked = graph.organizations.flatMap((organization) => organization.productIds).length;
        expect(directory.products.length).toBe(linked);
        expect(graph.catalogItems.filter((item) => item.productId && !directory.product(item.productId))).toEqual([]);
        expect(graph.saleSessions.filter((session) => !directory.place(session.placeId))).toEqual([]);

        // Categories, certifications, vevents and features all resolve.
        const categoryIds = graph.organizations.flatMap((organization) => organization.categoryIds);
        expect(directory.enterprises.flatMap((enterprise) => enterprise.organizationCategories).length).toBeGreaterThanOrEqual(categoryIds.length);
        expect(graph.certifications.filter((certification) => !directory.enterprise(certification.organizationId))).toEqual([]);
        expect(directory.templateSaleSessions.filter((template) => !template.vevents.some((vevent) => vevent.recurrence))).toEqual([]);
        expect(graph.places.filter((place) => place.featureId && !directory.place(place.$id)?.geometry)).toEqual([]);
    });
});
