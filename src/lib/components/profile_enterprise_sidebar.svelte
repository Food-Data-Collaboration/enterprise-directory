<script lang="ts">
    import { ArrowLeft, Globe, Mail, Phone, Store } from "@lucide/svelte";
    import Tag from "./ui/tag.svelte";
    import Panel from "./ui/panel.svelte";
    import HoursWeek from "./ui/hours_week.svelte";
    import Location from "#lib/components/ui/text_location.svelte";
    import type { Enterprise } from "#lib/models/enterprise.ts";
    import Carousel from "./ui/carousel.svelte";

    let { enterprise, onback }: { enterprise: Enterprise; onback: () => void } =
        $props();
</script>

<article>
    <header>
        <button
            class="go-back"
            type="button"
            aria-label="Back to visible producers"
            onclick={onback}
        >
            <ArrowLeft size="28" />
        </button>
        <h2>{enterprise.name}</h2>
    </header>
    <div id="gallery">
        {#if enterprise.images.length > 0}
            <Carousel
                images={enterprise.images}
                alt="{enterprise.name} photo"
            />
        {:else}
            <div class="placeholder">Photos coming soon</div>
        {/if}
    </div>

    <div id="enterprise-details">
        <Location location={enterprise.addresses[0]?.formatted} />

        {#if enterprise.categories.length > 0}
            <div class="tags">
                {#each enterprise.categories as tag (tag)}
                    <Tag>{tag}</Tag>
                {/each}
            </div>
        {/if}
        {#if enterprise.description}
            <p class="description">{enterprise.description}</p>
        {/if}
        {#if enterprise.services.length}
            <div class="group">
                <h3>Services</h3>
                <div class="tags">
                    {#each enterprise.services as service (service)}
                        <Tag>{service.name}</Tag>
                    {/each}
                </div>
            </div>
        {/if}
    </div>

    <div id="how-to-buy">
        <h3>How to buy</h3>
        <section>
            <Panel title="Website" customIcon={Globe}>
                <a rel="external" href={enterprise.website}>
                    {enterprise.website}
                </a>
            </Panel>
            <Panel title="Email us" customIcon={Mail}>
                <a href="mailto:{enterprise.email}">{enterprise.email}</a>
            </Panel>
            <Panel title="Phone" customIcon={Phone}>
                <a href="tel:{enterprise.phone}">{enterprise.phone}</a>
            </Panel>
            {#each enterprise.schedules as schedule (schedule.place.id)}
                <Panel title={schedule.place.name} customIcon={Store}>
                    <HoursWeek {schedule} />
                </Panel>
            {/each}
        </section>
    </div>

    <div id="delivery-collection">
        <h3>Delivery and Collection</h3>
        <section>
            <Panel title="Website" customIcon={Globe}>
                <a rel="external" href={enterprise.website}>
                    {enterprise.website}
                </a>
            </Panel>
            <Panel title="Email us" customIcon={Mail}>
                <a href="mailto:{enterprise.email}">{enterprise.email}</a>
            </Panel>
            <Panel title="Phone" customIcon={Phone}>
                <a href="tel:{enterprise.phone}">{enterprise.phone}</a>
            </Panel>
        </section>
    </div>
</article>

<style lang="scss">
    article {
        display: grid;
        gap: $gap;
        grid-template-columns: 40px 1fr;
        grid-template-areas:
            "head head"
            "photo photo"
            "details details"
            "buy buy"
            "deliver deliver";
        padding: $gap-small;

        @include from($breakpoint-medium) {
            padding: $gap-large;
        }

        header {
            position: sticky;
            top: 0;
            display: flex;
            gap: $gap;
            grid-area: head;
            background-color: $white;
            padding: 24px 0 12px 0;
            z-index: 5;
        }
    }

    .go-back {
        grid-area: back;
        align-self: center;
        display: inline-flex;
        padding: 0;
        border: none;
        background: $transparent;
        color: $black;
        cursor: pointer;
    }

    h1 {
        grid-area: title;
        align-self: center;
        text-align: center;
        overflow-wrap: anywhere;
    }

    .logo {
        grid-area: logo;
        align-self: center;
        width: 100%;
    }

    #gallery {
        grid-area: photo;
        z-index: 1;

        img {
            width: 100%;
            border-radius: $radius-small;
        }

        .placeholder {
            display: flex;
            align-items: center;
            justify-content: center;
            height: 220px;
            border-radius: $radius-small;
            background-color: $light-grey;
        }
    }

    #enterprise-details {
        grid-area: details;
        display: flex;
        flex-direction: column;
        gap: $gap;

        .group {
            display: flex;
            flex-direction: column;
            gap: $gap;
        }

        .tags {
            display: flex;
            flex-wrap: wrap;
            gap: $gap-xsmall;
        }
    }

    #how-to-buy,
    #delivery-collection {
        display: flex;
        flex-direction: column;
        gap: $gap;

        h3 {
            text-align: left;
            align-self: flex-start;
        }

        section {
            display: grid;
            grid-template-columns: 1fr;
            gap: $gap;
        }

        a {
            color: $link;
            overflow-wrap: anywhere;
        }
    }

    #how-to-buy {
        grid-area: buy;
    }

    #delivery-collection {
        grid-area: deliver;
    }
</style>
