<script lang="ts">
    import type { Snippet } from "svelte";
    import { ArrowRight } from "@lucide/svelte";

    let {
        title,
        children,
    }: {
        title: string;
        children: Snippet;
    } = $props();
</script>

<details>
    <summary>
        <p>{title}</p>
        <div>
            <span><ArrowRight /></span>
        </div>
    </summary>
    {@render children()}
</details>

<style lang="scss">
    details {
        display: flex;
        flex-direction: column;
        gap: 0;
        background-color: $light-black;
        border-radius: $radius-small;

        summary {
            font-weight: bold;
            cursor: pointer;
            list-style: none;
            display: flex;
            justify-content: space-between;
            align-items: center;
            padding: $gap;
            line-height: 24px;
            letter-spacing: 0.5px;
            user-select: none;
            border-radius: $radius-small;

            p {
                font-weight: 400;
            }

            div {
                display: flex;
                flex-direction: column;
                color: $medium-gray;
                font-weight: 400;
            }
        }

        &[open] {
            border: 2px solid $primary-mid;
            color: $primary-mid;
            gap: $gap-xsmall;

            overflow: visible;

            &::details-content {
                height: auto;
                opacity: 1;
                padding: 0 $gap $gap $gap;
            }

            summary span {
                transform: rotate(90deg);
            }
        }
    }
</style>
