import type { LngLat, MapConfig } from "./config";

export interface GeoSearchResult {
    label: string;
    centre: LngLat;
    bounds: [LngLat, LngLat] | null;
}

type Provider = { search(options: { query: string; signal?: AbortSignal }): Promise<RawResult[]> };
type RawResult = {
    x: number;
    y: number;
    label: string;
    bounds: [[number, number], [number, number]] | null;
};

const RESULT_LIMIT = 6;
let provider: Promise<Provider> | null = null;

function getProvider(config: Pick<MapConfig, "bounds">): Promise<Provider> {
    return (provider ??= import("leaflet-geosearch/providers").then(({ PhotonProvider }) => {
        const params: Record<string, string | number> = { limit: RESULT_LIMIT * 2 };
        if (config.bounds) {
            const [sw, ne] = config.bounds;
            params.bbox = `${sw.lng},${sw.lat},${ne.lng},${ne.lat}`;
        }
        return new PhotonProvider({ params });
    }));
}

export async function searchLocations(
    query: string,
    config: Pick<MapConfig, "bounds">,
    signal?: AbortSignal,
): Promise<GeoSearchResult[]> {
    const results = await (await getProvider(config)).search({ query, signal });
    const seen = new Set<string>();
    const unique = results.filter(({ label }) => !seen.has(label) && seen.add(label));
    return unique.slice(0, RESULT_LIMIT).map(({ x, y, label, bounds }) => ({
        label,
        centre: { lng: x, lat: y },
        bounds: bounds
            ? [
                { lat: bounds[0][0], lng: bounds[0][1] },
                { lat: bounds[1][0], lng: bounds[1][1] },
            ]
            : null,
    }));
}
