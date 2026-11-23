<script lang="ts">
    let { text }: { text: string } = $props();
</script>

<span>{text}</span>

<style lang="scss">
    span {
        background-color: $whitesmoke;
        border: 1px solid $black;
        border-radius: 8px;
        padding: $gap-xsmall;
        color: $black;
        line-height: $text-body;
        user-select: none;
    }
</style>
