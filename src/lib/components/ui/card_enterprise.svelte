<script lang="ts">
    import type { Enterprise } from "#lib/models/enterprise.ts";
    import { resolve } from "$app/paths";
    import Card from "#lib/components/ui/card.svelte";
    import Tag from "#lib/components/ui/tag.svelte";
    import { analytics } from "#lib/analytics/index.ts";
    import Location from "#lib/components/ui/text_location.svelte";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";
    import type { HoverSource } from "#lib/models/hover.ts";

    let { enterprise }: { enterprise: Enterprise } = $props();

    // Linked with the enterprise's map marker: hovering either shows both hovered.
    const userState = getDirectoryState();
    const hovered = $derived(userState.hoveredEnterpriseId === enterprise.id);

    function onhoverchange(source: HoverSource, active: boolean) {
        userState.hover(source, enterprise.id, active);
    }

    // Removed from under the pointer or focus (e.g. the list updated), so no leave will come.
    $effect(() => () => {
        userState.hover("pointer", enterprise.id, false);
        userState.hover("focus", enterprise.id, false);
    });
</script>

<Card
    title={enterprise.name}
    image={enterprise.promoImage}
    link={resolve("/enterprises/[id]", { id: enterprise.profileId })}
    profile={{ kind: "enterprise", id: enterprise.profileId }}
    {hovered}
    {onhoverchange}
    analyticsCallback={() =>
        analytics.track("enterprise_card_clicked", {
            enterpriseId: enterprise.id,
            action: "Open enterprise profile",
        })}
>
    <Location location={enterprise.addresses[0]?.formatted} />
    <div id="tags">
        {#each enterprise.categories as tag (tag)}
            <Tag class="primary">{tag}</Tag>
        {/each}
    </div>
    <p class="card-description">{enterprise.description}</p>
</Card>

<style lang="scss">
    p {
        &.card-description {
            display: -webkit-box;
            -webkit-box-orient: vertical;
            font-size: $text-body-small;
            line-clamp: 2;
            -webkit-line-clamp: 2;
            overflow: hidden;
            height: 42px;
        }
    }

    #tags {
        display: inline-flex;
        gap: $gap-xsmall;
        margin-top: $gap-xsmall;
        flex-wrap: nowrap;
        contain: inline-size;
    }
</style>
