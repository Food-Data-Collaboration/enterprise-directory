<script lang="ts">
    import { MapPin } from "@lucide/svelte";

    let { location }: { location: string } = $props();
</script>

<p class="location">
    <MapPin />
    {location}
</p>

<style lang="scss">
    p {
        display: inline-flex;
        gap: $gap-xxsmall;
    }
</style>
