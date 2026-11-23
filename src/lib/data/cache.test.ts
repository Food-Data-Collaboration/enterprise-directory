import { afterEach, describe, expect, it, vi } from "vitest";
import { createGraphCache, schemaVersion } from "./cache";
import { mapGraph, MAPPING } from "./ld/mapping";
import { sioldata } from "./ld/__fixtures__/sioldata";

const PREFIX = "enterprise-directory:graph:";
const LEGACY_PREFIX = "enterprise-directory:organizations:";
const CURRENT = schemaVersion(MAPPING);

const graph = mapGraph(Object.values(sioldata()));

function memoryStorage(): Storage {
    const items = new Map<string, string>();
    return {
        get length() { return items.size; },
        clear: () => items.clear(),
        getItem: (key) => items.get(key) ?? null,
        key: (index) => [...items.keys()][index] ?? null,
        removeItem: (key) => void items.delete(key),
        setItem: (key, value) => void items.set(key, value),
    };
}

describe("schemaVersion", () => {
    it("is stable for the same mapping", () => {
        expect(schemaVersion(MAPPING)).toBe(schemaVersion(structuredClone(MAPPING)));
    });

    it("changes when a field is added", () => {
        const changed = structuredClone(MAPPING) as { records: { offers: { text?: Record<string, string> } } };
        changed.records.offers.text = { sku: "dfc-b:sku" };
        expect(schemaVersion(changed)).not.toBe(CURRENT);
    });

    it("changes when a nested term changes", () => {
        const changed = structuredClone(MAPPING) as { records: { addresses: { text: Record<string, string> } } };
        changed.records.addresses.text.city = "dfc-b:hasCity";
        expect(schemaVersion(changed)).not.toBe(CURRENT);
    });
});

describe("createGraphCache", () => {
    afterEach(() => vi.unstubAllGlobals());

    it("returns null when localStorage is unavailable (SSR)", () => {
        expect(createGraphCache("host").read()).toBeNull();
    });

    it("round-trips the graph per key", () => {
        vi.stubGlobal("localStorage", memoryStorage());
        createGraphCache("a").write(graph);

        expect(createGraphCache("a").read()).toEqual(graph);
        expect(createGraphCache("b").read()).toBeNull();
    });

    it("ignores entries with a mismatched version or corrupt JSON", () => {
        const storage = memoryStorage();
        vi.stubGlobal("localStorage", storage);
        const key = `${PREFIX}${CURRENT}:a`;

        storage.setItem(key, JSON.stringify({ version: "old", graph }));
        expect(createGraphCache("a").read()).toBeNull();

        storage.setItem(key, "{not json");
        expect(createGraphCache("a").read()).toBeNull();
    });

    it("removes entries from other schema versions and old layouts on write, keeping other hosts", () => {
        const storage = memoryStorage();
        vi.stubGlobal("localStorage", storage);
        storage.setItem(`${PREFIX}oldversion:a`, "stale");
        storage.setItem(`${PREFIX}oldversion:https://other.host`, "stale");
        storage.setItem(`${LEGACY_PREFIX}oldversion:a`, "legacy layout");
        storage.setItem("unrelated", "keep");
        createGraphCache("https://other.host").write(graph);

        createGraphCache("a").write(graph);

        expect([...Array(storage.length).keys()].map((i) => storage.key(i)).sort()).toEqual([
            `${PREFIX}${CURRENT}:a`,
            `${PREFIX}${CURRENT}:https://other.host`,
            "unrelated",
        ]);
    });

    it("treats a throwing storage as a cache miss", () => {
        const storage = memoryStorage();
        storage.setItem = () => { throw new DOMException("quota", "QuotaExceededError"); };
        storage.getItem = () => { throw new DOMException("denied", "SecurityError"); };
        vi.stubGlobal("localStorage", storage);

        const cache = createGraphCache("a");
        expect(() => cache.write(graph)).not.toThrow();
        expect(cache.read()).toBeNull();
    });
});
