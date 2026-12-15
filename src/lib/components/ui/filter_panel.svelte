<script lang="ts">
    import type { Snippet } from "svelte";
    import { ArrowRight } from "@lucide/svelte";
    import { prefersReducedMotion } from "#lib/map/marker_motion.ts";

    let {
        title,
        filtersSelected,
        children,
    }: {
        title: string;
        filtersSelected: number;
        children: Snippet;
    } = $props();

    const OPEN_MS = 250;
    const CLOSE_MS = 200;
    const EASING = "cubic-bezier(0.2, 0, 0, 1)";

    let details: HTMLDetailsElement;
    let content: HTMLDivElement;
    let animation: Animation | null = null;
    /** Clips the content while it slides, so it can overflow (e.g. a dropdown list) once open. */
    let animating = $state(false);
    /** Still [open] while sliding shut, but styled as closed from the start. */
    let closing = $state(false);

    function settle(open: boolean) {
        details.open = open;
        animation = null;
        animating = false;
        closing = false;
    }

    /** Slides the content open or shut, fading it, instead of the native jump. */
    function onclick(event: MouseEvent) {
        event.preventDefault();
        const opening = !details.open || closing;
        if (prefersReducedMotion()) {
            animation?.cancel();
            return settle(opening);
        }

        // From the current height and opacity, so reversing mid-slide doesn't snap.
        const startHeight = details.open
            ? content.getBoundingClientRect().height
            : 0;
        const startOpacity = details.open
            ? Number(getComputedStyle(content).opacity)
            : 0;
        animation?.cancel();

        details.open = true;
        animating = true;
        closing = !opening;
        const endHeight = opening ? content.scrollHeight : 0;

        const current = content.animate(
            opening
                ? [
                      { height: `${startHeight}px`, opacity: startOpacity },
                      // The panel makes room first, then the content fades in.
                      { opacity: startOpacity, offset: 0.25 },
                      { height: `${endHeight}px`, opacity: 1 },
                  ]
                : [
                      { height: `${startHeight}px`, opacity: startOpacity },
                      { opacity: 0, offset: 0.6 },
                      { height: "0px", opacity: 0 },
                  ],
            { duration: opening ? OPEN_MS : CLOSE_MS, easing: EASING },
        );
        animation = current;
        current.onfinish = () => {
            if (animation === current) settle(opening);
        };
    }
</script>

<details bind:this={details} class:closing class:animating>
    <summary {onclick}>
        <h4>{title}</h4>
        <div>
            {#if filtersSelected > 0}
                <span class="status">{filtersSelected} selected</span>
            {/if}
            <span class="icon"><ArrowRight /></span>
        </div>
    </summary>
    <div class="content" bind:this={content}>
        <div class="inner">
            {@render children()}
        </div>
    </div>
</details>

<style lang="scss">
    details {
        display: flex;
        flex-direction: column;
        padding: calc($gap * 1.25) $gap $gap $gap;
        background-color: $light-black;
        border-radius: $radius-small;
        border: 2px solid $transparent;
        transition:
            border-color 200ms ease-in-out,
            color 200ms ease-in-out;

        summary {
            font-weight: bold;
            cursor: pointer;
            list-style: none;
            display: flex;
            justify-content: space-between;
            align-items: center;
            user-select: none;
            border-radius: $radius-small;

            h4 {
                font-weight: 500;
                line-height: 150%;
                letter-spacing: 0.5px;
            }

            div {
                display: flex;
                flex-direction: row;
                gap: $gap-small;
                color: $medium-gray;
                font-weight: 400;
            }

            .icon {
                transition: transform 200ms ease-in-out;
            }
        }

        &[open]:not(.closing) {
            border-color: $primary-mid;
            color: $primary-mid;

            summary .icon {
                transform: rotate(90deg);
            }
        }

        @media (prefers-reduced-motion: reduce) {
            &,
            summary .icon {
                transition: none;
            }
        }
    }

    // Inside the sliding box, so the gap below the summary opens and closes with it.
    .inner {
        padding-top: calc($gap * 1.25);
    }

    .animating .content {
        overflow: hidden;
    }
</style>
