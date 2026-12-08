import {
    GeolocateControl,
    Map as MapLibreMap,
    Marker,
    NavigationControl,
    setWorkerUrl,
    type GeoJSONSource,
    type LngLatBoundsLike,
} from "maplibre-gl";
// MapLibre finds its worker next to its own module by default, which bundling breaks.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
// Loads with this module. The web component aliases it to an empty module and puts
// MapLibre's CSS in its shadow root instead (styles.web-component.ts).
import "maplibre-gl/dist/maplibre-gl.css";
import type { Enterprise } from "$lib/models/enterprise";
import type { Bounds, LngLat, MapConfig } from "./config";
import { EnterpriseClusters, type MapItem } from "./clusters";
import { EMPTY_FEATURES, overlayBounds, overlayFeatures, overlayOutlines, type MapOverlay } from "./overlay";

setWorkerUrl(workerUrl);

export interface RenderedElement {
    element: HTMLElement;
    destroy(): void;
}

export interface MarkerRenderer {
    marker(enterprise: Enterprise): RenderedElement;
    cluster(count: number): RenderedElement;
    /** An overlay point, e.g. a distribution point; anchored at its bottom edge. */
    point(delayMs: number): RenderedElement;
}

export interface MapView {
    center: LngLat;
    zoom: number;
}

export interface EnterpriseMapOptions {
    onIdle?: () => void;
    initialView?: MapView;
    onViewChange?: (view: MapView) => void;
    /** The visible area: on load, after each move or zoom ends, and on resize. */
    onBoundsChange?: (bounds: Bounds) => void;
    /** A single enterprise's marker was clicked (not a cluster). */
    onEnterpriseClick?: (enterprise: Enterprise) => void;
    /** The map itself was clicked, not a marker. */
    onBackgroundClick?: () => void;
}

interface PlacedMarker {
    marker: Marker;
    cleanup: () => void;
}

const FOCUS_ZOOM = 12;
const IDLE_FALLBACK_MS = 5000;
const FIT_PADDING = 48;

const OVERLAY_SOURCE = "enterprise-overlay";
const OUTLINE_SOURCE = "enterprise-overlay-outline";
const FILL_LAYER = `${OVERLAY_SOURCE}-fill`;
const OUTLINE_LAYER = `${OVERLAY_SOURCE}-outline`;
/** Matches $secondary in _colours.scss; MapLibre paint can't read SCSS. */
const OVERLAY_COLOUR = "#007AFF";
const TRANSPARENT = "rgba(0, 0, 0, 0)";
const FILL_OPACITY = 0.15;

// Overlay animation: the outline traces, then the fill fades up as it closes.
const TRACE_MS = 700;
const FILL_START_MS = 500;
const FILL_END_MS = 1000;
const POINT_STAGGER_MS = 60;

const easeOut = (t: number) => 1 - (1 - t) ** 3;
const progress = (elapsed: number, start: number, end: number) =>
    easeOut(Math.min(Math.max((elapsed - start) / (end - start), 0), 1));
/** Coloured along the first `t` (0–1) of each line, transparent after; fully coloured at 1. */
const traced = (t: number): ["step", ["line-progress"], string, number, string] => [
    "step",
    ["line-progress"],
    OVERLAY_COLOUR,
    t >= 1 ? 2 : t,
    TRANSPARENT,
];
const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

const toBounds = ([sw, ne]: Bounds): LngLatBoundsLike => [
    [sw.lng, sw.lat],
    [ne.lng, ne.lat],
];

export class EnterpriseMap {
    readonly #map: MapLibreMap;
    readonly #config: MapConfig;
    readonly #renderer: MarkerRenderer;
    readonly #clusters: EnterpriseClusters;
    readonly #markers = new Map<string, PlacedMarker>();
    readonly #onEnterpriseClick: ((enterprise: Enterprise) => void) | undefined;
    #zoomLevel = Number.NaN;
    #idleTimer: ReturnType<typeof setTimeout> | undefined;
    readonly #resizeObserver = new ResizeObserver(() => this.#map.resize());
    #overlayReady = false;
    #overlay: MapOverlay | null = null;
    #overlayMarkers: PlacedMarker[] = [];
    /** Bumped by every setOverlay, so a pending or running animation knows it's stale. */
    #overlayGeneration = 0;
    #overlayFrame = 0;

    constructor(
        container: HTMLElement,
        config: MapConfig,
        renderer: MarkerRenderer,
        options: EnterpriseMapOptions = {},
    ) {
        this.#config = config;
        this.#renderer = renderer;
        this.#onEnterpriseClick = options.onEnterpriseClick;
        this.#clusters = new EnterpriseClusters({
            radius: config.clusterRadius,
            maxZoom: config.clusterMaxZoom,
        });

        const bounds = config.bounds ? toBounds(config.bounds) : undefined;
        this.#map = new MapLibreMap({
            container,
            style: config.style,
            minZoom: config.minZoom,
            maxZoom: config.maxZoom,
            ...(bounds
                ? { bounds, maxBounds: bounds }
                : { center: config.centre, zoom: config.zoom ?? 5 }),
            attributionControl: { compact: true },
            // MapView only keeps centre and zoom, so the map stays north-up and flat.
            dragRotate: false,
            pitchWithRotate: false,
            touchPitch: false,
        });
        this.#map.touchZoomRotate.disableRotation();
        if (!bounds) this.#map.setMaxBounds(this.#map.getBounds());

        this.#map.addControl(
            new GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
            "bottom-right",
        );
        this.#map.addControl(new NavigationControl({ showCompass: false }), "bottom-right");

        if (options.onIdle) {
            const onIdle = options.onIdle;
            let called = false;
            const reveal = () => {
                if (called) return;
                called = true;
                clearTimeout(this.#idleTimer);
                onIdle();
            };
            this.#map.once("idle", reveal);
            this.#idleTimer = setTimeout(reveal, IDLE_FALLBACK_MS);
        }

        if (options.initialView) this.#map.jumpTo(options.initialView);
        else this.recentre();

        this.#map.on("zoom", () => {
            if (Math.floor(this.#map.getZoom()) !== this.#zoomLevel) this.#syncMarkers();
        });

        if (options.onViewChange) {
            const onViewChange = options.onViewChange;
            this.#map.on("moveend", () => onViewChange(this.getView()));
        }

        if (options.onBoundsChange) {
            const onBoundsChange = options.onBoundsChange;
            const report = () => onBoundsChange(this.getBounds());
            this.#map.on("load", report);
            this.#map.on("moveend", report);
            this.#map.on("resize", report);
        }

        if (options.onBackgroundClick) {
            const onBackgroundClick = options.onBackgroundClick;
            // Markers sit inside the canvas container, so their clicks reach the map too.
            this.#map.on("click", (event) => {
                const target = event.originalEvent.target;
                if (target instanceof Element && target.closest(".maplibregl-marker")) return;
                onBackgroundClick();
            });
        }

        this.#map.once("load", () => this.#addOverlayLayers());

        this.#resizeObserver.observe(container);
    }

    getView(): MapView {
        const { lng, lat } = this.#map.getCenter();
        return { center: { lng, lat }, zoom: this.#map.getZoom() };
    }

    getBounds(): Bounds {
        const bounds = this.#map.getBounds();
        const sw = bounds.getSouthWest();
        const ne = bounds.getNorthEast();
        return [
            { lng: sw.lng, lat: sw.lat },
            { lng: ne.lng, lat: ne.lat },
        ];
    }

    setEnterprises(enterprises: Enterprise[]): void {
        this.#clusters.load(enterprises);
        this.#clearMarkers();
        this.#syncMarkers();
    }

    focus(centre: LngLat, bounds: Bounds | null = null): void {
        if (bounds) {
            this.#map.fitBounds(toBounds(bounds), { maxZoom: FOCUS_ZOOM });
        } else {
            this.#map.flyTo({ center: centre, zoom: Math.max(this.#map.getZoom(), FOCUS_ZOOM) });
        }
    }

    /** Draw extra areas and points (replacing any already drawn), or clear them with null. */
    setOverlay(overlay: MapOverlay | null, { fit = true }: { fit?: boolean } = {}): void {
        this.#overlay = overlay;
        const generation = ++this.#overlayGeneration;
        cancelAnimationFrame(this.#overlayFrame);
        this.#placeOverlayMarkers([]);
        this.#setOverlayData(overlay);
        if (!overlay) return;

        const play = () => {
            if (generation === this.#overlayGeneration) this.#playOverlay(overlay);
        };
        const bounds = fit ? overlayBounds(overlay) : null;
        if (bounds) {
            this.#map.once("moveend", play);
            this.#map.fitBounds(toBounds(bounds), { padding: FIT_PADDING, maxZoom: FOCUS_ZOOM });
        } else {
            play();
        }
    }

    recentre(): void {
        this.#map.jumpTo({ center: this.#config.centre });
    }

    setCooperativeGestures(enabled: boolean): void {
        if (enabled) this.#map.cooperativeGestures.enable();
        else this.#map.cooperativeGestures.disable();
    }

    destroy(): void {
        clearTimeout(this.#idleTimer);
        this.#resizeObserver.disconnect();
        this.#clearMarkers();
        cancelAnimationFrame(this.#overlayFrame);
        this.#placeOverlayMarkers([]);
        this.#map.remove();
    }

    #addOverlayLayers(): void {
        if (this.#overlayReady) return;
        this.#overlayReady = true;
        this.#map.addSource(OVERLAY_SOURCE, { type: "geojson", data: EMPTY_FEATURES });
        // line-gradient needs line metrics, which give each line its 0–1 line-progress.
        this.#map.addSource(OUTLINE_SOURCE, { type: "geojson", data: EMPTY_FEATURES, lineMetrics: true });
        this.#map.addLayer({
            id: FILL_LAYER,
            type: "fill",
            source: OVERLAY_SOURCE,
            paint: { "fill-color": OVERLAY_COLOUR, "fill-opacity": 0 },
        });
        this.#map.addLayer({
            id: OUTLINE_LAYER,
            type: "line",
            source: OUTLINE_SOURCE,
            layout: { "line-join": "round", "line-cap": "round" },
            paint: { "line-gradient": traced(0), "line-width": 2 },
        });

        // An overlay set before the style loaded only has its markers so far.
        if (this.#overlay) {
            this.#setOverlayData(this.#overlay);
            this.#paintOverlay(1, 1);
        }
    }

    /** Fresh data, drawn invisibly until it's played. */
    #setOverlayData(overlay: MapOverlay | null): void {
        if (!this.#overlayReady) return;
        this.#paintOverlay(0, 0);
        this.#map
            .getSource<GeoJSONSource>(OVERLAY_SOURCE)
            ?.setData(overlay ? overlayFeatures(overlay) : EMPTY_FEATURES);
        this.#map
            .getSource<GeoJSONSource>(OUTLINE_SOURCE)
            ?.setData(overlay ? overlayOutlines(overlay) : EMPTY_FEATURES);
    }

    /** `trace` and `fill` run 0–1. */
    #paintOverlay(trace: number, fill: number): void {
        if (!this.#overlayReady) return;
        this.#map.setPaintProperty(OUTLINE_LAYER, "line-gradient", traced(trace));
        this.#map.setPaintProperty(FILL_LAYER, "fill-opacity", fill * FILL_OPACITY);
    }

    #playOverlay(overlay: MapOverlay): void {
        const animate = !prefersReducedMotion();
        this.#placeOverlayMarkers(overlay.points, animate ? POINT_STAGGER_MS : 0);
        if (!animate) {
            this.#paintOverlay(1, 1);
            return;
        }

        const start = performance.now();
        const frame = (now: number) => {
            const elapsed = now - start;
            this.#paintOverlay(progress(elapsed, 0, TRACE_MS), progress(elapsed, FILL_START_MS, FILL_END_MS));
            if (elapsed < FILL_END_MS) this.#overlayFrame = requestAnimationFrame(frame);
        };
        this.#overlayFrame = requestAnimationFrame(frame);
    }

    /** Overlay points are DOM markers so they can share the app's styles; there are only a few. */
    #placeOverlayMarkers(points: LngLat[], staggerMs = 0): void {
        for (const { marker, cleanup } of this.#overlayMarkers) {
            marker.remove();
            cleanup();
        }
        this.#overlayMarkers = points.map((lnglat, index) => {
            const pin = this.#renderer.point(index * staggerMs);
            pin.element.title = "Distribution point";
            const marker = new Marker({ element: pin.element, anchor: "bottom" })
                .setLngLat(lnglat)
                .addTo(this.#map);
            return { marker, cleanup: pin.destroy };
        });
    }

    #syncMarkers(): void {
        this.#zoomLevel = Math.floor(this.#map.getZoom());
        const items = this.#clusters.itemsAt(this.#zoomLevel);
        const keys = new Set(items.map((item) => item.key));

        for (const [key, entry] of this.#markers) {
            if (keys.has(key)) continue;
            entry.marker.remove();
            entry.cleanup();
            this.#markers.delete(key);
        }

        for (const item of items) {
            if (!this.#markers.has(item.key)) this.#markers.set(item.key, this.#addMarker(item));
        }
    }

    #addMarker(item: MapItem): PlacedMarker {
        if (item.kind === "enterprise") {
            const pin = this.#renderer.marker(item.enterprise);
            pin.element.title = item.enterprise.name;
            const onClick = this.#onEnterpriseClick;
            const select = () => onClick?.(item.enterprise);
            if (onClick) {
                pin.element.style.cursor = "pointer";
                pin.element.addEventListener("click", select);
            }
            const marker = new Marker({ element: pin.element })
                .setLngLat(item.lnglat)
                .addTo(this.#map);

            return {
                marker,
                cleanup: () => {
                    pin.element.removeEventListener("click", select);
                    pin.destroy();
                },
            };
        }

        const pin = this.#renderer.cluster(item.count);
        pin.element.title = `${item.count} enterprises: zoom in`;
        pin.element.style.cursor = "pointer";
        const expand = () =>
            this.#map.easeTo({
                center: item.lnglat,
                zoom: Math.min(this.#clusters.expansionZoom(item.clusterId), this.#map.getMaxZoom()),
            });
        pin.element.addEventListener("click", expand);

        const marker = new Marker({ element: pin.element })
            .setLngLat(item.lnglat)
            .addTo(this.#map);

        return {
            marker,
            cleanup: () => {
                pin.element.removeEventListener("click", expand);
                pin.destroy();
            },
        };
    }

    #clearMarkers(): void {
        for (const { marker, cleanup } of this.#markers.values()) {
            marker.remove();
            cleanup();
        }
        this.#markers.clear();
    }
}
