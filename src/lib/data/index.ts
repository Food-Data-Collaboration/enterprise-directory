import { USE_DUMMY_DATA } from "$app/env/public";
import type { Enterprise } from "#lib/models/enterprise.ts";
import type { Directory } from "#lib/models/directory.ts";
import { LdpEnterpriseSource } from "./http";
import { DummyEnterpriseSource } from "./dummy";

export type Fetch = typeof globalThis.fetch;

export interface EnterpriseSource {
    /** The whole graph: enterprises, products, places, sale sessions, services… */
    fetchDirectory(fetcher?: Fetch): Promise<Directory>;
    cachedDirectory?(): Directory | null;
    /** Shorthand for `(await fetchDirectory()).enterprises`. */
    fetchEnterprises(fetcher?: Fetch): Promise<Enterprise[]>;
    cached?(): Enterprise[] | null;
}

export const enterpriseSource: EnterpriseSource =
    USE_DUMMY_DATA === "true" ? new DummyEnterpriseSource() : new LdpEnterpriseSource();
