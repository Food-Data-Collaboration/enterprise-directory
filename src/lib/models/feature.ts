import type { FeatureCollectionData, FeatureData } from "#lib/data/ld/mapping.ts";
import type { Geometry } from "./geometry";

/** A GeoJSON feature, e.g. the location of a place. */
export class Feature {
    id: string = "";
    geometry: Geometry | null = null;

    static fromData(data: FeatureData, geometry: Geometry | null = null): Feature {
        const feature = new Feature();
        feature.id = data.$id;
        feature.geometry = geometry;
        return feature;
    }
}

export class FeatureCollection {
    id: string = "";
    features: Feature[] = [];

    static fromData(data: FeatureCollectionData, features: Feature[] = []): FeatureCollection {
        const collection = new FeatureCollection();
        collection.id = data.$id;
        collection.features = features;
        return collection;
    }
}
