import { MAPPING, type GraphData } from "./ld/mapping";

const PREFIX = "enterprise-directory:graph:";
/** Prefixes from earlier cache layouts, swept on write. */
const LEGACY_PREFIXES = ["enterprise-directory:organizations:"];

function fnv1a(input: string): string {
    let hash = 0x811c9dc5;
    for (let i = 0; i < input.length; i++) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return (hash >>> 0).toString(36);
}

export function schemaVersion(schema: object): string {
    return fnv1a(JSON.stringify(schema));
}

const VERSION = schemaVersion(MAPPING);

interface CacheEntry {
    version: string;
    savedAt: number;
    graph: GraphData;
}

function storage(): Storage | null {
    try {
        return typeof localStorage === "undefined" ? null : localStorage;
    } catch {
        return null;
    }
}

function isStale(key: string): boolean {
    return (
        LEGACY_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
        (key.startsWith(PREFIX) && !key.startsWith(`${PREFIX}${VERSION}:`))
    );
}

function removeStaleVersions(store: Storage): void {
    const stale: string[] = [];

    for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (key && isStale(key)) stale.push(key);
    }

    stale.forEach((key) => store.removeItem(key));
}

export function createGraphCache(key: string) {
    const storageKey = `${PREFIX}${VERSION}:${key}`;

    return {
        read(): GraphData | null {
            try {
                const raw = storage()?.getItem(storageKey);
                if (!raw) return null;

                const entry: CacheEntry = JSON.parse(raw);
                const canRead = entry.version === VERSION &&
                    typeof entry.graph === "object" &&
                    entry.graph !== null &&
                    Array.isArray(entry.graph.organizations);

                return canRead ? entry.graph : null;
            } catch {
                return null;
            }
        },

        write(graph: GraphData): void {
            try {
                const store = storage();
                if (!store) return;

                removeStaleVersions(store);

                const entry: CacheEntry = { version: VERSION, savedAt: Date.now(), graph };
                store.setItem(storageKey, JSON.stringify(entry));
            } catch {
                console.error("Directory not stored locally: localStorage is unavailable");
            }
        },
    };
}
