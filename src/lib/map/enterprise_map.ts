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
import type { Enterprise } from "#lib/models/enterprise.ts";
import type { HoverSource } from "#lib/models/hover.ts";
import type { Bounds, LngLat, MapConfig } from "./config";
import { EnterpriseClusters, type MapItem } from "./clusters";
import {
    MERGE_MS,
    planMarkerMotion,
    popIn,
    prefersReducedMotion,
    pullOut,
    shrinkOut,
    slideIn,
    type Placement,
} from "./marker_motion";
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
    /** A mouse moved onto or off a single enterprise's marker, or keyboard focus did. */
    onEnterpriseHover?: (source: HoverSource, enterprise: Enterprise, active: boolean) => void;
    /** The map itself was clicked, not a marker. */
    onBackgroundClick?: () => void;
}

interface PlacedMarker {
    marker: Marker;
    cleanup: () => void;
}

/** An enterprise or cluster marker, with what it needs to animate between clusterings. */
interface ItemMarker extends PlacedMarker, Placement {
    /** Inside the marker element, so it can be animated: MapLibre owns the outer transform. */
    inner: HTMLElement;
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
/** Markers popping in at once start this far apart, nearest the centre first… */
const MARKER_STAGGER_MS = 25;
/** …up to this delay, so a full map doesn't trickle in. */
const MARKER_STAGGER_MAX_MS = 400;
/** Set on a selected enterprise's pin element; map_marker.svelte styles it. */
export const SELECTED_CLASS = "map-marker-selected";
/** Set on a hovered enterprise's pin element, from the map or a linked card; styled like selected. */
export const HOVERED_CLASS = "map-marker-hovered";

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

const toBounds = ([sw, ne]: Bounds): LngLatBoundsLike => [
    [sw.lng, sw.lat],
    [ne.lng, ne.lat],
];

export class EnterpriseMap {
    readonly #map: MapLibreMap;
    readonly #config: MapConfig;
    readonly #renderer: MarkerRenderer;
    readonly #clusters: EnterpriseClusters;
    readonly #markers = new Map<string, ItemMarker>();
    /** Markers animating away; removed when done. */
    readonly #leaving = new Set<ItemMarker>();
    /** The enterprise whose marker is shown as selected, if any. */
    #selectedId: string | null = null;
    /** The enterprise whose marker is shown as hovered, if any. */
    #hoveredId: string | null = null;
    /** Pop-ins held (showing their first frame) until the map is first shown. */
    #heldPops: Animation[] | null = [];
    readonly #onEnterpriseClick: ((enterprise: Enterprise) => void) | undefined;
    readonly #onEnterpriseHover: EnterpriseMapOptions["onEnterpriseHover"];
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
        this.#onEnterpriseHover = options.onEnterpriseHover;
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

        this.#map.addControl(new NavigationControl({ showCompass: false }), "top-right");
        this.#map.addControl(
            new GeolocateControl({ positionOptions: { enableHighAccuracy: true } }),
            "top-right",
        );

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

        const releasePops = () => {
            this.#heldPops?.forEach((animation) => animation.play());
            this.#heldPops = null;
        };
        this.#map.once("idle", releasePops);
        setTimeout(releasePops, IDLE_FALLBACK_MS);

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

    /** Mark one enterprise's marker as selected (enlarged and recoloured by its styles), or none. */
    setSelected(enterpriseId: string | null): void {
        if (enterpriseId === this.#selectedId) return;
        const previous = this.#selectedId;
        this.#selectedId = enterpriseId;
        if (previous) this.#markSelected(this.#markers.get(`enterprise:${previous}`), false);
        if (enterpriseId) this.#markSelected(this.#markers.get(`enterprise:${enterpriseId}`), true);
    }

    /** Mark one enterprise's marker as hovered (styled like selected), or none. */
    setHovered(enterpriseId: string | null): void {
        if (enterpriseId === this.#hoveredId) return;
        const previous = this.#hoveredId;
        this.#hoveredId = enterpriseId;
        if (previous) this.#markHovered(this.#markers.get(`enterprise:${previous}`), false);
        if (enterpriseId) this.#markHovered(this.#markers.get(`enterprise:${enterpriseId}`), true);
    }

    setEnterprises(enterprises: Enterprise[]): void {
        this.#clusters.load(enterprises);
        this.#syncMarkers(true);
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

    /**
     * Show the markers for the current zoom, animating the change: clusters that split send
     * their markers out from where they were, and markers that merge are pulled into their
     * new cluster. `reloaded` when the enterprises changed, as cluster keys are then reused.
     */
    #syncMarkers(reloaded = false): void {
        this.#zoomLevel = Math.floor(this.#map.getZoom());
        const items = this.#clusters.itemsAt(this.#zoomLevel);
        const after = items.map((item) => ({ item, key: item.key, lnglat: item.lnglat, members: this.#clusters.members(item) }));
        const before = [...this.#markers.values()];
        const kept = new Set(
            after
                .filter(({ key, item }) => this.#markers.has(key) && !(reloaded && item.kind === "cluster"))
                .map(({ key }) => key),
        );

        const animate = !prefersReducedMotion();
        const { entrances, exits } = animate
            ? planMarkerMotion(before, after, kept)
            : { entrances: new Map(), exits: new Map() };

        for (const entry of before) {
            if (kept.has(entry.key)) continue;
            this.#markers.delete(entry.key);
            const exit = exits.get(entry.key);
            if (exit?.kind === "merge") {
                const { x, y } = this.#offset(entry.lnglat, exit.to);
                this.#removeAfter(entry, pullOut(entry.inner, x, y));
            } else if (exit?.kind === "out") {
                this.#removeAfter(entry, shrinkOut(entry.inner));
            } else {
                this.#removeMarker(entry);
            }
        }

        const centre = this.#map.project(this.#map.getCenter());
        const popping: { inner: HTMLElement; distance: number; merged: boolean }[] = [];
        for (const { item, members } of after) {
            if (kept.has(item.key)) continue;
            const entry = this.#addMarker(item, members);
            this.#markers.set(item.key, entry);

            const entrance = entrances.get(item.key);
            if (entrance?.kind === "slide") {
                const { x, y } = this.#offset(item.lnglat, entrance.from);
                slideIn(entry.inner, x, y);
            } else if (entrance?.kind === "pop") {
                const distance = this.#map.project(item.lnglat).dist(centre);
                popping.push({ inner: entry.inner, distance, merged: entrance.merged });
            }
        }

        // Nearest the centre first; merged clusters wait for their markers to arrive.
        popping.sort((a, b) => a.distance - b.distance);
        popping.forEach(({ inner, merged }, index) => {
            const stagger = Math.min(index * MARKER_STAGGER_MS, MARKER_STAGGER_MAX_MS);
            const animation = popIn(inner, merged ? MERGE_MS * 0.6 : stagger);
            if (this.#heldPops) {
                animation.pause();
                this.#heldPops.push(animation);
            }
        });
    }

    /** Screen pixels from `from` to `to`. */
    #offset(from: LngLat, to: LngLat): { x: number; y: number } {
        const a = this.#map.project(from);
        const b = this.#map.project(to);
        return { x: b.x - a.x, y: b.y - a.y };
    }

    #removeAfter(entry: ItemMarker, done: Promise<unknown>): void {
        this.#leaving.add(entry);
        // A cancelled animation rejects; remove the marker either way.
        const remove = () => {
            if (this.#leaving.delete(entry)) this.#removeMarker(entry);
        };
        done.then(remove, remove);
    }

    #removeMarker(entry: PlacedMarker): void {
        entry.marker.remove();
        entry.cleanup();
    }

    #markSelected(entry: ItemMarker | undefined, selected: boolean): void {
        if (!entry) return;
        entry.inner.classList.toggle(SELECTED_CLASS, selected);
        this.#raise(entry);
    }

    #markHovered(entry: ItemMarker | undefined, hovered: boolean): void {
        if (!entry) return;
        entry.inner.classList.toggle(HOVERED_CLASS, hovered);
        this.#raise(entry);
    }

    /** Above its neighbours while drawn larger, i.e. selected or hovered. */
    #raise(entry: ItemMarker): void {
        const { classList } = entry.inner;
        const raised = classList.contains(SELECTED_CLASS) || classList.contains(HOVERED_CLASS);
        entry.marker.getElement().style.zIndex = raised ? "1" : "";
    }

    #addMarker(item: MapItem, members: string[]): ItemMarker {
        const pin = item.kind === "enterprise" ? this.#renderer.marker(item.enterprise) : this.#renderer.cluster(item.count);
        let onClick: (() => void) | undefined;
        let unhover: (() => void) | undefined;
        if (item.kind === "enterprise") {
            const { enterprise } = item;
            pin.element.title = enterprise.name;
            const select = this.#onEnterpriseClick;
            if (select) onClick = () => select(enterprise);

            const hover = this.#onEnterpriseHover;
            if (hover) {
                const active: Record<HoverSource, boolean> = { pointer: false, focus: false };
                const set = (source: HoverSource, on: boolean) => {
                    if (active[source] === on) return;
                    active[source] = on;
                    hover(source, enterprise, on);
                };
                const listeners: [string, (event: Event) => void][] = [
                    // Mouse only: a tap's emulated hover would never end.
                    ["pointerenter", (event) => {
                        if ((event as PointerEvent).pointerType === "mouse") set("pointer", true);
                    }],
                    ["pointerleave", () => set("pointer", false)],
                    // Keyboard focus only, not the focus a mouse click leaves behind.
                    ["focus", () => set("focus", pin.element.matches(":focus-visible"))],
                    ["blur", () => set("focus", false)],
                ];
                for (const [type, listener] of listeners) pin.element.addEventListener(type, listener);
                unhover = () => {
                    for (const [type, listener] of listeners) pin.element.removeEventListener(type, listener);
                    // Removed from under the pointer or focus, so no leave or blur will come.
                    set("pointer", false);
                    set("focus", false);
                };
            }
        } else {
            pin.element.title = `${item.count} enterprises: zoom in`;
            onClick = () =>
                this.#map.easeTo({
                    center: item.lnglat,
                    zoom: Math.min(this.#clusters.expansionZoom(item.clusterId), this.#map.getMaxZoom()),
                });
        }
        let onKeydown: ((event: KeyboardEvent) => void) | undefined;
        if (onClick) {
            const click = onClick;
            pin.element.style.cursor = "pointer";
            pin.element.addEventListener("click", click);

            // Reachable by Tab and activated like a button.
            pin.element.tabIndex = 0;
            pin.element.setAttribute("role", "button");
            pin.element.setAttribute("aria-label", pin.element.title);
            onKeydown = (event) => {
                if (event.key !== "Enter" && event.key !== " ") return;
                event.preventDefault();
                click();
            };
            pin.element.addEventListener("keydown", onKeydown);
        }

        // Transforms need a box; the pin's tip is close to its centre, so it scales from there.
        pin.element.style.display = "block";
        const outer = document.createElement("div");
        outer.append(pin.element);
        const marker = new Marker({ element: outer }).setLngLat(item.lnglat).addTo(this.#map);
        const entry: ItemMarker = {
            key: item.key,
            lnglat: item.lnglat,
            members,
            inner: pin.element,
            marker,
            cleanup: () => {
                if (onClick) pin.element.removeEventListener("click", onClick);
                if (onKeydown) pin.element.removeEventListener("keydown", onKeydown);
                unhover?.();
                pin.destroy();
            },
        };
        if (item.kind === "enterprise") {
            pin.element.classList.toggle(SELECTED_CLASS, item.enterprise.id === this.#selectedId);
            pin.element.classList.toggle(HOVERED_CLASS, item.enterprise.id === this.#hoveredId);
            this.#raise(entry);
        }
        return entry;
    }

    #clearMarkers(): void {
        for (const entry of [...this.#markers.values(), ...this.#leaving]) this.#removeMarker(entry);
        this.#markers.clear();
        this.#leaving.clear();
    }
}
