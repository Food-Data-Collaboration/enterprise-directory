import type { Enterprise } from "#lib/models/enterprise.ts";

export type LngLat = { lng: number; lat: number };

/** South-west and north-east corners. */
export type Bounds = [sw: LngLat, ne: LngLat];

export interface MapConfig {
    style: string;
    centre: LngLat;
    zoom?: number;
    minZoom?: number;
    maxZoom?: number;
    bounds?: Bounds;
    clusterRadius: number;
    clusterMaxZoom: number;
}

/** OpenFreeMap "bright" vector style; see https://openfreemap.org */
export const MAP_STYLE_URL = "https://tiles.openfreemap.org/styles/bright";

const DEFAULT_CLUSTER_RADIUS = 60;
const DEFAULT_CLUSTER_MAX_ZOOM = 14;

type Env = Record<string, string | undefined>;

function toNumber(value: string | undefined): number | undefined {
    if (value === undefined || value.trim() === "") return undefined;
    const parsed = Number.parseFloat(value);
    return Number.isFinite(parsed) ? parsed : undefined;
}

function toLngLat(lng: string | undefined, lat: string | undefined): LngLat | undefined {
    const parsedLng = toNumber(lng);
    const parsedLat = toNumber(lat);
    if (parsedLng === undefined || parsedLat === undefined) return undefined;
    return { lng: parsedLng, lat: parsedLat };
}

export function parseMapConfig(env: Env): MapConfig {
    const centre = toLngLat(env.MAP_CENTRE_LNG, env.MAP_CENTRE_LAT);
    if (!centre) throw new Error("MAP_CENTRE_LNG and MAP_CENTRE_LAT must be numbers");

    const sw = toLngLat(env.MAP_BOUND_SW_LNG, env.MAP_BOUND_SW_LAT);
    const ne = toLngLat(env.MAP_BOUND_NE_LNG, env.MAP_BOUND_NE_LAT);

    return {
        style: MAP_STYLE_URL,
        centre,
        zoom: toNumber(env.MAP_ZOOM),
        minZoom: toNumber(env.MAP_ZOOM_MIN),
        maxZoom: toNumber(env.MAP_ZOOM_MAX),
        bounds: sw && ne ? [sw, ne] : undefined,
        clusterRadius: toNumber(env.MAP_CLUSTER_RADIUS) ?? DEFAULT_CLUSTER_RADIUS,
        clusterMaxZoom: toNumber(env.MAP_CLUSTER_MAX_ZOOM) ?? DEFAULT_CLUSTER_MAX_ZOOM,
    };
}

export function mappableEnterprises(
    enterprises: Enterprise[],
): { enterprise: Enterprise; lnglat: LngLat }[] {
    return enterprises.flatMap((enterprise) => {
        const lnglat = enterprise.addresses[0]?.lnglat;
        return lnglat ? [{ enterprise, lnglat }] : [];
    });
}

/**
 * The enterprises whose pin location is inside the bounds, edges included, in input order.
 * Enterprises without coordinates have no pin, so they're never inside. The map's maxBounds
 * keep it well away from the antimeridian, so bounds never wrap.
 */
export function enterprisesWithin(enterprises: Enterprise[], [sw, ne]: Bounds): Enterprise[] {
    return mappableEnterprises(enterprises)
        .filter(({ lnglat: { lng, lat } }) => lng >= sw.lng && lng <= ne.lng && lat >= sw.lat && lat <= ne.lat)
        .map(({ enterprise }) => enterprise);
}

const toMercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
const fromMercatorY = (y: number) => (Math.atan(Math.exp(y)) * 360) / Math.PI - 90;

/** The centre of the visible map: the Web Mercator midpoint, not the plain latitude average. */
export function boundsCentre([sw, ne]: Bounds): LngLat {
    return {
        lng: (sw.lng + ne.lng) / 2,
        lat: fromMercatorY((toMercatorY(sw.lat) + toMercatorY(ne.lat)) / 2),
    };
}

/**
 * Nearest to `centre` first; ties and enterprises without coordinates keep their input order,
 * the latter at the end. Equirectangular distance: exact enough to rank at directory scale.
 */
export function enterprisesByDistance(enterprises: Enterprise[], centre: LngLat): Enterprise[] {
    const cosLat = Math.cos((centre.lat * Math.PI) / 180);
    const distance = new Map(
        mappableEnterprises(enterprises).map(({ enterprise, lnglat }) => [
            enterprise,
            Math.hypot((lnglat.lng - centre.lng) * cosLat, lnglat.lat - centre.lat),
        ]),
    );
    return enterprises.toSorted(
        (a, b) => (distance.get(a) ?? Infinity) - (distance.get(b) ?? Infinity) || 0,
    );
}
