<script lang="ts">
    import { ArrowLeft, Globe, Mail, Phone, Store } from "@lucide/svelte";
    import { resolve } from "$app/paths";
    import Tag from "./ui/tag.svelte";
    import type { Enterprise } from "$lib/models/enterprise";
    import { CLIENT_NAME } from "$app/env/public";
    import Location from "$lib/components/ui/text_location.svelte";
    import Panel from "./ui/panel.svelte";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";

    const userState = getDirectoryState();

    let {
        enterprise,
        onback,
    }: { enterprise: Enterprise; onback?: () => void } = $props();
</script>

<article>
    {#if onback}
        <button
            class="go-back"
            type="button"
            aria-label="Back to directory"
            onclick={onback}
        >
            <ArrowLeft size="28" />
            All {CLIENT_NAME} producers
        </button>
    {:else}
        <a class="go-back" href={resolve(`/`)} aria-label="Back to directory">
            <ArrowLeft size="28" />
            <span>All {CLIENT_NAME} producers</span>
        </a>
    {/if}
    <section>
        <h1>{enterprise.name}</h1>
        {#if !userState.isMobile}
            <Location location={enterprise.addresses[0]?.formatted} />
        {/if}
    </section>
    <img src={enterprise.logoUrl} alt="logo" />

    <div id="gallery">
        {#if enterprise.images[0]}
            <img src={enterprise.images[0]} />
        {:else}
            <div
                style="width:100%; height: 400px; background-color: lightgray;"
            >
                Photos coming soon
            </div>
        {/if}
    </div>

    <div id="enterprise-details">
        {#if userState.isMobile}
            <Location location={enterprise.addresses[0]?.formatted} />
        {/if}
        <div id="categories">
            <div>
                {#each enterprise.categories as tag (tag)}
                    <Tag text={tag} />
                {/each}
            </div>
        </div>
        <p class="description">{enterprise.description}</p>
        <div id="services">
            <h3>Services</h3>
            <div>
                {#each enterprise.services as service (service)}
                    <Tag text={service.name} />
                {/each}
            </div>
        </div>
        <div id="certifications">
            <h3>Certifications</h3>
            <div>
                {#each enterprise.categories as tag (tag)}
                    <span
                        style="background-color:gray; width: 70px; height: 70px;"
                    ></span>
                {/each}
            </div>
        </div>
    </div>

    <div id="how-to-buy" style="grid-area: buy">
        <h2>How to buy</h2>
        <section class="contact">
            <Panel title="Website" customIcon={Globe}>
                <a rel="external" href={enterprise.website}
                    >{enterprise.website}</a
                >
            </Panel>

            <Panel title="Email us" customIcon={Mail}>
                <a href="mailto:{enterprise.email}">{enterprise.email}</a>
            </Panel>

            <Panel title="Phone" customIcon={Phone}>
                <a href="tel:{enterprise.phone}">{enterprise.phone}</a>
            </Panel>
        </section>

        <section class="places">
            {#each enterprise.places as place (place.id)}
                <Panel title={place.name} customIcon={Store}>
                    {#each place.saleSessions as saleSession (saleSession.id)}
                        <p>{saleSession.start}</p>
                        <p>{saleSession.end}</p>
                    {/each}
                </Panel>
            {/each}
        </section>
    </div>

    <div id="delivery-collection" style="grid-area: deliver">
        <h2>Delivery and Collection</h2>
        <section>
            <Panel title="Website" customIcon={Globe}>
                <a rel="external" href={enterprise.website}
                    >{enterprise.website}</a
                >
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
        position: fixed;
        flex-direction: column;
        inset: 0;
        z-index: 10;
        background-color: $white;
        padding: $gap;
        gap: $gap-large;
        max-width: 1440px;
        margin: 0 auto;
        overflow: auto;
        display: grid;
        grid-template-columns: 50px 1fr 50px;
        grid-template-rows: min-content min-content min-content min-content min-content;
        grid-template-areas:
            "back title logo"
            "photo photo photo"
            "details details details"
            "buy buy buy"
            "deliver deliver deliver";

        @include from($breakpoint-medium) {
            grid-template-columns: 50px 1fr 1fr 50px;
            grid-template-areas:
                "back back back ."
                "logo title title title"
                "photo photo details details"
                "buy buy buy buy"
                "deliver deliver deliver deliver";
        }

        .go-back {
            display: inline-flex;
            gap: $gap-xsmall;
            align-self: center;
            grid-area: back;
            color: $black;

            span {
                display: none;

                @include from($breakpoint-medium) {
                    display: block;
                }
            }
        }
        section {
            grid-area: title;
            display: flex;
            flex-direction: column;
            justify-content: start;
            align-self: center;
            gap: $gap-xsmall;

            h1 {
                text-align: center;

                @include from($breakpoint-medium) {
                    text-align: left;
                    align-self: left;
                }
            }

            .location {
                display: none;
                @include from($breakpoint-medium) {
                    display: block;
                }
            }
        }

        img {
            grid-area: logo;
            align-self: center;
        }
    }

    #gallery {
        grid-area: photo;

        div {
            border-radius: $radius-small;
            display: flex;
            align-items: center;
            justify-content: center;
        }
    }

    #enterprise-details {
        grid-area: details;
        display: flex;
        flex-direction: column;
        gap: $gap;

        #categories {
            display: flex;
            gap: $gap;
            flex-direction: column;
            div {
                display: flex;
                gap: $gap-xsmall;
            }
        }
        #services {
            display: flex;
            gap: $gap;
            flex-direction: column;
            div {
                display: flex;
                gap: $gap-xsmall;
            }
        }
        #certifications {
            display: flex;
            gap: $gap;
            flex-direction: column;

            div {
                display: flex;
                gap: $gap-xsmall;
            }
        }
    }

    #how-to-buy {
        grid-area: buy;
        display: flex;
        gap: $gap;
        flex-direction: column;

        h2 {
            text-align: left;
            align-self: flex-start;
        }

        section {
            display: grid;
            gap: $gap;
            grid-template-columns: 1fr;
            width: 100%;

            @include from($breakpoint-medium) {
                grid-template-columns: 1fr 1fr 1fr;
            }

            a {
                color: $link;
            }
        }
    }
    #delivery-collection {
        grid-area: deliver;
        display: flex;
        gap: $gap;
        flex-direction: column;

        h2 {
            text-align: left;
            align-self: flex-start;
        }
        section {
            display: grid;
            gap: $gap;
            grid-template-columns: 1fr;
            width: 100%;

            @include from($breakpoint-medium) {
                grid-template-columns: 1fr 1fr 1fr;
            }

            a {
                color: $link;
            }
        }
    }
</style>
