import { createContext } from "svelte";
import { MediaQuery } from "svelte/reactivity";
import { BREAKPOINT_MOBILE } from "#lib/styles/breakpoints.ts";
import { FilterState } from "#lib/models/filter_state.svelte.ts";
import type { Enterprise } from '#lib/models/enterprise.ts';
import type { Tabs } from "./tabs";
import { analytics } from "#lib/analytics/index.ts";
import type { Product } from "./product";
import type { MapView } from "#lib/map/enterprise_map.ts";
import type { GeoSearchResult } from "#lib/map/geosearch.ts";
import { boundsCentre, enterprisesByDistance, enterprisesWithin, type Bounds } from "#lib/map/config.ts";
import { DISPLAY_MODE, DISPLAY_MODE_MOBILE, ENABLE_PRODUCTS, SIDEBAR_STATE } from "$app/env/public";
import { parseSidebarState, type SidebarState } from "./sidebar_state";
import {
    DEFAULT_DISPLAY_MODE,
    parseDisplayMode,
    viewFor,
    type DisplayMode,
    type ModeView,
    type Responsive,
} from "./display_mode";
import type { Service } from "./service";
import type { OrganizationCategory } from "./organization_category";
import type { Certification } from "./certification";
import type { Directory } from "./directory";
import { activeFilterCount, filterEnterprises } from "./enterprise_filter";
import type { SidebarHistory } from "./sidebar_history";
import type { HoverSource } from "./hover";

const PRODUCTS_ENABLED = ENABLE_PRODUCTS === "true";

export class DirectoryState {
    filters = new FilterState();
    enterprises = $state<Enterprise[]>([]);
    matchedEnterprises: Enterprise[] = $derived(filterEnterprises(this.enterprises, this.filters));
    products = $state<Product[]>([]);
    selectedEnterprise = $state<Enterprise | null>(null);
    #hovered = $state<Record<HoverSource, string | null>>({ pointer: null, focus: null });
    /**
     * Under the mouse or keyboard focus as a card or a map marker; both show it hovered. The
     * mouse wins, and moving it away falls back to whatever still has focus.
     */
    readonly hoveredEnterpriseId: string | null = $derived(
        this.#hovered.pointer ?? this.#hovered.focus,
    );

    /** Start or end one source's hover; ending only clears it if it's still on that enterprise. */
    hover(source: HoverSource, enterpriseId: string, active: boolean): void {
        if (active) this.#hovered[source] = enterpriseId;
        else if (this.#hovered[source] === enterpriseId) this.#hovered[source] = null;
    }
    selectedProduct = $state<Product | null>(null);
    isLoadingEnterprises = $state(true);
    hasFetchedEnterprises = $state(false);
    showFilters = $state(false);
    readonly sidebarState: SidebarState = parseSidebarState(SIDEBAR_STATE);
    get hasSidebar(): boolean {
        return this.sidebarState !== "none";
    }
    /** Always open on desktop; still a toggleable overlay on mobile. */
    get sidebarFixed(): boolean {
        return this.sidebarState === "fixed";
    }
    /** Filters win while open; otherwise the selected profile; otherwise the visible list. */
    readonly sidebarView: "filters" | "profile" | "enterprises" = $derived(
        this.showFilters ? "filters" : this.selectedEnterprise ? "profile" : "enterprises",
    );
    /** Whether the sidebar takes up room beside the content on desktop. */
    get sidebarOpen(): boolean {
        return (
            this.hasSidebar &&
            (this.sidebarFixed || this.showFilters || this.selectedEnterprise !== null)
        );
    }

    #history: SidebarHistory | null = null;
    /** Whether the open filters or profile own a history entry that back should pop. */
    #entryPushed = false;

    /** Let back close the filters or profile. Returns a cleanup. */
    useHistory(history: SidebarHistory): () => void {
        this.#history = history;
        const unsubscribe = history.onPop(() => this.#closeFromHistory());
        return () => {
            unsubscribe();
            if (this.#history === history) this.#history = null;
            this.#entryPushed = false;
        };
    }

    selectEnterprise(enterprise: Enterprise): void {
        this.#opened();
        this.selectedEnterprise = enterprise;
        this.showFilters = false;
    }

    toggleFilters(): void {
        if (this.showFilters) {
            this.closeSidebar();
            return;
        }
        this.#opened();
        this.showFilters = true;
        this.selectedEnterprise = null;
    }

    /** Close the filters or profile, removing their history entry. */
    closeSidebar(): void {
        this.showFilters = false;
        this.selectedEnterprise = null;
        if (!this.#entryPushed) return;
        this.#entryPushed = false;
        this.#history?.back();
    }

    /** One entry per opening: switching between filters and a profile adds none. */
    #opened(): void {
        if (this.#entryPushed || !this.#history) return;
        this.#history.push();
        this.#entryPushed = true;
    }

    #closeFromHistory(): void {
        if (!this.#entryPushed) return;
        this.#entryPushed = false;
        this.showFilters = false;
        this.selectedEnterprise = null;
    }

    serviceOptions: Service[] = $state([]);
    categoryOptions: OrganizationCategory[] = $state([]);
    certificationOptions: Certification[] = $state([]);
    matchedProducts: Product[] = $derived(this.matchedEnterprises.flatMap((enterprise) => enterprise.products));
    activeFilters: number = $derived(activeFilterCount(this.filters));
    activeTab = $state<Tabs>("Map");
    mapView: MapView | null = null;
    /** The map's visible area, reported by map.svelte; null when there's no map. */
    mapBounds = $state.raw<Bounds | null>(null);
    mapFocus = $state.raw<GeoSearchResult | null>(null);
    displayMode = $state<DisplayMode>(DEFAULT_DISPLAY_MODE);
    displayModeMobile = $state<DisplayMode>(DEFAULT_DISPLAY_MODE);

    constructor() {
        this.configureDisplay();
    }

    configureDisplay(mode?: string | null, mobileMode?: string | null): void {
        this.displayMode = parseDisplayMode(
            mode,
            parseDisplayMode(DISPLAY_MODE, DEFAULT_DISPLAY_MODE),
        );
        const mobileFallback = parseDisplayMode(DISPLAY_MODE_MOBILE, this.displayMode);
        this.displayModeMobile = parseDisplayMode(mobileMode, mobileFallback);
    }

    readonly views: Responsive<ModeView> = $derived({
        desktop: viewFor(this.displayMode, this.activeTab, PRODUCTS_ENABLED),
        mobile: viewFor(this.displayModeMobile, this.activeTab, PRODUCTS_ENABLED),
    });
    readonly current: ModeView = $derived(this.isMobile ? this.views.mobile : this.views.desktop);
    /**
     * Filtered enterprises inside the visible map area, clustered ones included. All filtered
     * enterprises while the map is hidden or hasn't reported an area. Declared after `current`,
     * which it reads.
     */
    visibleEnterprises: Enterprise[] = $derived(
        this.mapBounds && this.current.mapVisible
            ? enterprisesWithin(this.matchedEnterprises, this.mapBounds)
            : this.matchedEnterprises,
    );
    /** Map-area results, or every filter match when none of them are in the map area. */
    readonly resultsScope: "map" | "matched" = $derived(
        this.visibleEnterprises.length === 0 &&
            this.activeFilters > 0 &&
            this.matchedEnterprises.length > 0
            ? "matched"
            : "map",
    );
    /** Nearest the map's centre first, the most relevant; unsorted while the map is hidden. */
    readonly results: Enterprise[] = $derived.by(() => {
        const results =
            this.resultsScope === "matched" ? this.matchedEnterprises : this.visibleEnterprises;
        return this.mapBounds && this.current.mapVisible
            ? enterprisesByDistance(results, boundsCentre(this.mapBounds))
            : results;
    });
    readonly mode: DisplayMode = $derived(this.current.mode);
    readonly tabs: Tabs[] = $derived(this.current.tabs);
    readonly visibleTab: Tabs = $derived(this.current.visibleTab);

    readonly #viewportIsMobile = new MediaQuery(`(width < ${BREAKPOINT_MOBILE}px)`, false);
    #containerWidth = $state<number | null>(null);
    get isMobile(): boolean {
        return this.#containerWidth === null
            ? this.#viewportIsMobile.current
            : this.#containerWidth < BREAKPOINT_MOBILE;
    }

    observeContainer(element: Element): () => void {
        this.#containerWidth = element.getBoundingClientRect().width;
        const observer = new ResizeObserver(([entry]) => {
            this.#containerWidth = entry.contentRect.width;
        });
        observer.observe(element);
        return () => {
            observer.disconnect();
            this.#containerWidth = null;
        };
    }

    init(directoryPromise: Promise<Directory>, cached: Directory | null = null) {
        if (cached?.enterprises.length) this.#load(cached);

        this.isLoadingEnterprises = !cached?.enterprises.length;

        directoryPromise
            .then((directory) => this.#load(directory))
            .catch((error: Error) => {
                analytics.catch(error);
            })
            .finally(() => {
                this.isLoadingEnterprises = false;
                this.hasFetchedEnterprises = true;
            });
    }

    #load(directory: Directory) {
        this.enterprises = directory.enterprises;
        this.products = directory.enterprises.flatMap((e) => e.products);
        this.serviceOptions = directory.services.toSorted((a, b) => a.name.localeCompare(b.name));
        this.categoryOptions = directory.organizationCategories
            .filter((category) => category.name)
            .toSorted((a, b) => a.name.localeCompare(b.name));
        this.certificationOptions = directory.certifications
            .filter(
                (certification, index, all) =>
                    certification.operatorId &&
                    all.findIndex((other) => other.operatorId === certification.operatorId) === index,
            )
            .toSorted((a, b) => a.operatorId.localeCompare(b.operatorId));
    }
}

export const [getDirectoryState, setDirectoryState] = createContext<DirectoryState>();
