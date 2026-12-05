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

/** Containers only fetched when products are enabled (ENABLE_PRODUCTS). */
export const PRODUCT_CONTAINERS: readonly string[] = ["salesessions", "catalog_items", "supplied_products", "offers"];

export interface FetchGraphOptions {
    /** Fetch the product containers too. Defaults to true. */
    products?: boolean;
}

async function fetchContainer(fetcher: Fetch, url: string): Promise<unknown> {
    const response = await fetcher(url, { headers: { Accept: "application/ld+json" } });
    if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status}`);
    return response.json();
}

/**
 * Fetch every container in parallel and map them into one graph. A failing optional
 * container is logged and treated as empty, so it can't take the directory down.
 * With `products: false` the product containers are skipped entirely.
 */
export async function fetchGraph(
    dataHost: string,
    fetcher: Fetch = globalThis.fetch,
    { products = true }: FetchGraphOptions = {},
): Promise<GraphData> {
    const paths = products ? CONTAINERS : CONTAINERS.filter((path) => !PRODUCT_CONTAINERS.includes(path));
    const containers = await Promise.all(
        paths.map((path) =>
            fetchContainer(fetcher, `${dataHost}/${path}/`).catch((error: unknown) => {
                if (REQUIRED.includes(path)) throw error;
                console.warn(`Skipping /${path}/:`, error);
                return null;
            }),
        ),
    );

    return mapGraph(containers);
}
