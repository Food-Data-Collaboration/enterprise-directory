<script lang="ts">
    let { text, className }: { text: string; className?: string } = $props();
</script>

<span class={className}>{text}</span>

<style lang="scss">
    span {
        background-color: $whitesmoke;
        border: 1px solid $black;
        border-radius: 8px;
        padding: $gap-xsmall;
        color: $black;
        line-height: $text-body;
        user-select: none;

        &.primary {
            color: $white;
            background-color: $primary;
            border: none;
        }
    }
</style>
