<!-- Each pattern in words with its times, e.g. "Every second Saturday of the month": for sporadic things like markets. -->
<script lang="ts">
    import { recurrenceHours, type Schedule } from "#lib/models/opening_hours.ts";

    let { schedule }: { schedule: Schedule } = $props();

    const rows = $derived(recurrenceHours(schedule));
</script>

{#if rows.length > 0}
    <ul>
        {#each rows as [pattern, time] (pattern)}
            <li>
                <span class="pattern">{pattern}</span>
                <span class="time">{time}</span>
            </li>
        {/each}
    </ul>
{/if}

<style lang="scss">
    ul {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: $gap-xsmall;
    }

    li {
        display: flex;
        flex-direction: column;
    }

    .pattern {
        font-weight: 600;
    }

    .time {
        color: $light-black;
    }
</style>
