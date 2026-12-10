<script lang="ts">
    import type { Snippet } from "svelte";
    import { ArrowRight } from "@lucide/svelte";

    let {
        title,
        summaryStatus,
        children,
    }: {
        title: string;
        summaryStatus?: string;
        children: Snippet;
    } = $props();
</script>

<details>
    <summary>
        <h4>{title}</h4>
        <div>
            <span class="status">{summaryStatus}</span>
            <span class="icon"><ArrowRight /></span>
        </div>
    </summary>
    {@render children()}
</details>

<style lang="scss">
    details {
        display: flex;
        flex-direction: column;
        padding: calc($gap * 1.25) $gap $gap $gap;
        background-color: $light-black;
        border-radius: $radius-small;
        border: 2px solid $transparent;

        summary {
            font-weight: bold;
            cursor: pointer;
            list-style: none;
            display: flex;
            justify-content: space-between;
            align-items: center;
            user-select: none;
            border-radius: $radius-small;

            h4 {
                font-weight: 500;
                line-height: 150%;
                letter-spacing: 0.5px;
            }

            div {
                display: flex;
                flex-direction: row;
                gap: $gap-small;
                color: $medium-gray;
                font-weight: 400;
            }

            .icon {
                transition: transform 200ms ease-in-out;
            }
        }

        &[open] {
            border: 2px solid $primary-mid;
            color: $primary-mid;
            gap: calc($gap * 1.25);

            overflow: visible;

            &::details-content {
                height: auto;
                opacity: 1;
            }

            summary {
                .icon {
                    transform: rotate(90deg);
                }
            }
        }
    }
</style>
