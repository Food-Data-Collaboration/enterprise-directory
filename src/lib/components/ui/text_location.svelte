<script lang="ts">
    import { MapPin } from "@lucide/svelte";

    let { location }: { location: string } = $props();
</script>

<p class="location">
    <MapPin />
    <span>{location}</span>
</p>

<style lang="scss">
    p {
        display: flex;
        min-width: 0;
        gap: $gap-xsmall;

        span {
            text-overflow: ellipsis;
            white-space: nowrap;
            overflow: hidden;
        }
    }
</style>
