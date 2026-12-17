<script lang="ts">
    import { ChevronLeft, ChevronRight } from "@lucide/svelte";
    import { analytics } from "#lib/analytics/index.ts";

    let { images, alt = "Photo" }: { images: string[]; alt?: string } = $props();

    let track: HTMLDivElement | undefined = $state();
    let currentIndex = $state(0);
    let settledIndex = 0;
    // Swipes are tracked when the scroll settles; scrolls we started are tracked by their button.
    let scrollingFromControl = false;

    $effect(() => {
        void images;
        track?.scrollTo({ left: 0, behavior: "instant" });
        currentIndex = settledIndex = 0;
    });

    function scrollToSlide(index: number, direction: "next" | "previous" | "selected") {
        if (!track) return;
        scrollingFromControl = true;
        track.scrollTo({ left: index * track.clientWidth });
        analytics.track("enterprise_gallery_navigated", { direction });
    }

    const nextSlide = () => scrollToSlide((currentIndex + 1) % images.length, "next");
    const prevSlide = () => scrollToSlide((currentIndex - 1 + images.length) % images.length, "previous");

    function handleScroll() {
        if (track) currentIndex = Math.round(track.scrollLeft / track.clientWidth);
    }

    function handleScrollEnd() {
        if (!scrollingFromControl && currentIndex !== settledIndex)
            analytics.track("enterprise_gallery_navigated", { direction: "swipe" });
        scrollingFromControl = false;
        settledIndex = currentIndex;
    }
</script>

<div class="carousel" role="region" aria-roledescription="carousel" aria-label={alt}>
    <div
        class="track"
        bind:this={track}
        onscroll={handleScroll}
        onscrollend={handleScrollEnd}
    >
        {#each images as image, i (i)}
            <img
                class="slide"
                src={image}
                alt="{alt} {i + 1} of {images.length}"
                loading={i === 0 ? "eager" : "lazy"}
                draggable="false"
            />
        {/each}
    </div>

    {#if images.length > 1}
        <button class="nav-btn prev" onclick={prevSlide} aria-label="Previous slide">
            <ChevronLeft />
        </button>
        <button class="nav-btn next" onclick={nextSlide} aria-label="Next slide">
            <ChevronRight />
        </button>

        <div class="indicators">
            {#each images as _, i (i)}
                <button
                    class="dot"
                    class:active={i === currentIndex}
                    onclick={() => scrollToSlide(i, "selected")}
                    aria-label="Go to slide {i + 1}"
                    aria-current={i === currentIndex}
                ></button>
            {/each}
        </div>
    {/if}
</div>

<style lang="scss">
    .carousel {
        position: relative;
        width: 100%;
        max-width: 600px;
        height: 400px;
        margin: auto;
        overflow: hidden;
        border-radius: 8px;
        background-color: $black;
    }

    .track {
        display: flex;
        width: 100%;
        height: 100%;
        overflow-x: auto;
        scroll-snap-type: x mandatory;
        scroll-behavior: smooth;
        overscroll-behavior-x: contain;
        touch-action: pan-x pan-y;
        scrollbar-width: none;

        &::-webkit-scrollbar {
            display: none;
        }

        @media (prefers-reduced-motion: reduce) {
            scroll-behavior: auto;
        }
    }

    .slide {
        flex: 0 0 100%;
        width: 100%;
        height: 100%;
        object-fit: cover;
        scroll-snap-align: center;
        // A fast flick moves one slide rather than several.
        scroll-snap-stop: always;
        user-select: none;
    }

    .nav-btn {
        position: absolute;
        top: 50%;
        transform: translateY(-50%);
        min-height: 44px;
        background: rgba(0, 0, 0, 0.5);
        color: $white;
        border: none;
        padding: 12px 16px;
        cursor: pointer;
        user-select: none;
        transition: background 0.2s;
        z-index: 10;

        &:hover {
            background: rgba(0, 0, 0, 0.8);
        }

        // Swiping and the dots cover touch-only devices.
        @media (hover: none) {
            display: none;
        }
    }

    .prev {
        left: 0;
        border-radius: 0 4px 4px 0;
    }

    .next {
        right: 0;
        border-radius: 4px 0 0 4px;
    }

    .indicators {
        position: absolute;
        bottom: 8px;
        left: 50%;
        transform: translateX(-50%);
        display: flex;
        z-index: 10;
    }

    // The button is a 24px touch target; the visible dot is drawn inside it.
    .dot {
        width: 24px;
        height: 24px;
        padding: 0;
        border: none;
        background: none;
        cursor: pointer;

        &::before {
            content: "";
            display: block;
            width: 12px;
            height: 12px;
            margin: auto;
            border-radius: 50%;
            background: rgba(255, 255, 255, 0.5);
            transition: background 0.2s;
        }

        &.active::before,
        &:hover::before {
            background-color: $white;
        }
    }
</style>
