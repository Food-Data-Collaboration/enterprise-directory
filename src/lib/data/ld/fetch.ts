import { mapGraph, type GraphData } from "./mapping";

type Fetch = typeof globalThis.fetch;

/** Containers on the data host with records we map. Only organisations are required. */
export const CONTAINERS = [
    "organizations",
    "organization_addresses",
    "supplied_products",
    "catalog_items",
    "offers",
    "services",
    "organization_services",
    "social_medias",
    "physicalplaces",
    "physicalplaceaddresss",
    "salesessions",
    "templatesalesessions",
    "shippingoptions",
    "coordinations",
    "persons",
    "organizationcategorys",
    "certifications",
    "vevents",
    "geofeaturecollections",
    "geofeatures",
    "points",
    "multipoints",
    "linestrings",
    "multilinestrings",
    "polygons",
    "multipolygons",
] as const;

const REQUIRED: readonly string[] = ["organizations"];

async function fetchContainer(fetcher: Fetch, url: string): Promise<unknown> {
    const response = await fetcher(url, { headers: { Accept: "application/ld+json" } });
    if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status}`);
    return response.json();
}

/**
 * Fetch every container in parallel and map them into one graph. A failing optional
 * container is logged and treated as empty, so it can't take the directory down.
 */
export async function fetchGraph(dataHost: string, fetcher: Fetch = globalThis.fetch): Promise<GraphData> {
    const containers = await Promise.all(
        CONTAINERS.map((path) =>
            fetchContainer(fetcher, `${dataHost}/${path}/`).catch((error: unknown) => {
                if (REQUIRED.includes(path)) throw error;
                console.warn(`Skipping /${path}/:`, error);
                return null;
            }),
        ),
    );

    return mapGraph(containers);
}
