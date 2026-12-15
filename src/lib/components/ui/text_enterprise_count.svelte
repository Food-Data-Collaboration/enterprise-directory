<script lang="ts">
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";

    let { defaultText, suffix }: { defaultText?: string; suffix?: string } =
        $props();

    const userState = getDirectoryState();
    const useDefault: boolean = $derived(
        defaultText != null &&
            userState.enterprises.length ===
                userState.matchedEnterprises.length,
    );
    const enterpriseCount = $derived(
        useDefault ? defaultText : userState.matchedEnterprises.length,
    );
</script>

{enterpriseCount}
{suffix}

<style lang="scss">
</style>
