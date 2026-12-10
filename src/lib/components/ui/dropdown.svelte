<script lang="ts" module>
    export type DropdownOption<T = unknown> = {
        key: string;
        value: string;
        data?: T;
    };
</script>

<script lang="ts" generics="T">
    import type { Snippet } from "svelte";
    import { ChevronDown } from "@lucide/svelte";
    import { SvelteMap } from "svelte/reactivity";

    let {
        options = [],
        search,
        selected = $bindable([]),
        multiple = false,
        searchable = true,
        label,
        labelHidden = false,
        placeholder = "Search…",
        minQueryLength = 2,
        debounceMs = 300,
        messages = {},
        variant = "field",
        outlined = false,
        chips = "below",
        icon,
        onchange,
    }: {
        options?: DropdownOption<T>[];
        search?: (
            query: string,
            signal: AbortSignal,
        ) => Promise<DropdownOption<T>[]>;
        selected?: string[];
        multiple?: boolean;
        searchable?: boolean;
        label?: string;
        labelHidden?: boolean;
        placeholder?: string;
        minQueryLength?: number;
        debounceMs?: number;
        messages?: { loading?: string; empty?: string; error?: string };
        variant?: "field" | "pill" | "compact";
        outlined?: boolean;
        chips?: "below" | "inline";
        icon?: Snippet;
        onchange?: (selected: DropdownOption<T>[]) => void;
    } = $props();

    const id = $props.id();
    const listId = `${id}-list`;
    const optionId = (index: number) => `${id}-option-${index}`;

    let input: HTMLInputElement;
    let list = $state<HTMLUListElement>();
    let query = $state("");
    let open = $state(false);
    let activeIndex = $state(-1);
    let results: DropdownOption<T>[] = $state.raw([]);
    let status: "idle" | "loading" | "empty" | "error" = $state("idle");
    let pending: AbortController | null = null;
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;

    const picked = new SvelteMap<string, DropdownOption<T>>();

    const filtered = $derived.by(() => {
        if (search) return results;
        const needle = searchable ? query.trim().toLocaleLowerCase() : "";
        return needle
            ? options.filter((option) =>
                  option.value.toLocaleLowerCase().includes(needle),
              )
            : options;
    });
    const selectedOptions = $derived(
        selected
            .map(
                (key) =>
                    options.find((option) => option.key === key) ??
                    results.find((option) => option.key === key) ??
                    picked.get(key),
            )
            .filter((option) => option !== undefined),
    );
    const showChips = $derived(searchable && selectedOptions.length > 0);
    const statusMessage = $derived.by(() => {
        if (!search) return filtered.length ? null : "No matches";
        if (status === "loading" && results.length === 0)
            return messages.loading ?? "Searching…";
        if (status === "empty") return messages.empty ?? "No matches";
        if (status === "error")
            return messages.error ?? "Search is unavailable right now";
        return null;
    });
    // Async lists have nothing to show until a search has run.
    const listOpen = $derived(
        open && (!search || results.length > 0 || status !== "idle"),
    );

    $effect(() => {
        if (listOpen && activeIndex >= 0)
            list
                ?.querySelector(`#${CSS.escape(optionId(activeIndex))}`)
                ?.scrollIntoView({ block: "nearest" });
    });

    $effect(() => () => {
        clearTimeout(debounceTimer);
        pending?.abort();
    });

    function isSelected(key: string): boolean {
        return selected.includes(key);
    }

    function setSelected(keys: string[]) {
        selected = keys;
        onchange?.(selectedOptions);
    }

    function show() {
        open = true;
        if (activeIndex >= filtered.length) activeIndex = filtered.length - 1;
    }

    function hide() {
        open = false;
        activeIndex = -1;
    }

    function resetSearch() {
        clearTimeout(debounceTimer);
        pending?.abort();
        results = [];
        status = "idle";
    }

    async function runSearch() {
        clearTimeout(debounceTimer);
        if (!search) return;
        const text = query.trim();
        if (text.length < minQueryLength) return resetSearch();

        pending?.abort();
        const controller = (pending = new AbortController());
        status = "loading";
        activeIndex = -1;
        show();

        try {
            const found = await search(text, controller.signal);
            if (controller.signal.aborted) return;
            results = found;
            status = found.length ? "idle" : "empty";
        } catch {
            if (controller.signal.aborted) return;
            results = [];
            status = "error";
        }
    }

    function toggle(option: DropdownOption<T>) {
        picked.set(option.key, option);
        if (isSelected(option.key)) {
            // A plain select always keeps a value.
            if (searchable)
                setSelected(selected.filter((key) => key !== option.key));
        } else {
            setSelected(multiple ? [...selected, option.key] : [option.key]);
        }
        query = "";
        if (search) resetSearch();
        if (!multiple) hide();
    }

    function remove(option: DropdownOption<T>) {
        setSelected(selected.filter((key) => key !== option.key));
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
            case " ":
                if (searchable) return;
                event.preventDefault();
                if (open && activeIndex >= 0) toggle(filtered[activeIndex]);
                else move(Math.max(selectedIndex(), 0));
                break;
            case "Enter":
                if (open && activeIndex >= 0) {
                    event.preventDefault();
                    toggle(filtered[activeIndex]);
                } else if (search && query.trim()) {
                    // Pick the top result, or search now if there are none yet.
                    event.preventDefault();
                    if (results.length && status === "idle") toggle(results[0]);
                    else void runSearch();
                } else if (!searchable) {
                    event.preventDefault();
                    move(Math.max(selectedIndex(), 0));
                }
                break;
            case "Escape":
                if (open) hide();
                else query = "";
                break;
            case "Backspace":
                if (searchable && query === "" && selected.length > 0)
                    setSelected(selected.slice(0, -1));
                break;
            case "Tab":
                hide();
                break;
        }
    }

    function selectedIndex(): number {
        return filtered.findIndex((option) => isSelected(option.key));
    }

    function oninput(event: Event) {
        query = (event.currentTarget as HTMLInputElement).value;
        if (search) {
            clearTimeout(debounceTimer);
            if (query.trim().length < minQueryLength) {
                resetSearch();
                return;
            }
            debounceTimer = setTimeout(runSearch, debounceMs);
            show();
            return;
        }
        activeIndex = filtered.length > 0 ? 0 : -1;
        show();
    }

    function onclick() {
        if (open) return hide();
        show();
        if (!searchable) activeIndex = selectedIndex();
    }

    function onfocusout(event: FocusEvent) {
        const root = event.currentTarget as HTMLElement;
        if (!root.contains(event.relatedTarget as Node | null)) hide();
    }
</script>

{#snippet tag(option: DropdownOption<T>)}
    <li>
        <button
            type="button"
            aria-label="Remove {option.value}"
            onclick={() => remove(option)}
        >
            {option.value} ×
        </button>
    </li>
{/snippet}

<div
    class="dropdown {variant}"
    class:outlined
    class:expanded={listOpen}
    {onfocusout}
>
    {#if label}
        <label for={id} class:visually-hidden={labelHidden}>{label}</label>
    {/if}

    <div class="control">
        {#if icon}
            <label for={id} class="icon" aria-hidden="true">
                {@render icon()}
            </label>
        {/if}

        {#if chips === "inline" && showChips}
            <ul class="tags inline" aria-label="Selected {label}">
                {#each selectedOptions as option (option.key)}
                    {@render tag(option)}
                {/each}
            </ul>
        {/if}

        <input
            bind:this={input}
            {id}
            type="text"
            role="combobox"
            autocomplete="off"
            readonly={!searchable}
            aria-expanded={listOpen}
            aria-controls={listId}
            aria-autocomplete={searchable ? "list" : "none"}
            aria-activedescendant={listOpen && activeIndex >= 0
                ? optionId(activeIndex)
                : undefined}
            placeholder={chips === "inline" && showChips ? "" : placeholder}
            value={searchable ? query : (selectedOptions[0]?.value ?? "")}
            {oninput}
            {onkeydown}
            {onclick}
        />

        {#if !searchable}
            <span class="chevron" aria-hidden="true">
                <ChevronDown size="16" />
            </span>
        {/if}

        <ul
            bind:this={list}
            id={listId}
            role="listbox"
            aria-label={label}
            aria-multiselectable={multiple}
            hidden={!listOpen}
        >
            {#if statusMessage}
                <li class="empty" role="presentation">{statusMessage}</li>
            {/if}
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
            {/each}
        </ul>
    </div>

    {#if chips === "below" && showChips}
        <ul class="tags" aria-label="Selected {label}">
            {#each selectedOptions as option (option.key)}
                {@render tag(option)}
            {/each}
        </ul>
    {/if}
</div>

<style lang="scss">
    .visually-hidden {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
    }

    .control {
        position: relative;
        display: flex;
        align-items: center;
        gap: $gap-xsmall;
        background: $white;
        border-radius: $radius-large;

        input {
            flex: 1;
            min-width: 50px;
            width: 100%;
            box-sizing: border-box;
            border: none;
            border-radius: $radius-large;
            background: $white;
            color: $black;
            padding: $gap-xsmall $gap-xsmall $gap-xsmall $gap;
            outline-offset: 0;

            &::placeholder {
                color: $placeholder;
            }

            &[readonly] {
                cursor: pointer;
            }
        }
    }

    .expanded .control,
    .expanded .control input {
        border-bottom-left-radius: 0;
        border-bottom-right-radius: 0;
    }

    .icon {
        display: inline-flex;
        cursor: text;
    }

    .chevron {
        display: inline-flex;
        position: absolute;
        right: $gap-xsmall;
        pointer-events: none;
        color: $black;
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
        padding: 8px 8px 8px 16px;
        color: $placeholder;
    }

    .tags {
        display: flex;
        flex-wrap: wrap;
        gap: $gap-xsmall;
        margin: $gap-xsmall 0;
        padding: 0;
        list-style: none;
        color: $white;

        &.inline {
            flex-wrap: nowrap;
            margin: 0;
            min-width: 0;
        }

        li {
            display: inline-flex;
            align-items: center;
            gap: $gap-xsmall;
            padding: $gap-xsmall;
            min-width: 0;
            background-color: $primary;
            border-radius: $radius-small;
            line-height: 100%;
        }

        button {
            border: 0;
            background: none;
            color: inherit;
            cursor: pointer;
            overflow: hidden;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
    }

    .pill {
        .control {
            padding: $gap-small $gap-small $gap-small $gap;
            border-radius: $radius-full;
            box-shadow: $drop-shadow;
            transition: box-shadow 200ms ease-in;

            input {
                padding: 0;
                line-height: $text-body;

                &::placeholder {
                    font-size: 1rem;
                }

                &:focus-visible {
                    outline: none;
                }
            }

            &:hover,
            &:has(input:focus-visible) {
                box-shadow: $cast-shadow;
            }
        }

        &.expanded .control {
            border-radius: $radius-large $radius-large 0 0;
        }

        &.outlined .control {
            box-shadow: none;
            outline: 1px solid $light-grey;
        }

        [role="listbox"] {
            width: 100%;
            left: 0;
            top: 100%;
            max-height: 50vh;
            border: none;
            box-shadow: $cast-shadow;
            clip-path: inset(0 -20px -20px -20px);
        }
    }

    .compact {
        .control {
            border: 1px solid $light-grey;
            border-radius: $radius-small;

            input {
                width: 7rem;
                padding: $gap-xxsmall calc($gap-xxsmall + 20px) $gap-xxsmall
                    $gap-xxsmall;
                border-radius: $radius-small;
            }
        }

        [role="listbox"] {
            width: calc(100% + 2px);
            left: -1px;
            top: 100%;
            border: 1px solid $light-grey;
            border-top: none;
            border-bottom-left-radius: $radius-small;
            border-bottom-right-radius: $radius-small;
        }

        [role="option"] {
            padding: $gap-xxsmall $gap-xsmall;
        }
    }
</style>
