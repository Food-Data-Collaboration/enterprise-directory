<script lang="ts">
    import { flip } from "svelte/animate";
    import { scale } from "svelte/transition";
    import { cubicOut } from "svelte/easing";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";
    import CardEnterprise from "./ui/card_enterprise.svelte";

    const userState = getDirectoryState();
    const count = $derived(userState.results.length);
    const noun = $derived(count === 1 ? "producer" : "producers");
</script>

<article>
    <h3>
        {#if userState.resultsScope === "matched"}
            {count} {noun} match your filters
        {:else}
            {count} {noun} within map area
        {/if}
    </h3>
    {#if userState.resultsScope === "matched"}
        <p class="scope-note">None are in this part of the map.</p>
    {/if}
    <ul class="enterprise-results">
        {#each userState.results as enterprise (enterprise.id)}
            <li
                in:scale={{ start: 0.45, duration: 250, easing: cubicOut }}
                out:scale={{ start: 0.45, duration: 150 }}
                animate:flip={{ duration: 200 }}
            >
                <CardEnterprise {enterprise} />
            </li>
        {/each}
        {#if count === 0}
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
        padding: $gap-large;
    }
    h3 {
        display: flex;
        justify-content: center;
    }

    .scope-note {
        margin: 0;
        text-align: center;
        opacity: 0.7;
    }

    .enterprise-results {
        display: flex;
        flex-direction: column;
        gap: $gap-large;
        margin: $gap-large 0 0 0;
        padding: 0;
        list-style: none;

        li {
            display: flex;
            flex-direction: column;
        }
    }
</style>
