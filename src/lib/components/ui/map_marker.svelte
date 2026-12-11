<script lang="ts">
    let { image, count }: { image?: string; count?: number } = $props();
</script>

<!-- Scaled when selected, hovered or keyboard-focused: the map sets .map-marker-selected /
     .map-marker-hovered on the element this mounts into, which is also the one that takes focus. -->
<span class="pin">
    <svg width="64" height="64" xmlns="http://www.w3.org/2000/svg">
        <g filter="url(#filter0_d_142_10290)">
            <path
                fill-rule="evenodd"
                clip-rule="evenodd"
                d="M30.5 4C44.5833 4 56 15.4167 56 29.5C56 40.2983 49.2881 49.5289 39.8087 53.2475L31.9521 63.9865C31.7883 64.2113 31.5709 64.3948 31.3181 64.5215C31.0653 64.6481 30.7846 64.7143 30.4997 64.7143C30.2149 64.7143 29.9342 64.6481 29.6814 64.5215C29.4286 64.3948 29.2111 64.2113 29.0473 63.9865L21.1905 53.2472C11.7115 49.5284 5 40.298 5 29.5C5 15.4167 16.4167 4 30.5 4Z"
            />
        </g>
    </svg>
    {#if count !== undefined}
        <span class="badge cluster">{count}</span>
    {:else}
        <span class="badge" style:background-image="url({image})"></span>
    {/if}
</span>

<style lang="scss">
    // The enlarged, recoloured pin is the focus indicator; the default ring would sit on its tip.
    :global(:focus-visible:has(> .pin)) {
        outline: none;
    }

    $transition: 250ms cubic-bezier(0.34, 1.56, 0.64, 1);

    .pin {
        position: relative;
        display: block;
        // The pin's tip, so it grows upwards from the point it marks.
        transform-origin: 30.5px 31.5px;
        transition: transform $transition;

        :global(.map-marker-selected) > &,
        :global(.map-marker-hovered) > &,
        :global(:focus-visible) > & {
            transform: scale(1.2);
        }

        @media (prefers-reduced-motion: reduce) {
            transition: none;

            svg {
                transition: none;
            }
        }
    }

    svg {
        transform: translate(0, -33px);
        fill: $black;
        transition: fill 250ms ease-in-out;

        :global(.map-marker-selected) &,
        :global(.map-marker-hovered) &,
        :global(:focus-visible) > .pin & {
            fill: $selected;
        }
    }

    .badge {
        position: absolute;
        top: -23px;
        left: 11px;
        border-radius: 50%;
        width: 39px;
        height: 38px;
        background-position: center center;
        background-size: cover;

        &.cluster {
            display: flex;
            align-items: center;
            justify-content: center;
            background-color: $black;
            color: $white;
            font-weight: 700;
            font-size: 0.875rem;
            cursor: pointer;
        }
    }
</style>
