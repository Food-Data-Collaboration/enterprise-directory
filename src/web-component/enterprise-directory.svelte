<!--
    customElement is enabled in vite.web-component.config.ts, not svelte.config.js: the
    app must not compile with it, or its CSS stops being extractable and first paint
    arrives unstyled. svelte-check reads svelte.config.js and so cannot see that it is
    switched on for this build — package.json silences the resulting warning.
-->
<svelte:options
    customElement={{
        tag: "enterprise-directory",
        shadow: "open",
        props: {
            displayMode: { attribute: "display-mode", type: "String" },
            displayModeMobile: {
                attribute: "display-mode-mobile",
                type: "String",
            },
        },
    }}
/>

<script lang="ts">
    import {
        DirectoryState,
        setDirectoryState,
    } from "#lib/models/directory_state.svelte.ts";
    import { onMount } from "svelte";
    import DirectoryLayout from "#lib/components/directory_layout.svelte";
    import Profile from "#lib/components/profile_enterprise.svelte";
    import ProfileProduct from "#lib/components/profile_product.svelte";
    import { profileFromClick } from "#lib/models/profile_link.ts";
    import { browserSidebarHistory } from "#lib/models/sidebar_history.ts";
    import { installFont, shadowStyles } from "./styles.web-component";
    import { enterpriseSource } from "#lib/data/index.ts";

    let {
        displayMode,
        displayModeMobile,
    }: { displayMode?: string | null; displayModeMobile?: string | null } =
        $props();

    const userState = setDirectoryState(new DirectoryState());

    $effect(() => {
        userState.configureDisplay(displayMode, displayModeMobile);
    });

    let layout: HTMLDivElement;

    // Profile links route in the app; here they open the profile over the component.
    function openProfile(event: MouseEvent) {
        // Already handled, e.g. the layout opened it in the sidebar.
        if (event.defaultPrevented) return;
        const profile = profileFromClick(event);
        if (!profile) return;

        if (profile.kind === "enterprise") {
            const enterprise = userState.enterprises.find(
                (candidate) => candidate.profileId === profile.id,
            );
            if (!enterprise) return;
            event.preventDefault();
            userState.selectEnterprise(enterprise);
        } else {
            const product = userState.products.find(
                (candidate) => candidate.profileId === profile.id,
            );
            if (!product) return;
            event.preventDefault();
            userState.selectedProduct = product;
        }
    }

    onMount(() => {
        installFont();

        userState.init(
            enterpriseSource.fetchDirectory(),
            enterpriseSource.cachedDirectory?.() ?? null,
        );

        const host = (layout.getRootNode() as ShadowRoot).host;
        const stopObserving = userState.observeContainer(host);
        const stopHistory = userState.useHistory(browserSidebarHistory());

        layout.addEventListener("click", openProfile);
        return () => {
            stopObserving();
            stopHistory();
            layout.removeEventListener("click", openProfile);
        };
    });
</script>

<!-- eslint-disable-next-line svelte/no-at-html-tags -- build-time CSS, not user input -->
{@html `<style>${shadowStyles}</style>`}

<div id="layout" bind:this={layout}>
    <!-- With a sidebar, the selected enterprise shows there instead. -->
    {#if userState.selectedEnterprise && !userState.hasSidebar}
        <Profile
            enterprise={userState.selectedEnterprise}
            onback={() => userState.closeSidebar()}
        />
    {/if}
    <!-- After the enterprise overlay, so a product opened from it stacks on top. -->
    {#if userState.selectedProduct}
        <ProfileProduct
            product={userState.selectedProduct}
            onback={() => (userState.selectedProduct = null)}
        />
    {/if}
    <DirectoryLayout />
</div>

<style lang="scss">
    :host {
        display: block;
        contain: paint;
        container: enterprise-directory / inline-size;
        height: 100%;
        box-sizing: border-box;
    }

    #layout {
        position: relative;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
        height: 100%;
    }
</style>
