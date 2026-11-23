import { DATA_HOST } from "$app/env/public";
import { Directory } from "$lib/models/directory";
import type { Enterprise } from "$lib/models/enterprise";
import { fetchGraph } from "./ld/fetch";
import { createGraphCache } from "./cache";
import type { EnterpriseSource, Fetch } from ".";

export class LdpEnterpriseSource implements EnterpriseSource {
    private cache = createGraphCache(DATA_HOST);

    cachedDirectory(): Directory | null {
        const graph = this.cache.read();
        return graph ? Directory.fromData(graph) : null;
    }

    cached(): Enterprise[] | null {
        return this.cachedDirectory()?.enterprises ?? null;
    }

    async fetchDirectory(fetcher: Fetch = globalThis.fetch): Promise<Directory> {
        const graph = await fetchGraph(DATA_HOST, fetcher);
        this.cache.write(graph);
        return Directory.fromData(graph);
    }

    async fetchEnterprises(fetcher: Fetch = globalThis.fetch): Promise<Enterprise[]> {
        return (await this.fetchDirectory(fetcher)).enterprises;
    }
}
