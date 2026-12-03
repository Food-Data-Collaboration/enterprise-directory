<script lang="ts">
    import { type Snippet } from "svelte";
    import type { ResolvedPathname } from "$app/types";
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
        analyticsCallback,
        children,
    }: {
        title: string;
        image?: string;
        link?: ResolvedPathname;
        profile?: ProfileRef;
        landscape?: boolean;
        analyticsCallback: () => void;
        children: Snippet;
    } = $props();

    const defaultImage = "";
</script>

<div class:landscape class="card">
    <!-- {#if image} -->
    <div class="card-image">
        <img src={image ?? defaultImage} alt={title + " marketing image"} />
    </div>
    <!-- {/if} -->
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
        align-self: start;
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
