<script lang="ts">
    import { flip } from "svelte/animate";
    import { scale } from "svelte/transition";
    import { cubicOut } from "svelte/easing";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";
    import CardEnterprise from "./ui/card_enterprise.svelte";

    const userState = getDirectoryState();
</script>

<article>
    <h3>
        {userState.visibleEnterprises.length}
        producer{#if userState.visibleEnterprises.length > 1}s{/if}
        within map area
    </h3>
    <ul class="visible-enterprises">
        {#each userState.visibleEnterprises as enterprise (enterprise.id)}
            <li
                in:scale={{ start: 0.45, duration: 250, easing: cubicOut }}
                out:scale={{ start: 0.45, duration: 150 }}
                animate:flip={{ duration: 200 }}
            >
                <CardEnterprise {enterprise} />
            </li>
        {/each}
        {#if userState.visibleEnterprises.length == 0}
            <li
                in:scale={{ start: 0.45, duration: 250, easing: cubicOut }}
                out:scale={{ start: 0.45, duration: 150 }}
            >
                No producers in this part of the map. Zoom out or search
                somewhere else.
            </li>
        {/if}
    </ul>
</article>

<style lang="scss">
    article {
        padding: $gap;
    }
    h3 {
        display: flex;
        justify-content: center;
    }

    .visible-enterprises {
        display: flex;
        flex-direction: column;
        gap: $gap;
        margin: calc(3 * $gap) 0;
        padding: 0;
        list-style: none;

        li {
            display: flex;
            flex-direction: column;
        }
    }
</style>
