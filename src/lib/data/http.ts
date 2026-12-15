import { DATA_HOST, ENABLE_PRODUCTS } from "$app/env/public";
import { Directory } from "#lib/models/directory.ts";
import type { Enterprise } from "#lib/models/enterprise.ts";
import { fetchGraph } from "./ld/fetch";
import { createGraphCache } from "./cache";
import type { EnterpriseSource, Fetch } from ".";

const PRODUCTS_ENABLED = ENABLE_PRODUCTS === "true";

export class LdpEnterpriseSource implements EnterpriseSource {
    // Keyed by the products flag too, so toggling it never serves a graph fetched the other way.
    private cache = createGraphCache(`${DATA_HOST}:products=${PRODUCTS_ENABLED}`);

    cachedDirectory(): Directory | null {
        const graph = this.cache.read();
        return graph ? Directory.fromData(graph) : null;
    }

    cached(): Enterprise[] | null {
        return this.cachedDirectory()?.enterprises ?? null;
    }

    async fetchDirectory(fetcher: Fetch = globalThis.fetch): Promise<Directory> {
        const graph = await fetchGraph(DATA_HOST, fetcher, { products: PRODUCTS_ENABLED });
        this.cache.write(graph);
        return Directory.fromData(graph);
    }

    async fetchEnterprises(fetcher: Fetch = globalThis.fetch): Promise<Enterprise[]> {
        return (await this.fetchDirectory(fetcher)).enterprises;
    }
}
