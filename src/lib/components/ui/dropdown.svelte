<!--
    Searchable select following the WAI-ARIA combobox pattern: focus stays on the text
    input, and the highlighted option is announced through aria-activedescendant.

    Usage:
        <Dropdown label="Services" options={[{ key: "4", value: "Farm tours" }]} multiple bind:selected />

    `selected` always holds option keys as an array, single-select included (at most one).
-->
<script lang="ts" module>
    export type DropdownOption = { key: string; value: string };
</script>

<script lang="ts">
    let {
        options,
        selected = $bindable([]),
        label,
        multiple = false,
        placeholder = "Search…",
    }: {
        options: DropdownOption[];
        selected?: string[];
        label?: string;
        multiple?: boolean;
        placeholder?: string;
    } = $props();

    const id = $props.id();
    const listId = `${id}-list`;
    const optionId = (index: number) => `${id}-option-${index}`;

    let input: HTMLInputElement;
    let list = $state<HTMLUListElement>();
    let query = $state("");
    let open = $state(false);
    let activeIndex = $state(-1);

    const filtered = $derived.by(() => {
        const needle = query.trim().toLocaleLowerCase();
        return needle
            ? options.filter((option) =>
                  option.value.toLocaleLowerCase().includes(needle),
              )
            : options;
    });
    const selectedOptions = $derived(
        selected
            .map((key) => options.find((option) => option.key === key))
            .filter((option) => option !== undefined),
    );

    $effect(() => {
        if (open && activeIndex >= 0)
            list
                ?.querySelector(`#${CSS.escape(optionId(activeIndex))}`)
                ?.scrollIntoView({ block: "nearest" });
    });

    function isSelected(key: string): boolean {
        return selected.includes(key);
    }

    function show() {
        open = true;
        if (activeIndex >= filtered.length) activeIndex = filtered.length - 1;
    }

    function hide() {
        open = false;
        activeIndex = -1;
    }

    function toggle(option: DropdownOption) {
        if (isSelected(option.key)) {
            selected = selected.filter((key) => key !== option.key);
        } else {
            selected = multiple ? [...selected, option.key] : [option.key];
        }
        query = "";
        if (!multiple) hide();
    }

    function remove(option: DropdownOption) {
        selected = selected.filter((key) => key !== option.key);
        input.focus();
    }

    function move(to: number) {
        show();
        if (filtered.length === 0) return;
        activeIndex = (to + filtered.length) % filtered.length;
    }

    function onkeydown(event: KeyboardEvent) {
        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                if (event.altKey) show();
                else move(open ? activeIndex + 1 : Math.max(activeIndex, 0));
                break;
            case "ArrowUp":
                event.preventDefault();
                move(open ? activeIndex - 1 : filtered.length - 1);
                break;
            case "Home":
                if (!open) return;
                event.preventDefault();
                move(0);
                break;
            case "End":
                if (!open) return;
                event.preventDefault();
                move(filtered.length - 1);
                break;
            case "Enter":
                if (!open || activeIndex < 0) return;
                event.preventDefault();
                toggle(filtered[activeIndex]);
                break;
            case "Escape":
                if (open) hide();
                else query = "";
                break;
            case "Backspace":
                if (query === "" && selected.length > 0)
                    selected = selected.slice(0, -1);
                break;
            case "Tab":
                hide();
                break;
        }
    }

    function oninput(event: Event) {
        query = (event.currentTarget as HTMLInputElement).value;
        activeIndex = filtered.length > 0 ? 0 : -1;
        show();
    }

    // Close once focus leaves the whole component, not when it moves to a tag's button.
    function onfocusout(event: FocusEvent) {
        const root = event.currentTarget as HTMLElement;
        if (!root.contains(event.relatedTarget as Node | null)) hide();
    }
</script>

<div class="dropdown" {onfocusout}>
    {#if label}
        <label for={id}>{label}</label>
    {/if}

    <div class="control">
        <input
            bind:this={input}
            {id}
            type="text"
            role="combobox"
            autocomplete="off"
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={open && activeIndex >= 0
                ? optionId(activeIndex)
                : undefined}
            {placeholder}
            value={query}
            {oninput}
            {onkeydown}
            onclick={() => (open ? hide() : show())}
        />

        <ul
            bind:this={list}
            id={listId}
            role="listbox"
            aria-label={label}
            aria-multiselectable={multiple}
            hidden={!open}
        >
            {#each filtered as option, index (option.key)}
                <!-- svelte-ignore a11y_click_events_have_key_events -->
                <li
                    id={optionId(index)}
                    role="option"
                    aria-selected={isSelected(option.key)}
                    class:active={index === activeIndex}
                    onmousedown={(event) => event.preventDefault()}
                    onmousemove={() => (activeIndex = index)}
                    onclick={() => toggle(option)}
                >
                    {option.value}
                </li>
            {:else}
                <li class="empty">No matches</li>
            {/each}
        </ul>
    </div>

    {#if selectedOptions.length > 0}
        <ul class="tags" aria-label="Selected {label}">
            {#each selectedOptions as option (option.key)}
                <li>
                    <button
                        type="button"
                        aria-label="Remove {option.value}"
                        onclick={() => remove(option)}
                    >
                        {option.value} ×
                    </button>
                </li>
            {/each}
        </ul>
    {/if}
</div>

<style lang="scss">
    .control {
        position: relative;
        input {
            width: 100%;
            box-sizing: border-box;
            border: none;
            border-radius: $radius-large;
            color: $black;
            padding: $gap-xsmall $gap-xsmall $gap-xsmall $gap;
            outline-offset: 0;

            ::placeholder {
                color: $placeholder;
            }
        }
    }
    input[aria-expanded="true"] {
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
    }

    [role="listbox"] {
        position: absolute;
        width: calc(100% + 4px);
        top: calc(100% - 2px);
        left: -2px;
        z-index: 10;
        max-height: 15rem;
        overflow-y: auto;
        margin: 0;
        padding: 0;
        list-style: none;
        background: $white;
        color: $black;
        border-bottom-left-radius: $radius-large;
        border-bottom-right-radius: $radius-large;
        border: 2px solid $primary-mid;
        border-top: none;

        &[hidden] {
            display: none;
        }
    }

    [role="option"] {
        padding: 8px 8px 8px 16px;
        cursor: pointer;

        &.active {
            background: $primary-mid;
            color: $white;
        }

        &[aria-selected="true"]::before {
            content: "✓ ";
        }
    }

    .empty {
        padding: 0.25rem 0.5rem;
        color: gray;
    }

    .tags {
        display: flex;
        flex-wrap: wrap;
        gap: $gap-xsmall;
        margin: $gap-xsmall 0;
        list-style: none;
        color: $white;

        li {
            display: inline-flex;
            align-items: center;
            gap: $gap-xsmall;
            padding: $gap-xsmall;
            background-color: $primary;
            border-radius: $radius-small;
            line-height: 100%;
        }

        button {
            border: 0;
            background: none;
            cursor: pointer;
        }
    }
</style>
