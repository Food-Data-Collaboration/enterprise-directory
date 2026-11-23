// Small, hand-written readers for the compact JSON-LD the sioldata LDP server returns.

export const CONTAINS = "ldp:contains";

export type Node = Record<string, unknown> & { "@id": string };

export function isNode(value: unknown): value is Node {
    return typeof value === "object" && value !== null && typeof (value as Node)["@id"] === "string";
}

/** A JSON-LD value as a string: plain literals, `{@value}`, `{@id}`, or the first of an array. */
export function literal(value: unknown): string | null {
    if (value === null || value === undefined) return null;
    if (Array.isArray(value)) return literal(value[0]);
    if (typeof value === "object") {
        const object = value as Record<string, unknown>;
        return literal(object["@value"] ?? object["@id"]);
    }
    return String(value);
}

/** Numbers arrive both as JSON numbers (`64.0`) and as strings (`"51.46762"`). */
export function number(value: unknown): number | null {
    const text = literal(value);
    if (text === null || text.trim() === "") return null;
    const parsed = Number(text);
    return Number.isFinite(parsed) ? parsed : null;
}

export function boolean(value: unknown): boolean | null {
    const text = literal(value);
    return text === "true" ? true : text === "false" ? false : null;
}

export function hasType(node: Node, type: string): boolean {
    const types = node["@type"];
    return Array.isArray(types) ? types.includes(type) : types === type;
}

/**
 * The nodes behind a link. Links arrive in four shapes: a nested LDP container
 * (`{@type: "ldp:Container", "ldp:contains": [...]}`), a single `{@id}` stub, a
 * plain array of stubs, or null.
 */
export function linked(value: unknown): Node[] {
    if (Array.isArray(value)) return value.flatMap(linked);
    if (!isNode(value)) return [];
    if (CONTAINS in value || hasType(value, "ldp:Container")) return linked(value[CONTAINS]);
    return [value];
}

export function refs(value: unknown): string[] {
    return linked(value).map((node) => node["@id"]);
}

export function ref(value: unknown): string | null {
    return refs(value)[0] ?? null;
}

/** Number of data properties, i.e. how much more than a bare `{@id, @type}` stub a node is. */
export function fieldCount(node: Node): number {
    return Object.keys(node).filter((key) => !key.startsWith("@")).length;
}
