import type { Feature, FeatureCollection, Geometry as GeoJSONGeometry } from "geojson";
import type { Enterprise } from "#lib/models/enterprise.ts";
import { Geometry } from "#lib/models/geometry.ts";
import type { Coordinates } from "#lib/data/ld/mapping.ts";
import type { Bounds, LngLat } from "./config";

export interface MapOverlay {
    areas: Geometry[];
    points: OverlayPoint[];
    /** Included when fitting the view, but not drawn (e.g. the enterprise's own pin). */
    anchor?: LngLat;
}

export interface OverlayPoint {
    lnglat: LngLat;
    title: string;
}

export const EMPTY_FEATURES: FeatureCollection = { type: "FeatureCollection", features: [] };

export function overlayForEnterprise(enterprise: Enterprise): MapOverlay {
    return {
        areas: enterprise.deliveryArea ? [enterprise.deliveryArea] : [],
        points: enterprise.distributionPoints.map(({ lnglat, place }) => ({
            lnglat,
            title: place?.name || "Distribution point",
        })),
        anchor: enterprise.addresses[0]?.lnglat ?? undefined,
    };
}

/** The overlay's areas, for a GeoJSON source; its points are drawn as markers instead. */
export function overlayFeatures(overlay: MapOverlay): FeatureCollection {
    const features = overlay.areas.map(
        (area): Feature => ({
            type: "Feature",
            properties: {},
            geometry: { type: area.kind, coordinates: area.coordinates } as GeoJSONGeometry,
        }),
    );
    return { type: "FeatureCollection", features };
}

/** Every ring of every area as a LineString, so each can be traced along its length. */
export function overlayOutlines(overlay: MapOverlay): FeatureCollection {
    const features = overlay.areas.flatMap((area) => {
        const polygons = (area.kind === "MultiPolygon" ? area.coordinates : [area.coordinates]) as Coordinates[];
        return polygons.flatMap((rings) =>
            (rings as Coordinates[]).map(
                (ring): Feature => ({
                    type: "Feature",
                    properties: {},
                    geometry: { type: "LineString", coordinates: ring as number[][] },
                }),
            ),
        );
    });
    return { type: "FeatureCollection", features };
}

function positions(coordinates: Coordinates): LngLat[] {
    const position = Geometry.toLngLat(coordinates);
    if (position) return [position];
    return (coordinates as unknown[]).flatMap((child) => (Array.isArray(child) ? positions(child as Coordinates) : []));
}

export function overlayBounds(overlay: MapOverlay): Bounds | null {
    const all = [
        ...overlay.areas.flatMap((area) => positions(area.coordinates)),
        ...overlay.points.map(({ lnglat }) => lnglat),
    ];
    if (all.length === 0) return null;
    if (overlay.anchor) all.push(overlay.anchor);

    const lngs = all.map(({ lng }) => lng);
    const lats = all.map(({ lat }) => lat);
    return [
        { lng: Math.min(...lngs), lat: Math.min(...lats) },
        { lng: Math.max(...lngs), lat: Math.max(...lats) },
    ];
}
