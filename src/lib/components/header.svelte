<script lang="ts">
    import { Funnel, MapPin, Search } from "@lucide/svelte";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";
    import ButtonTabs from "./ui/button_tabs.svelte";
    import Notification from "./ui/notification.svelte";
    import { analytics } from "$lib/analytics";
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import TextEnterpriseCount from "./ui/text_enterprise_count.svelte";

    let showOverlay: boolean = $state(false);
    const userState = getDirectoryState();

    function toggleFilters() {
        userState.showFilters = !userState.showFilters;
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
        <label id="head-search" for="search" class:overlay={showOverlay}>
            <Search size="24" />
            <input
                id="search"
                type="text"
                placeholder="Search for a location"
            />
        </label>
    </div>
    {#if showOverlay}
        <div id="header-overlay" transition:fade={{ duration: 200 }}>
            <TextEnterpriseCount suffix="producers" />
            <div>
                <select><option>A-Z</option><option>Distance</option></select>
                <button
                    onclick={() =>
                        window.scrollTo({ top: 0, behavior: "smooth" })}
                    ><MapPin size="18" /> Map view</button
                >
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
        top: 16px;
        z-index: 5;
        display: flex;
        flex-direction: column;

        #header-main {
            display: grid;
            align-items: center;
            justify-content: center;
            gap: $gap-xsmall;
            grid-template-columns: auto 1fr;
            grid-template-areas: "tabs search";
            z-index: 5;

            @include from($breakpoint-medium) {
                grid-template-columns: 1fr 2fr 1fr;
                grid-template-areas: ". tabs search";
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
                justify-content: center;
                gap: $gap;
            }

            #head-search {
                grid-area: search;
                position: relative;
                display: inline-flex;
                flex-direction: row;
                flex: 1;
                align-items: center;
                max-width: 768px;
                cursor: text;
                padding: $gap-small;
                gap: $gap-xsmall;
                background-color: $white;
                border-radius: $radius-full;
                box-shadow: $drop-shadow;
                transition: box-shadow 200ms ease-in;

                &:has(input[type="text"]:focus-visible) {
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

                input[type="text"] {
                    flex: 1;
                    min-width: 50px;
                    line-height: $text-body;
                    border: none;
                    background-color: $white;

                    &::placeholder {
                        color: $placeholder-grey;
                    }

                    &:focus-visible {
                        outline: none;
                    }
                }
            }

            button {
                display: flex;
                justify-content: center;
                align-items: center;
                gap: $gap-xxsmall;
                right: $gap;
                padding: $gap-small;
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
