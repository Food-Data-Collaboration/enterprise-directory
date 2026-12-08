<script lang="ts">
    import { onMount } from "svelte";
    import Filters from "./filters.svelte";
    import Map from "./map.svelte";
    import Directory from "./directory.svelte";
    import Header from "./header.svelte";
    import VisibleEnterprises from "./visible_enterprises.svelte";
    import ProfileEnterpriseSidebar from "./profile_enterprise_sidebar.svelte";
    import { profileFromClick } from "$lib/models/profile_link";
    import type { Responsive } from "$lib/models/display_mode";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";

    const userState = getDirectoryState();
    const { desktop, mobile } = $derived(userState.views);

    let mounted = $state(false);
    onMount(() => (mounted = true));

    const either = (pick: (view: typeof desktop) => boolean) =>
        mounted ? pick(userState.current) : pick(desktop) || pick(mobile);

    // With a sidebar, enterprise card links open the profile there instead of navigating.
    function openInSidebar(event: MouseEvent) {
        if (!userState.hasSidebar) return;
        const profile = profileFromClick(event);
        if (profile?.kind !== "enterprise") return;
        const enterprise = userState.enterprises.find(
            (candidate) => candidate.profileId === profile.id,
        );
        if (!enterprise) return;
        event.preventDefault();
        userState.selectEnterprise(enterprise);
    }

    let sidebarPanel: HTMLDivElement | undefined = $state();
    $effect(() => {
        if (userState.selectedEnterprise && sidebarPanel)
            sidebarPanel.scrollTop = 0;
    });

    const both = <T,>(pick: (view: typeof desktop) => T): Responsive<T> => ({
        desktop: pick(desktop),
        mobile: pick(mobile),
    });
</script>

<!-- Delegates clicks on the profile links inside; keyboard activation of a link fires click too. -->
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div
    class="directory-layout"
    class:sidebar-open-desktop={userState.sidebarOpen}
    onclick={openInSidebar}
>
    {#if userState.hasSidebar}
        <aside
            class:hide-mobile={!userState.showFilters &&
                !userState.selectedEnterprise}
            class:hide-desktop={!userState.sidebarOpen}
        >
            {#if userState.sidebarView === "filters"}
                <Filters />
            {:else}
                <div class="sidebar-panel" bind:this={sidebarPanel}>
                    {#if userState.sidebarView === "profile" && userState.selectedEnterprise}
                        <ProfileEnterpriseSidebar
                            enterprise={userState.selectedEnterprise}
                            onback={() => userState.closeSidebar()}
                        />
                    {:else}
                        <VisibleEnterprises />
                    {/if}
                </div>
            {/if}
        </aside>
    {/if}
    <main>
        <Header />
        <section
            class:stacked-desktop={desktop.mode === "stacked"}
            class:stacked-mobile={mobile.mode === "stacked"}
        >
            {#if either((view) => view.showMap)}
                <Map
                    hidden={both((view) => !view.mapVisible)}
                    stacked={both((view) => view.mode === "stacked")}
                />
            {/if}
            <hr />
            {#if either((view) => view.showDirectory)}
                <Directory hidden={both((view) => !view.directoryVisible)} />
            {/if}
        </section>
    </main>
</div>

<style lang="scss">
    // Sidebar | content. The sidebar runs edge to edge (top, bottom, left); the header and
    // map/directory share the column beside it.
    .directory-layout {
        // Fixed-position children (the map) inset themselves by this on desktop.
        --ed-sidebar-offset: 0px;
        position: relative;
        display: flex;
        flex-direction: row;
        flex-grow: 1;

        @include web-app {
            min-height: 100vh;
        }

        @include web-component {
            min-height: 0;
        }

        @include from($breakpoint-medium) {
            &.sidebar-open-desktop {
                --ed-sidebar-offset: #{$sidebar-width-large};
            }
        }
    }

    main {
        position: relative;
        // Keep the header's z-index scoped here, so the mobile filter overlay covers it.
        isolation: isolate;
        display: flex;
        flex: 1;
        flex-direction: column;
        gap: $gap;
        min-width: 0;
        padding: $gap;

        @include web-component {
            min-height: 0;
            overflow-y: auto;
        }

        section {
            display: grid;
            flex-grow: 1;
            min-width: 0;
            // Mobile: slide up under the header so the map sits behind it. Top only — a
            // negative bottom margin would let the section grow past the viewport.
            margin: calc(($gap * -2) - 48px) calc($gap * -1) 0;

            @include from($breakpoint-medium) {
                margin: 0 calc(-1 * $gap);
            }

            hr {
                display: block;
                background-color: $light-grey;
                width: 75px;
                height: 5px;
                margin: 0 auto;
                border: none;

                @include from($breakpoint-medium) {
                    display: none;
                }
            }

            @include web-component {
                min-height: 0;
                grid-template-rows: minmax(0, 1fr);
            }

            > :global(*) {
                grid-area: 1 / 1;
            }

            @include responsive-class(stacked) {
                grid-template-rows: var(--ed-map-height, 80vh) auto;
                row-gap: $gap;

                > :global(*) {
                    grid-area: auto;
                }
            }
        }
    }

    .sidebar-panel {
        z-index: 10;
        display: flex;
        flex-grow: 1;
        flex-direction: column;
        overflow: auto;
        padding: 24px;
        width: calc($sidebar-width-large + $gap);
        background-color: $white;
        box-shadow: $drop-shadow;
    }

    aside {
        position: fixed;
        display: flex;
        flex-shrink: 0;
        inset: 0;
        z-index: 5;
        background-color: $transparent;
        width: 100%;
        // Only animate the slide. Animating size (the old `all`) let the in-flow desktop
        // sidebar lag behind window resizes and stretch the page, causing scrollbars.
        transition:
            transform 200ms ease-in-out,
            margin-left 200ms ease-in-out;
        content-visibility: visible;

        @include web-component {
            z-index: 3;
        }

        @include from($breakpoint-medium) {
            position: sticky;
            top: 0;
            align-self: flex-start;
            width: calc($sidebar-width-large);
            height: 100vh;

            @include web-component {
                position: relative;
                align-self: stretch;
                height: auto;
            }
        }

        @include responsive-class(hide) {
            content-visibility: hidden;
        }

        // Mobile: a fixed overlay, slid off-screen.
        @include until($breakpoint-medium) {
            &.hide-mobile {
                transform: translateX(-100vw);

                @include web-component {
                    transform: translateX(-100cqw);
                }
            }
        }

        // Desktop: in flow, so pull it out of the row with a margin; its width never changes.
        @include from($breakpoint-medium) {
            &.hide-desktop {
                margin-left: -$sidebar-width-large;
            }
        }
    }
</style>
