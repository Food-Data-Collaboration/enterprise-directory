<script lang="ts">
    import { onMount } from "svelte";
    import { fade } from "svelte/transition";
    import Filters from "./filters.svelte";
    import Map from "./map.svelte";
    import Directory from "./directory.svelte";
    import Header from "./header.svelte";
    import EnterpriseResults from "./enterprise_results.svelte";
    import ProfileEnterpriseSidebar from "./profile_enterprise_sidebar.svelte";
    import { profileFromClick } from "#lib/models/profile_link.ts";
    import type { Responsive } from "#lib/models/display_mode.ts";
    import type { Enterprise } from "#lib/models/enterprise.ts";
    import { containerTransform } from "#lib/motion/container_transform.ts";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";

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

    let headerHeight = $state(0);

    let sidebarScroll: HTMLDivElement | undefined = $state();
    let profileLayer: HTMLDivElement | undefined = $state();
    const profileOpen = $derived(
        userState.sidebarView === "profile" &&
            userState.selectedEnterprise !== null,
    );

    // Switching profiles while one is open: the old one fades out where it's scrolled to, then
    // the new one fades in from the top.
    const PROFILE_FADE_OUT_MS = 150;
    const PROFILE_FADE_IN_MS = 200;
    function scrollProfileToTop() {
        if (profileLayer) profileLayer.scrollTop = 0;
    }

    /** The enterprise's result card, if it's on screen in the sidebar list: the morph's origin. */
    function cardFor(enterprise: Enterprise): Element | null {
        if (!sidebarScroll) return null;
        const card = sidebarScroll
            .querySelector(
                `a[data-profile-id="${CSS.escape(enterprise.profileId)}"]`,
            )
            ?.closest(".card");
        if (!card) return null;
        const rect = card.getBoundingClientRect();
        const view = sidebarScroll.getBoundingClientRect();
        const onScreen =
            rect.bottom > view.top &&
            rect.top < view.bottom &&
            rect.height > 0;
        return onScreen ? card : null;
    }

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
            <div class="sidebar-panel">
                <!-- The list stays mounted under an open profile, keeping its scroll for Back. -->
                <div
                    class="sidebar-scroll"
                    bind:this={sidebarScroll}
                    inert={profileOpen}
                >
                    {#if userState.sidebarView === "filters"}
                        <Filters />
                    {:else}
                        <EnterpriseResults />
                    {/if}
                </div>
                {#if profileOpen && userState.selectedEnterprise}
                    {@const enterprise = userState.selectedEnterprise}
                    <div
                        class="profile-layer"
                        bind:this={profileLayer}
                        transition:containerTransform={{
                            origin: cardFor(enterprise),
                        }}
                    >
                        {#key enterprise.id}
                            <div
                                class="profile-content"
                                in:fade={{
                                    duration: PROFILE_FADE_IN_MS,
                                    delay: PROFILE_FADE_OUT_MS,
                                }}
                                out:fade={{ duration: PROFILE_FADE_OUT_MS }}
                                onoutroend={scrollProfileToTop}
                            >
                                <ProfileEnterpriseSidebar
                                    {enterprise}
                                    onback={() => userState.closeSidebar()}
                                />
                            </div>
                        {/key}
                    </div>
                {/if}
            </div>
        </aside>
    {/if}
    <main
        style:--ed-header-height={headerHeight
            ? `${headerHeight}px`
            : undefined}
    >
        <Header bind:height={headerHeight} />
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
        display: grid;
        // Mobile: the sidebar is a fixed overlay and takes no cell.
        grid-template-columns: minmax(0, 1fr);
        flex-grow: 1;
        // The hidden sidebar slides out of its 0-width column; never let it scroll the page.
        //overflow-x: clip;

        @include web-app {
            min-height: 100dvh;
        }

        @include web-component {
            min-height: 0;
            grid-template-rows: minmax(0, 1fr);
        }

        @include from($breakpoint-medium) {
            // Desktop: collapse the sidebar by shrinking its column to 0.
            grid-template-columns: 0 minmax(0, 1fr);
            transition: grid-template-columns 200ms ease-in-out;

            &.sidebar-open-desktop {
                --ed-sidebar-offset: #{$sidebar-width-large};
                grid-template-columns: $sidebar-width-large minmax(0, 1fr);
            }
        }
    }

    main {
        position: relative;
        // Keep the header's z-index scoped here, so the mobile filter overlay covers it.
        isolation: isolate;
        // Always the last column, whether or not the sidebar exists or is in flow.
        grid-column: -2 / -1;
        display: flex;
        flex-direction: column;
        gap: $gap;
        min-width: 0;

        @include web-component {
            min-height: 0;
            overflow-y: auto;
        }

        section {
            display: flex;
            position: absolute;
            inset: 0;
            // display: grid;
            // flex-grow: 1;
            // min-width: 0;
            // // Mobile: slide up under the header so the map sits behind it. Top only — a
            // // negative bottom margin would let the section grow past the viewport.
            // margin: calc(($gap * -2) - 48px) calc($gap * -1) 0;

            // @include from($breakpoint-medium) {
            //     margin: 0 calc(-1 * $gap);
            // }

            // hr {
            //     display: block;
            //     background-color: $light-grey;
            //     width: 75px;
            //     height: 5px;
            //     margin: 0 auto;
            //     border: none;

            //     @include from($breakpoint-medium) {
            //         display: none;
            //     }
            // }

            // @include web-component {
            //     min-height: 0;
            //     grid-template-rows: minmax(0, 1fr);
            // }

            // > :global(*) {
            //     grid-area: 1 / 1;
            // }

            @include responsive-class(stacked) {
                display: grid;
                grid-template-rows: var(--ed-map-height, 80dvh) auto;
                position: relative;
                row-gap: $gap;
                margin-top: -80px;

                > :global(*) {
                    grid-area: auto;
                }
            }
        }
    }

    .sidebar-panel {
        z-index: 10;
        position: relative;
        display: flex;
        flex-grow: 1;
        flex-direction: column;
        overflow: hidden;
        width: calc($sidebar-width-large + $gap);
        background-color: $white;
        box-shadow: $cast-shadow;
    }

    .sidebar-scroll {
        // Contain the cards' z-index so the profile layer covers them.
        isolation: isolate;
        display: flex;
        flex-grow: 1;
        flex-direction: column;
        min-height: 0;
        overflow: auto;
    }

    .profile-layer {
        position: absolute;
        inset: 0;
        z-index: 1;
        // One cell, so a profile fading out and the next fading in overlap rather than stack.
        display: grid;
        grid-template: auto / minmax(0, 1fr);
        align-content: start;
        overflow: auto;
        background-color: $white;
    }

    .profile-content {
        grid-area: 1 / 1;
        min-width: 0;
        opacity: var(--ct-content-opacity, 1);
    }

    aside {
        position: fixed;
        display: flex;
        inset: 0;
        z-index: 5;
        background-color: $transparent;
        width: 100%;
        transition: transform 200ms ease-in-out;
        content-visibility: visible;

        @include web-component {
            z-index: 3;
        }

        @include from($breakpoint-medium) {
            grid-column: 1;
            grid-row: 1;
            position: sticky;
            top: 0;
            align-self: start;
            width: calc($sidebar-width-large);
            height: 100dvh;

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

        // Desktop: its column shrinks to 0 (see .directory-layout); slide it out alongside.
        // Its own width never changes.
        @include from($breakpoint-medium) {
            &.hide-desktop {
                transform: translateX(-100%);
            }
        }
    }
</style>
