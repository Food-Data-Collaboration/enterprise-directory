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

/** Whether the node has the type, or any of the types. */
export function hasType(node: Node, type: string | readonly string[]): boolean {
    const wanted = typeof type === "string" ? [type] : type;
    const types = node["@type"];
    return (Array.isArray(types) ? types : [types]).some((each) => wanted.includes(each));
}

/** GeoJSON coordinates: a position (`[lng, lat]`) or nested arrays of positions. */
export type Coordinates = number[] | Coordinates[];

/**
 * GeoJSON coordinates, served as nested arrays (`[[-2.36, 51.37]]`), JSON strings or plain
 * `"lng, lat"` strings (/points/). Null when missing or not numeric all the way down.
 */
export function coordinates(value: unknown): Coordinates | null {
    if (value === null || value === undefined) return null;
    if (typeof value === "object" && !Array.isArray(value)) {
        const object = value as Record<string, unknown>;
        return coordinates(object["@list"] ?? object["@value"]);
    }
    if (typeof value === "string") {
        const text = value.trim();
        if (text.startsWith("[")) {
            try {
                return coordinates(JSON.parse(text));
            } catch {
                return null;
            }
        }
        const position = text.split(/\s*,\s*|\s+/).map(Number);
        return position.length >= 2 && position.every(Number.isFinite) ? position : null;
    }
    if (!Array.isArray(value)) return null;
    if (value.length > 0 && value.every((item) => !Array.isArray(item))) {
        const position = value.map(number);
        return position.every((item) => item !== null) ? (position as number[]) : null;
    }
    const nested = value.map(coordinates);
    return nested.every((item) => item !== null) ? (nested as Coordinates[]) : null;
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

/** Access metadata the server adds to some stubs; not data. */
const METADATA = new Set(["permissions"]);

/** Number of data properties, i.e. how much more than a bare `{@id, @type}` stub a node is. */
export function fieldCount(node: Node): number {
    return Object.keys(node).filter((key) => !key.startsWith("@") && !METADATA.has(key)).length;
}
