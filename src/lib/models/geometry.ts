import type { Coordinates, GeometryData } from "$lib/data/ld/mapping";

export type GeometryKind = "Point" | "MultiPoint" | "LineString" | "MultiLineString" | "Polygon" | "MultiPolygon";

const KINDS = new Set<string>(["Point", "MultiPoint", "LineString", "MultiLineString", "Polygon", "MultiPolygon"]);

export type LngLat = { lng: number; lat: number };

/** A GeoJSON geometry: a point, a delivery area polygon, a route… */
export class Geometry {
    id: string = "";
    kind: GeometryKind = "Point";
    /** As GeoJSON: `[lng, lat]` for a point, rings of positions for a polygon, and so on. */
    coordinates: Coordinates = [];

    /** Null when the kind is unknown or the coordinates are missing. */
    static fromData(data: GeometryData): Geometry | null {
        const kind = (data.kind ?? "").split(":").pop() ?? "";
        if (!KINDS.has(kind) || !data.coordinates) return null;
        return Geometry.of(kind as GeometryKind, data.coordinates, data.$id);
    }

    static of(kind: GeometryKind, coordinates: Coordinates, id: string = ""): Geometry {
        const geometry = new Geometry();
        geometry.id = id;
        geometry.kind = kind;
        geometry.coordinates = coordinates;
        return geometry;
    }

    /**
     * An area from bare coordinates: a Polygon (rings of positions) or MultiPolygon (polygons),
     * told apart by nesting depth. Null when empty or any other shape.
     */
    static area(coordinates: Coordinates | null): Geometry | null {
        if (!coordinates || coordinates.length === 0) return null;
        const depth = Geometry.depth(coordinates);
        return depth === 3 ? Geometry.of("Polygon", coordinates) : depth === 4 ? Geometry.of("MultiPolygon", coordinates) : null;
    }

    /** 1 for a position, 2 for a list of positions, and so on. */
    static depth(coordinates: Coordinates): number {
        let depth = 1;
        let current: unknown = coordinates;
        while (Array.isArray(current) && Array.isArray(current[0])) {
            current = current[0];
            depth++;
        }
        return depth;
    }

    static toLngLat(position: unknown): LngLat | null {
        if (!Array.isArray(position) || position.length < 2) return null;
        const [lng, lat] = position;
        return typeof lng === "number" && typeof lat === "number" ? { lng, lat } : null;
    }

    /** A point's position. */
    get lnglat(): LngLat | null {
        return this.kind === "Point" ? Geometry.toLngLat(this.coordinates) : null;
    }
}
