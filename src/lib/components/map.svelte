<script lang="ts">
    import { mount, onMount, unmount, type Component } from "svelte";
    import MapMarker from "./ui/map_marker.svelte";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";
    import { List, MapPin } from "@lucide/svelte";
    import CardEnterprise from "./ui/card_enterprise.svelte";
    import * as env from "$app/env/public";
    import { parseMapConfig } from "$lib/map/config";
    import type {
        EnterpriseMap,
        MarkerRenderer,
        RenderedElement,
    } from "$lib/map/enterprise_map";
    import { whenIdle } from "$lib/idle";
    import type { Responsive } from "$lib/models/display_mode";

    let {
        hidden,
        stacked,
    }: { hidden: Responsive<boolean>; stacked: Responsive<boolean> } = $props();
    let isLoading: boolean = $state(true);
    let map: EnterpriseMap | null = $state.raw(null);
    let container: HTMLDivElement;

    const userState = getDirectoryState();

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
            render("span", MapMarker, { image: enterprise.logoUrl }),
        popup: (enterprise) => render("div", CardEnterprise, { enterprise }),
        cluster: (count) => render("span", MapMarker, { count }),
    };

    let mapModule: Promise<typeof EnterpriseMap> | null = null;
    const loadMap = () =>
        (mapModule ??= import("$lib/map/enterprise_map").then(
            (module) => module.EnterpriseMap,
        ));

    onMount(() => {
        whenIdle(() => void loadMap());

        return () => {
            if (map) userState.mapView = map.getView();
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
            });
        });

        return () => {
            cancelled = true;
        };
    });

    $effect(() => {
        map?.setEnterprises(userState.enterprises);
    });

    $effect(() => {
        const focus = userState.mapFocus;
        if (map && focus) map.focus(focus.centre, focus.bounds);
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
    <button
        onclick={() => {
            const overlay = document.getElementById("directory-heading");
            if (overlay)
                overlay.scrollIntoView({
                    behavior: "smooth",
                    block: "start",
                });
        }}><List size="24" /> List view</button
    >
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
            min-height: 60vh;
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
            position: fixed;
            inset: 0;
            z-index: 0;
            opacity: 1;
            transition: opacity 800ms ease-in-out;

            &.invisible {
                opacity: 0;
            }

            @include from($breakpoint-medium) {
                inset: 0 0 0 (-$gap);
            }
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

        // Third-party control: underline so its link isn't distinguished by colour alone.
        :global(.leaflet-control-attribution a) {
            text-decoration: underline;
        }

        // Cards supply their own padding and width inside map popups.
        :global(.leaflet-popup-content-wrapper) {
            padding: 0;
            overflow: hidden;
        }

        :global(.leaflet-popup-content) {
            margin: 0;
        }

        :global(.enterprise-map-marker) {
            cursor: pointer;
        }

        // Shown briefly by EnterpriseMap when a gesture is reserved for the page.
        :global(.enterprise-map-gesture-hint) {
            position: absolute;
            inset: 0;
            z-index: 1000;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: $gap;
            background-color: rgb(0 0 0 / 0.5);
            color: $white;
            font-size: $text-body;
            text-align: center;
            pointer-events: none;
            opacity: 0;
            transition: opacity 200ms ease-in-out;
        }

        :global(.enterprise-map-gesture-hint.visible) {
            opacity: 1;
        }

        .loading {
            position: fixed;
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
