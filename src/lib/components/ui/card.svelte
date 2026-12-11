<script lang="ts">
    import { type Snippet } from "svelte";
    import type { ResolvedPathname } from "$app/types";
    import type { HoverSource } from "$lib/models/hover";
    import {
        profileAttributes,
        type ProfileRef,
    } from "$lib/models/profile_link";

    let {
        title,
        image,
        link,
        profile,
        landscape,
        hovered = false,
        onhoverchange,
        analyticsCallback,
        children,
    }: {
        title: string;
        image?: string;
        link?: ResolvedPathname;
        profile?: ProfileRef;
        landscape?: boolean;
        /** Shown hovered, e.g. while its map marker is. */
        hovered?: boolean;
        /** A mouse moved onto or off the card, or keyboard focus (focus-visible) entered or left it. */
        onhoverchange?: (source: HoverSource, active: boolean) => void;
        analyticsCallback: () => void;
        children: Snippet;
    } = $props();

    function onpointerenter(event: PointerEvent) {
        // Mouse only: a tap's emulated hover would never end.
        if (event.pointerType === "mouse") onhoverchange?.("pointer", true);
    }

    function onpointerleave() {
        onhoverchange?.("pointer", false);
    }

    function onfocusin(event: FocusEvent) {
        // Keyboard focus only, not the focus a mouse click leaves behind.
        if ((event.target as Element).matches(":focus-visible"))
            onhoverchange?.("focus", true);
    }

    function onfocusout(event: FocusEvent) {
        const root = event.currentTarget as Element;
        if (!root.contains(event.relatedTarget as Node | null))
            onhoverchange?.("focus", false);
    }
</script>

<div
    class:landscape
    class:hovered
    class="card"
    {onpointerenter}
    {onpointerleave}
    {onfocusin}
    {onfocusout}
    role="presentation"
>
    <div class="card-image">
        <img src={image} alt={title + " marketing image"} />
    </div>
    <section>
        {#if link}
            <a
                href={link}
                {...profileAttributes(profile)}
                onclick={() => analyticsCallback()}
            >
                <h2 {title}>{title}</h2>
            </a>
        {:else}
            <h2>{title}</h2>
        {/if}

        {@render children()}
    </section>
</div>

<style lang="scss">
    .card {
        display: flex;
        flex-direction: column;
        position: relative;
        border-radius: $radius-small;
        background-color: $white;
        box-shadow: $drop-shadow;
        user-select: none;
        transform: scale(1);
        z-index: 40;
        overflow: hidden;
        transition:
            box-shadow 200ms ease-in,
            transform 200ms ease-in;

        &:hover,
        &.hovered,
        &:focus-within {
            box-shadow: $cast-shadow;
            transform: scale(1.01);
        }

        &:focus-within {
            outline: 2px solid $secondary;
        }

        &.landscape {
            flex-direction: row;
            min-height: 150px;
            gap: $gap;

            .card-image {
                width: 50%;
            }
            section {
                width: 50%;
                padding: $gap $gap $gap 0;
            }
        }

        .card-image {
            width: 100%;
            aspect-ratio: 16 / 9;
            overflow: hidden;
            border-top-left-radius: $radius-small;
            border-top-right-radius: $radius-small;
            background-color: $light-grey;

            img {
                width: 100%;
                height: 100%;
                object-fit: cover;
                object-position: center;
                transition: transform 0.3s ease;
            }
        }

        section {
            display: flex;
            flex-direction: column;
            padding: $gap;
            gap: $gap-xsmall;

            a {
                text-decoration: none;
                color: $black;

                &:focus-visible {
                    outline: none;
                }

                &::after {
                    content: "";
                    position: absolute;
                    inset: 0;
                    z-index: 1;
                    cursor: pointer;
                }

                h2 {
                    background: $transparent;
                    text-align: left;
                    border: none;
                    padding: 0;
                    margin: 0;
                    overflow: hidden;
                    text-wrap: nowrap;
                    text-overflow: ellipsis;
                    line-height: 120%;
                }
            }
        }
    }
</style>
