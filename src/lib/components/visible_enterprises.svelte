<script lang="ts">
    import { flip } from "svelte/animate";
    import { fade } from "svelte/transition";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";
    import CardEnterprise from "./ui/card_enterprise.svelte";

    const userState = getDirectoryState();
</script>

<ul class="visible-enterprises">
    {#each userState.visibleEnterprises as enterprise (enterprise.id)}
        <li
            in:fade={{ duration: 150 }}
            out:fade={{ duration: 100 }}
            animate:flip={{ duration: 200 }}
        >
            <CardEnterprise {enterprise} />
        </li>
    {/each}
</ul>

<style lang="scss">
    .visible-enterprises {
        display: flex;
        flex-direction: column;
        gap: $gap;
        margin: 0;
        padding: 0;
        list-style: none;

        li {
            display: flex;
            flex-direction: column;
        }
    }
</style>
