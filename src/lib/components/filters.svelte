<script lang="ts">
    import { X } from "@lucide/svelte";
    import Dropdown, { type DropdownOption } from "./ui/dropdown.svelte";
    import FilterPanel from "./ui/filter_panel.svelte";
    import { analytics } from "#lib/analytics/index.ts";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";

    const userState = getDirectoryState();
    const categoryOptions: DropdownOption[] = $derived(
        userState.categoryOptions.map((category) => ({
            key: category.id,
            value: category.name,
        })),
    );
    const serviceOptions: DropdownOption[] = $derived(
        userState.serviceOptions.map((service) => ({
            key: service.id,
            value: service.name,
        })),
    );
    let howtobuys: { name: string; value: string }[] = [
        { name: "Veg box / CSA", value: "1" },
        { name: "Farm shop", value: "2" },
        { name: "Farmers' markets", value: "3" },
        { name: "Stocked in shops", value: "4" },
    ];
    let deliveries: { name: string; value: string }[] = [
        { name: "Pick up from farm", value: "1" },
        { name: "Local delivery", value: "2" },
        { name: "Collection points", value: "3" },
        { name: "National delivery", value: "4" },
    ];

    function clearFilters() {
        userState.filters.reset();
        analytics.track("filters_cleared");
    }
</script>

<div id="filters">
    <header>
        <button
            id="close-filters"
            class="btn"
            onclick={() => userState.toggleFilters()}
        >
            <X size="32" />
        </button>
        <h2>Filter producers</h2>
    </header>

    <div id="filter-grid">
        <button id="clear-filters" class="btn" onclick={clearFilters}>
            Clear all
        </button>
        <FilterPanel
            title="Category"
            filtersSelected={userState.filters.categories.length}
        >
            <Dropdown
                options={categoryOptions}
                placeholder="Search for categories"
                variant="pill"
                multiple
                bind:selected={userState.filters.categories}
            />
        </FilterPanel>
        <FilterPanel
            title="Services"
            filtersSelected={userState.filters.services.length}
        >
            <Dropdown
                options={serviceOptions}
                placeholder="Search for services"
                variant="pill"
                multiple
                bind:selected={userState.filters.services}
            />
        </FilterPanel>
        <FilterPanel
            title="How to buy"
            filtersSelected={userState.filters.howtobuy.length}
        >
            <div class="options">
                {#each howtobuys as howtobuy (howtobuy.name)}
                    <label for={howtobuy.name}>
                        <input
                            type="checkbox"
                            id={howtobuy.name}
                            name="howtobuy"
                            value={howtobuy.value}
                            bind:group={userState.filters.howtobuy}
                        />
                        {howtobuy.name}
                    </label>
                {/each}
            </div>
        </FilterPanel>
        <FilterPanel
            title="Delivery & collection"
            filtersSelected={userState.filters.delivery.length}
        >
            <div class="options">
                {#each deliveries as delivery (delivery.name)}
                    <label for={delivery.name}>
                        <input
                            type="checkbox"
                            id={delivery.name}
                            name="delivery"
                            value={delivery.value}
                            bind:group={userState.filters.delivery}
                        />
                        {delivery.name}
                    </label>
                {/each}
            </div>
        </FilterPanel>
    </div>
</div>

<style lang="scss">
    #filters {
        z-index: 10;
        display: flex;
        flex-grow: 1;
        flex-direction: column;
        gap: $gap-large;
        overflow: auto;
        background-color: $black;
        color: $white;
        border-radius: 0;
        box-shadow: $drop-shadow;
        padding: $gap-small;

        @include from($breakpoint-medium) {
            padding: $gap-large;
        }

        h2 {
            font-weight: 500;
            justify-self: center;
        }

        #filter-grid {
            display: grid;
            grid-template-columns: 1fr;
            grid-template-rows: auto auto;
            gap: $gap-small;
        }
    }

    .options {
        display: flex;
        flex-direction: column;
        gap: $gap-xsmall;
        color: $white;
        font-weight: 400;

        label {
            cursor: pointer;

            input[type="checkbox"] {
                cursor: pointer;
            }
        }
    }

    button {
        color: $white;
        background-color: $transparent;
        border: none;

        &#clear-filters {
            text-decoration: underline;
            justify-self: start;
        }
    }

    header {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: $gap;
    }

    label {
        user-select: none;
    }
</style>
