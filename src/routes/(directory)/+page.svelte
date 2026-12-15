<script lang="ts">
    import { onMount } from "svelte";
    import { pushState } from "$app/navigation";
    import { page } from "$app/state";
    import DirectoryLayout from "#lib/components/directory_layout.svelte";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";

    const userState = getDirectoryState();

    // Shallow routing gives the open filters or profile a history entry, so back closes them.
    let close: (() => void) | null = null;
    $effect(() => {
        if (!page.state.sidebar) close?.();
    });

    onMount(() =>
        userState.useHistory({
            push: () => pushState("", { sidebar: true }),
            back: () => history.back(),
            onPop(onClose) {
                close = onClose;
                return () => (close = null);
            },
        }),
    );
</script>

<svelte:head>
    <title>Enterprise Directory</title>
    <meta
        name="description"
        content="Explore enterprises on the DFC Standard, on a map or as a list."
    />
</svelte:head>

<DirectoryLayout />
