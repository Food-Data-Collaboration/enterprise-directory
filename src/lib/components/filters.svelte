<script lang="ts">
    import { ArrowRight, X } from "@lucide/svelte";
    import ButtonCheckbox from "./ui/button_checkbox.svelte";
    import Dropdown, { type DropdownOption } from "./ui/dropdown.svelte";
    import { analytics } from "$lib/analytics";

    import { getDirectoryState } from "$lib/models/directory_state.svelte";
    const userState = getDirectoryState();

    let categories: { name: string; value: string }[] = [
        { name: "Fruit & Veg", value: "1" },
        { name: "Meat", value: "2" },
    ];
    const serviceOptions: DropdownOption[] = $derived(
        userState.serviceOptions.map((service) => ({
            key: service.id,
            value: service.name,
        })),
    );
    let howtobuys: { name: string; value: string }[] = [
        { name: "Fruit & Veg", value: "1" },
        { name: "Meat", value: "2" },
    ];
    let deliveries: { name: string; value: string }[] = [
        { name: "Fruit & Veg", value: "1" },
        { name: "Meat", value: "2" },
    ];
    let certifications: { name: string; value: string }[] = [
        { name: "Fruit & Veg", value: "1" },
        { name: "Meat", value: "2" },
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
                onclick={() => (userState.showFilters = !userState.showFilters)}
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
        <details id="categories">
            <summary>
                <p>Category</p>
                <div>
                    {#if userState.filters.categories.length > 0}
                        {userState.filters.categories.length} selected
                    {/if}
                    <span><ArrowRight /></span>
                </div>
            </summary>
            <div class="toggles">
                {#each categories as category (category.name)}
                    <ButtonCheckbox
                        id={"c1" + category.name}
                        name={"c1" + category.name}
                        value={category.value}
                        label={category.name}
                        bind:binding={userState.filters.categories}
                    />
                {/each}
            </div>
        </details>
        <details id="services">
            <summary>
                <p>Services</p>
                <div>
                    {#if userState.filters.services.length > 0}
                        {userState.filters.services.length} selected
                    {/if}
                    <span><ArrowRight /></span>
                </div>
            </summary>
            <Dropdown
                options={serviceOptions}
                placeholder="Search for services"
                multiple
                bind:selected={userState.filters.services}
            />
        </details>
        <details id="howtobuy">
            <summary>
                <p>How to buy</p>
                <div>
                    {#if userState.filters.howtobuy.length > 0}
                        {userState.filters.howtobuy.length} selected
                    {/if}
                    <span><ArrowRight /></span>
                </div>
            </summary>
            <div>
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
        </details>

        <details id="deliveries">
            <summary>
                <p>Delivery & collection</p>
                <div>
                    {#if userState.filters.delivery.length > 0}
                        {userState.filters.delivery.length} selected
                    {/if}
                    <span><ArrowRight /></span>
                </div>
            </summary>
            <div>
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
        </details>
        <details id="certifications">
            <summary>
                <p>Certification</p>
                <div>
                    {#if userState.filters.certifications.length > 0}
                        {userState.filters.certifications.length} selected
                    {/if}
                    <span><ArrowRight /></span>
                </div>
            </summary>
            <div>
                {#each certifications as certifications (certifications.name)}
                    <label for={certifications.name}>
                        <input
                            type="checkbox"
                            id={certifications.name}
                            name="certifications"
                            value={certifications.value}
                            bind:group={userState.filters.certifications}
                        />
                        {certifications.name}
                    </label>
                {/each}
            </div>
        </details>
    </div>
</div>

<style lang="scss">
    #filters {
        z-index: 10;
        display: flex;
        flex-grow: 1;
        flex-direction: column;
        gap: $gap-small;
        overflow: auto;
        padding: 24px;
        width: calc($sidebar-width-large + $gap);
        background-color: $black;
        color: $white;
        border-radius: none;
        box-shadow: $drop-shadow;

        @include from($breakpoint-medium) {
            border-radius: $radius-small;
        }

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

    details {
        display: flex;
        flex-direction: column;
        overflow: hidden;
        gap: 0;
        background-color: $light-black;
        border-radius: $radius-small;

        // &::details-content {
        //     transition:
        //         height 0.3s ease,
        //         opacity 0.3s ease;
        //     height: 0;
        //     opacity: 0;
        // }

        div:not(.toggles) {
            display: flex;
            flex-direction: row;
            gap: $gap;
            color: $medium-gray;
            font-weight: 400;
        }

        p {
            font-weight: 400;
        }

        label {
            cursor: pointer;

            input[type="checkbox"] {
                cursor: pointer;
            }
        }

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

            div {
                display: flex;
                flex-direction: row;
            }
        }

        summary ~ div {
            gap: $gap-xsmall;
        }

        &[open] {
            border: 1px solid $primary-mid;
            color: $primary-mid;
            gap: $gap-xsmall;

            // Let the services dropdown's menu extend past the panel row.
            &#services {
                overflow: visible;
            }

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

            #close-filters {
                display: block;
                @include from($breakpoint-medium) {
                    display: none;
                }
            }
        }
    }

    label {
        user-select: none;
    }
</style>
