<!-- All seven days from Monday, with "Closed" spelled out: explicit, for shop hours. -->
<script lang="ts">
    import { CLOSED, weekHours, type Schedule } from "#lib/models/opening_hours.ts";

    let { schedule }: { schedule: Schedule } = $props();

    const rows = $derived(weekHours(schedule));
</script>

<dl>
    {#each rows as [day, time] (day)}
        <div class:closed={time === CLOSED}>
            <dt>{day}</dt>
            <dd>{time}</dd>
        </div>
    {/each}
</dl>

<style lang="scss">
    dl {
        display: grid;
        grid-template-columns: max-content 1fr;
        gap: 0.5rem 1.5rem; /* row-gap column-gap */
        margin: 0;
    }

    div {
        display: contents;
    }

    dt {
        font-weight: bold;
    }

    dd {
        margin: 0;
        text-align: end;
    }

    .closed {
        color: $medium-gray;
    }
</style>
