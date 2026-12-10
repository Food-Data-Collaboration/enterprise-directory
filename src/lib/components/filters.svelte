<script lang="ts">
    import { X } from "@lucide/svelte";
    import Dropdown, { type DropdownOption } from "./ui/dropdown.svelte";
    import FilterPanel from "./ui/filter_panel.svelte";
    import { analytics } from "$lib/analytics";
    import { getDirectoryState } from "$lib/models/directory_state.svelte";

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
        <div id="head-title">
            <button
                id="close-filters"
                class="btn"
                onclick={() => userState.toggleFilters()}
            >
                <X size="32" />
            </button>
            <h2>Filter producers</h2>
            <button id="clear-filters" class="btn" onclick={clearFilters}>
                Clear all
            </button>
        </div>
    </header>

    <div id="filter-grid">
        <FilterPanel
            title="Category"
            summaryStatus={userState.filters.categories.length + " selected"}
        >
            <Dropdown
                options={categoryOptions}
                placeholder="Search for categories"
                multiple
                bind:selected={userState.filters.categories}
            />
        </FilterPanel>
        <FilterPanel
            title="Services"
            summaryStatus={userState.filters.services.length + " selected"}
        >
            <Dropdown
                options={serviceOptions}
                placeholder="Search for services"
                multiple
                bind:selected={userState.filters.services}
            />
        </FilterPanel>
        <FilterPanel
            title="How to buy"
            summaryStatus={userState.filters.howtobuy.length + " selected"}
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
            summaryStatus={userState.filters.delivery.length + " selected"}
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
        padding: $gap-large;

        h2 {
            font-weight: 500;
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
        }
    }

    header {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        gap: $gap-xsmall;

        #head-title {
            display: inline-flex;
            flex-direction: row;
            justify-content: space-between;

            // #close-filters {
            //     display: block;
            //     @include from($breakpoint-medium) {
            //         display: none;
            //     }
            // }
        }
    }

    label {
        user-select: none;
    }
</style>
