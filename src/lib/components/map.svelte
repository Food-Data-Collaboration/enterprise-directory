<script lang="ts">
    import { mount, onMount, unmount, type Component } from "svelte";
    import MapMarker from "./ui/map_marker.svelte";
    import MapDistributionPoint from "./ui/map_distribution_point.svelte";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";
    import { List, MapPin } from "@lucide/svelte";
    import * as env from "$app/env/public";
    import { parseMapConfig } from "#lib/map/config.ts";
    import type {
        EnterpriseMap,
        MarkerRenderer,
        RenderedElement,
    } from "#lib/map/enterprise_map.ts";
    import { whenIdle } from "#lib/idle.ts";
    import type { Responsive } from "#lib/models/display_mode.ts";
    import type { Enterprise } from "#lib/models/enterprise.ts";
    import { overlayForEnterprise } from "#lib/map/overlay.ts";

    let {
        hidden,
        stacked,
    }: { hidden: Responsive<boolean>; stacked: Responsive<boolean> } = $props();
    let isLoading: boolean = $state(true);
    let map: EnterpriseMap | null = $state.raw(null);
    let container: HTMLDivElement;

    const userState = getDirectoryState();

    /** With no sidebar, a marker click only highlights its enterprise on the map. */
    let highlighted: Enterprise | null = $state.raw(null);
    const shown = $derived(
        userState.hasSidebar ? userState.selectedEnterprise : highlighted,
    );

    /** Picked on the map itself, so the view stays put; elsewhere (e.g. a card) fits to it. */
    let clickedOnMap: Enterprise | null = null;

    function onEnterpriseClick(enterprise: Enterprise) {
        clickedOnMap = enterprise;
        if (userState.hasSidebar) userState.selectEnterprise(enterprise);
        else highlighted = highlighted === enterprise ? null : enterprise;
    }

    function render<Props extends Record<string, unknown>>(
        tag: string,
        component: Component<Props>,
        props: Props,
    ): RenderedElement {
        const element = document.createElement(tag);
        const instance = mount(component, { target: element, props });
        return { element, destroy: () => unmount(instance) };
    }

    const renderer: MarkerRenderer = {
        marker: (enterprise) =>
            render("span", MapMarker, { image: enterprise.promoImage }),
        cluster: (count) => render("span", MapMarker, { count }),
        point: (delay) => render("span", MapDistributionPoint, { delay }),
    };

    let mapModule: Promise<typeof EnterpriseMap> | null = null;
    const loadMap = () =>
        (mapModule ??= import("#lib/map/enterprise_map.ts").then(
            (module) => module.EnterpriseMap,
        ));

    onMount(() => {
        whenIdle(() => void loadMap());

        return () => {
            if (map) userState.mapView = map.getView();
            userState.mapBounds = null;
            map?.destroy();
            map = null;
        };
    });

    $effect(() => {
        if (map || !userState.current.mapVisible) return;

        let cancelled = false;
        loadMap().then((EnterpriseMap) => {
            if (cancelled || map) return;
            map = new EnterpriseMap(container, parseMapConfig(env), renderer, {
                onIdle: () => (isLoading = false),
                initialView: userState.mapView ?? undefined,
                onViewChange: (view) => (userState.mapView = view),
                onBoundsChange: (bounds) => (userState.mapBounds = bounds),
                onEnterpriseClick,
                onEnterpriseHover: (source, enterprise, active) =>
                    userState.hover(source, enterprise.id, active),
                onBackgroundClick: userState.hasSidebar
                    ? undefined
                    : () => (highlighted = null),
            });
        });

        return () => {
            cancelled = true;
        };
    });

    $effect(() => {
        map?.setEnterprises(userState.matchedEnterprises);
    });

    $effect(() => {
        const focus = userState.mapFocus;
        if (map && focus) map.focus(focus.centre, focus.bounds);
    });

    $effect(() => {
        map?.setOverlay(shown ? overlayForEnterprise(shown) : null, {
            fit: shown !== clickedOnMap,
        });
    });

    $effect(() => {
        map?.setSelected(shown?.id ?? null);
    });

    $effect(() => {
        map?.setHovered(userState.hoveredEnterpriseId);
    });

    $effect(() => {
        map?.setCooperativeGestures(userState.mode === "stacked");
    });
</script>

<article
    id="map-view"
    class:hidden-desktop={hidden.desktop}
    class:hidden-mobile={hidden.mobile}
    class:stack-desktop={stacked.desktop}
    class:stack-mobile={stacked.mobile}
>
    <div id="map" bind:this={container} class:invisible={isLoading}></div>
    {#if isLoading}
        <div class="loading">
            <MapPin />
            Loading map...
        </div>
    {/if}

    {#if stacked.mobile}
        <button
            onclick={() => {
                const overlay = document.getElementById("directory-heading");
                if (overlay)
                    overlay.scrollIntoView({
                        behavior: "smooth",
                        block: "start",
                    });
            }}
        >
            <List size="24" /> List view
        </button>
    {/if}
</article>

<style lang="scss">
    article {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        flex: 1;
        width: 100%;
        z-index: 0;
        opacity: 1;

        @include web-app {
            min-height: 60dvh;
        }

        @include web-component {
            min-height: 0;
        }

        @include responsive-class(hidden) {
            z-index: -1;
            opacity: 0;
            visibility: hidden;
        }

        #map {
            flex: 1;
            position: absolute;
            inset: 0;
            z-index: 0;
            opacity: 1;
            transition:
                opacity 800ms ease-in-out,
                left 200ms ease-in-out;

            &.invisible {
                opacity: 0;
            }

            // // Sit beside the sidebar rather than under it (set by directory_layout).
            // @include from($breakpoint-medium) {
            //     inset: 0 0 0 var(--ed-sidebar-offset, 0px);
            // }
        }

        button {
            display: flex;
            position: absolute;
            bottom: $gap-small;
            gap: $gap-small;
            background-color: $black;
            color: $white;
            padding: $gap;
            border-radius: $radius-large;
            border: none;

            @include from($breakpoint-medium) {
                display: none;
            }
        }

        :global(.maplibregl-ctrl-top-right) {
            top: calc(var(--ed-header-height, 64px) + 16px);
            right: $gap-xsmall;
            display: flex;
            flex-direction: column;
            align-items: flex-end;
            gap: $gap-xsmall;
        }

        :global(.maplibregl-ctrl-top-right .maplibregl-ctrl) {
            float: none;
            margin: 0;
        }

        // Third-party control: underline so its link isn't distinguished by colour alone.
        :global(.maplibregl-ctrl-attrib a) {
            text-decoration: underline;
        }

        .loading {
            position: absolute;
            inset: 0;
            display: flex;
            align-items: center;
            justify-content: center;
        }

        @include responsive-class(stack) {
            // The layout's grid row sets the height in stacked mode.
            min-height: 0;

            .loading {
                position: absolute;
            }

            #map {
                position: relative;
                width: 100%;
                @include from($breakpoint-medium) {
                    inset: 0;
                }
            }
        }
    }
</style>
