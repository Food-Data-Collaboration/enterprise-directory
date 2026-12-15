<script lang="ts">
    import { Funnel, MapPin } from "@lucide/svelte";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";
    import ButtonTabs from "./ui/button_tabs.svelte";
    import Notification from "./ui/notification.svelte";
    import { analytics } from "#lib/analytics/index.ts";
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import TextEnterpriseCount from "./ui/text_enterprise_count.svelte";
    import Dropdown, { type DropdownOption } from "./ui/dropdown.svelte";
    import LocationSearch from "./location_search.svelte";

    let { height = $bindable(0) }: { height?: number } = $props();

    let showOverlay: boolean = $state(false);
    const userState = getDirectoryState();

    let sort: string[] = $state(["az"]);
    const sortOptions: DropdownOption[] = [
        { key: "az", value: "A-Z" },
        { key: "distance", value: "Distance" },
    ];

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
    <div id="header-main" bind:offsetHeight={height}>
        <div id="head-tabs">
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
            <ButtonTabs />
        </div>
        <div
            id="head-search"
            class:hidden-desktop={!userState.views.desktop.mapVisible}
        >
            <LocationSearch outlined={showOverlay} />
        </div>
    </div>
    {#if showOverlay}
        <div id="header-overlay" transition:fade={{ duration: 200 }}>
            <TextEnterpriseCount suffix="producers" />
            <div>
                <Dropdown
                    variant="compact"
                    searchable={false}
                    label="Sort by"
                    labelHidden
                    options={sortOptions}
                    bind:selected={sort}
                />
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
                min-width: 0;
                width: 100%;
                max-width: 768px;
                justify-self: end;

                @include from($breakpoint-medium) {
                    width: 400px;

                    &.hidden-desktop {
                        visibility: hidden;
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

                button {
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
