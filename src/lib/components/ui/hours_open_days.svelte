<!-- Only the days with hours: concise, for things like pick-up times. -->
<script lang="ts">
    import { openDays, type Schedule } from "#lib/models/opening_hours.ts";

    let { schedule }: { schedule: Schedule } = $props();

    const rows = $derived(openDays(schedule));
</script>

{#if rows.length > 0}
    <dl>
        {#each rows as [day, time] (day)}
            <dt>{day}</dt>
            <dd>{time}</dd>
        {/each}
    </dl>
{/if}

<style lang="scss">
    dl {
        display: grid;
        grid-template-columns: max-content 1fr;
        gap: 0.5rem 1.5rem; /* row-gap column-gap */
        margin: 0;
    }

    dt {
        font-weight: bold;
    }

    dd {
        margin: 0;
        text-align: end;
    }
</style>
