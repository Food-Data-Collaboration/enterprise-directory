<script lang="ts">
    import { Funnel, MapPin, Search } from "@lucide/svelte";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";
    import ButtonTabs from "./ui/button_tabs.svelte";
    import Notification from "./ui/notification.svelte";
    import { analytics } from "$lib/analytics";
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import TextEnterpriseCount from "./ui/text_enterprise_count.svelte";
    import * as env from "$app/env/public";
    import { parseMapConfig } from "$lib/map/config";
    import { searchLocations, type GeoSearchResult } from "$lib/map/geosearch";

    let showOverlay: boolean = $state(false);
    const userState = getDirectoryState();

    let query = $state("");
    let searchInput: HTMLInputElement;
    let results: GeoSearchResult[] = $state.raw([]);
    let searchStatus: "idle" | "loading" | "empty" | "error" = $state("idle");
    let activeIndex = $state(-1);
    let pending: AbortController | null = null;
    const listOpen = $derived(results.length > 0 || searchStatus !== "idle");

    function closeResults() {
        clearTimeout(debounceTimer);
        pending?.abort();
        results = [];
        searchStatus = "idle";
        activeIndex = -1;
    }

    const SEARCH_DEBOUNCE_MS = 300;
    const MIN_QUERY_LENGTH = 2;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    // Runs on input events only, so filling the box with a picked label doesn't search again.
    function onSearchInput() {
        clearTimeout(debounceTimer);
        if (query.trim().length < MIN_QUERY_LENGTH) return closeResults();
        debounceTimer = setTimeout(runSearch, SEARCH_DEBOUNCE_MS);
    }

    async function runSearch() {
        clearTimeout(debounceTimer);
        const text = query.trim();
        if (text.length < MIN_QUERY_LENGTH) return closeResults();

        pending?.abort();
        const controller = (pending = new AbortController());
        searchStatus = "loading";
        activeIndex = -1;

        try {
            const found = await searchLocations(
                text,
                parseMapConfig(env),
                controller.signal,
            );
            if (controller.signal.aborted) return;
            analytics.track("location_searched", {
                result_count: found.length,
            });

            results = found;
            searchStatus = found.length ? "idle" : "empty";
        } catch (error) {
            if (controller.signal.aborted) return;
            results = [];
            searchStatus = "error";
            analytics.catch(error as Error);
        }
    }

    /** Enter picks the highlighted (or top) result, or searches now if there are none yet. */
    function submitSearch(event: SubmitEvent) {
        event.preventDefault();
        const choice = results[Math.max(activeIndex, 0)];
        if (choice && searchStatus === "idle") selectLocation(choice);
        else void runSearch();
    }

    function selectLocation(result: GeoSearchResult) {
        query = result.label;
        closeResults();
        // Dismiss the on-screen keyboard so the map is visible on mobile.
        searchInput.blur();
        userState.mapFocus = result;

        // On mobile the map can be behind the Directory tab or scrolled out of view.
        if (!userState.current.mapVisible && userState.tabs.includes("Map"))
            userState.activeTab = "Map";
        if (showOverlay) window.scrollTo({ top: 0, behavior: "smooth" });
    }

    function onSearchKeydown(event: KeyboardEvent) {
        if (event.key === "Escape") return closeResults();
        if (!results.length) return;

        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const step = event.key === "ArrowDown" ? 1 : -1;
            activeIndex =
                (activeIndex + step + results.length) % results.length;
        }
    }

    function onSearchFocusOut(event: FocusEvent) {
        const next = event.relatedTarget as Node | null;
        if (!next || !(event.currentTarget as Node).contains(next))
            closeResults();
    }

    function toggleFilters() {
        userState.toggleFilters();
        analytics.track("filters_toggled", {
            is_open: userState.showFilters,
        });
    }

    onMount(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                for (const entry of entries) {
                    showOverlay =
                        !entry.isIntersecting && entry.intersectionRatio <= 0.2;
                }
            },
            {
                root: null,
                rootMargin: "0px",
                threshold: [0.2],
            },
        );

        const target = document.querySelector("#map");
        if (target) {
            observer.observe(target);
        }
    });
</script>

<header>
    <div id="header-main">
        <div id="head-tabs">
            <!-- {#if userState.hasSidebar} -->
            <button
                id="filter-menu"
                aria-label="Filters"
                title="Filters"
                placeholder="Find food"
                class:active={userState.showFilters}
                class:overlay={showOverlay}
                onclick={toggleFilters}
            >
                <Funnel size="16" />
                Filter
                {#if userState.activeFilters > 0}
                    ({userState.activeFilters})
                {/if}
            </button>
            <!-- {/if} -->
            <ButtonTabs />
        </div>
        <form
            id="head-search"
            role="search"
            class:overlay={showOverlay}
            class:hidden-desktop={!userState.views.desktop.mapVisible}
            onsubmit={submitSearch}
            onfocusout={onSearchFocusOut}
        >
            <label for="search">
                <Search size="24" />
            </label>
            <input
                id="search"
                type="search"
                placeholder="Search for a location"
                aria-label="Search for a location"
                autocomplete="off"
                role="combobox"
                aria-autocomplete="list"
                aria-controls="search-results"
                aria-expanded={listOpen}
                aria-activedescendant={activeIndex >= 0
                    ? `search-result-${activeIndex}`
                    : undefined}
                bind:this={searchInput}
                bind:value={query}
                oninput={onSearchInput}
                onkeydown={onSearchKeydown}
            />
            {#if listOpen}
                <ul id="search-results" role="listbox" aria-label="Locations">
                    {#if searchStatus === "loading" && results.length === 0}
                        <li class="status" role="presentation">Searching…</li>
                    {:else if searchStatus === "empty"}
                        <li class="status" role="presentation">
                            No locations found
                        </li>
                    {:else if searchStatus === "error"}
                        <li class="status" role="presentation">
                            Location search is unavailable right now
                        </li>
                    {/if}
                    {#each results as result, index (index)}
                        <li
                            id="search-result-{index}"
                            role="option"
                            aria-selected={index === activeIndex}
                            tabindex="-1"
                            onmousedown={(event) => event.preventDefault()}
                            onclick={() => selectLocation(result)}
                            onkeydown={(event) => {
                                if (event.key === "Enter")
                                    selectLocation(result);
                            }}
                        >
                            {result.label}
                        </li>
                    {/each}
                </ul>
            {/if}
        </form>
    </div>
    {#if showOverlay}
        <div id="header-overlay" transition:fade={{ duration: 200 }}>
            <TextEnterpriseCount suffix="producers" />
            <div>
                <select><option>A-Z</option><option>Distance</option></select>
                <button
                    onclick={() =>
                        window.scrollTo({ top: 0, behavior: "smooth" })}
                >
                    <MapPin size="18" /> Map view
                </button>
            </div>
        </div>
    {/if}

    {#if !userState.isLoadingEnterprises && userState.enterprises.length < 1}
        <Notification
            message="Something went wrong while loading the enterprise directory"
            criticalityLevel="danger"
        />
    {/if}
</header>

<style lang="scss">
    header {
        position: sticky;
        top: 0;
        z-index: 5;
        display: flex;
        flex-direction: column;

        #header-main {
            display: grid;
            align-items: center;
            justify-content: center;
            padding: 8px;
            gap: $gap-xsmall;
            grid-template-columns: auto 1fr;
            grid-template-areas: "tabs search";
            z-index: 5;

            @include from($breakpoint-medium) {
                grid-template-columns: 1fr 2fr;
                grid-template-areas: "tabs search";
            }

            #head-logo {
                display: none;
                user-select: none;
                position: relative;
                top: 3px;
                left: -3px;
                width: 91px;
                padding: $gap-xsmall;

                @include from($breakpoint-small) {
                    display: block;
                }
            }
            #head-tabs {
                grid-area: tabs;
                display: inline-flex;
                justify-content: space-between;
                gap: $gap;
            }

            #head-search {
                grid-area: search;
                position: relative;
                display: inline-flex;
                // Let the grid shrink it below the input's intrinsic width on narrow phones.
                min-width: 0;
                width: 400px;
                max-width: 768px;
                flex-direction: row;
                flex: 1;
                align-items: center;
                justify-self: end;
                padding: $gap-small;
                gap: $gap-xsmall;
                background-color: $white;
                border-radius: $radius-full;
                box-shadow: $drop-shadow;
                transition: box-shadow 200ms ease-in;

                // Search only moves the map, so it has no use in the desktop directory view.
                @include from($breakpoint-medium) {
                    &.hidden-desktop {
                        visibility: hidden;
                    }
                }

                label {
                    display: inline-flex;
                    cursor: text;
                }

                &:has(input:focus-visible) {
                    outline: 2px solid $secondary;

                    &:not(.overlay) {
                        box-shadow: $cast-shadow;
                    }
                }

                &:hover:not(.overlay) {
                    box-shadow: $cast-shadow;
                }

                &.overlay {
                    box-shadow: none;
                    border: 1px solid $light-grey;
                }

                input {
                    flex: 1;
                    min-width: 50px;
                    line-height: $text-body;
                    border: none;
                    background-color: $white;

                    &::placeholder {
                        color: $placeholder;
                    }

                    &:focus-visible {
                        outline: none;
                    }
                }

                #search-results {
                    position: absolute;
                    top: calc(100% + $gap-xxsmall);
                    left: 0;
                    right: 0;
                    max-height: 50vh;
                    overflow-y: auto;
                    margin: 0;
                    padding: $gap-xxsmall 0;
                    list-style: none;
                    background-color: $white;
                    border-radius: $radius-small;
                    box-shadow: $cast-shadow;

                    li {
                        padding: $gap-xsmall $gap-small;

                        &[role="option"] {
                            cursor: pointer;

                            &:hover,
                            &[aria-selected="true"] {
                                background-color: $whitesmoke;
                            }
                        }

                        &.status {
                            color: $placeholder;
                        }
                    }
                }
            }

            button {
                display: flex;
                justify-content: center;
                align-items: center;
                gap: $gap-xsmall;
                line-height: 1rem;
                right: $gap;
                padding: $gap;
                background-color: $white;
                border-radius: $radius-full;
                outline-offset: -4px;
                color: $black;
                width: fit-content;
                box-shadow: $drop-shadow;
                border: none;

                &.overlay {
                    box-shadow: none;
                    border: 1px solid $light-grey;
                }

                &.active {
                    background-color: $black;
                    color: $white;
                }

                &:focus-visible {
                    outline: 2px solid $secondary;
                }

                @include from($breakpoint-medium) {
                    &.hidden-desktop {
                        display: none;
                    }
                }
            }
        }

        #header-overlay {
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: 85px 16px 0 16px;
            gap: $gap-xsmall;

            position: fixed;
            background-color: $white;
            top: 0;
            height: 130px;
            width: 100%;
            margin: -16px;

            div {
                display: flex;
                gap: $gap-xsmall;

                button,
                select {
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: $gap-xxsmall;
                    padding: $gap-xxsmall;
                    background-color: $white;
                    border: 1px solid $light-grey;
                    border-radius: $radius-small;
                }
            }
        }
    }
</style>
