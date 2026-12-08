<script lang="ts">
    /** Milliseconds before it pops in, to stagger several pins. */
    let { delay = 0 }: { delay?: number } = $props();
</script>

<svg
    style:animation-delay="{delay}ms"
    width="24"
    height="29"
    viewBox="5 4 51 61"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
>
    <path
        class="pin"
        d="M30.5 4C44.5833 4 56 15.4167 56 29.5C56 40.2983 49.2881 49.5289 39.8087 53.2475L31.9521 63.9865C31.7883 64.2113 31.5709 64.3948 31.3181 64.5215C31.0653 64.6481 30.7846 64.7143 30.4997 64.7143C30.2149 64.7143 29.9342 64.6481 29.6814 64.5215C29.4286 64.3948 29.2111 64.2113 29.0473 63.9865L21.1905 53.2472C11.7115 49.5284 5 40.298 5 29.5C5 15.4167 16.4167 4 30.5 4Z"
    />
    <circle class="dot" cx="30.5" cy="29.5" r="10" />
</svg>

<style lang="scss">
    // MapLibre positions the marker element with transform, so the svg inside animates.
    svg {
        display: block;
        filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.25));
        transform-origin: 50% 100%;
        // The overshooting curve gives the spring.
        animation: pop-in 450ms cubic-bezier(0.34, 1.56, 0.64, 1) both;

        @media (prefers-reduced-motion: reduce) {
            animation: none;
        }
    }

    @keyframes pop-in {
        from {
            transform: scale(0);
            opacity: 0;
        }
        to {
            transform: scale(1);
            opacity: 1;
        }
    }

    .pin {
        fill: $secondary;
    }

    .dot {
        fill: $white;
    }
</style>
