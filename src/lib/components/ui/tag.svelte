<script lang="ts">
    import type { Snippet } from "svelte";

    let {
        class: className,
        children,
    }: {
        class?: string;
        children: Snippet;
    } = $props();
</script>

<span class={[className]}> {@render children()}</span>

<style lang="scss">
    span {
        background-color: $whitesmoke;
        border: 1px solid $black;
        border-radius: $radius-small;
        padding: $gap-xsmall;
        color: $black;
        line-height: $text-body;
        user-select: none;
    }
</style>
