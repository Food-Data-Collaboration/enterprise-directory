<!--
    Header location search: geocodes the query and focuses the map on the picked place.
    The pick shows as a chip; removing it clears the map focus.
-->
<script lang="ts">
    import { Search } from "@lucide/svelte";
    import * as env from "$app/env/public";
    import { analytics } from "#lib/analytics/index.ts";
    import { parseMapConfig } from "#lib/map/config.ts";
    import { searchLocations, type GeoSearchResult } from "#lib/map/geosearch.ts";
    import { getDirectoryState } from "#lib/models/directory_state.svelte.ts";
    import Dropdown, { type DropdownOption } from "./ui/dropdown.svelte";

    let { outlined = false }: { outlined?: boolean } = $props();

    const userState = getDirectoryState();
    let selected: string[] = $state([]);

    async function search(
        query: string,
        signal: AbortSignal,
    ): Promise<DropdownOption<GeoSearchResult>[]> {
        try {
            const found = await searchLocations(
                query,
                parseMapConfig(env),
                signal,
            );
            analytics.track("location_searched", {
                result_count: found.length,
            });
            return found.map((result) => ({
                key: result.label,
                value: result.label,
                data: result,
            }));
        } catch (error) {
            if (!signal.aborted) analytics.catch(error as Error);
            throw error;
        }
    }

    function onchange(picked: DropdownOption<GeoSearchResult>[]) {
        const result = picked[0]?.data;
        userState.mapFocus = result ?? null;
        if (!result) return;

        // Dismiss the on-screen keyboard so the map is visible on mobile.
        (document.activeElement as HTMLElement | null)?.blur();

        // On mobile the map can be behind the Directory tab or scrolled out of view.
        if (!userState.current.mapVisible && userState.tabs.includes("Map"))
            userState.activeTab = "Map";
        if (outlined) window.scrollTo({ top: 0, behavior: "smooth" });
    }
</script>

{#snippet icon()}
    <Search size="18" />
{/snippet}

<div role="search">
    <Dropdown
        {search}
        {icon}
        {outlined}
        {onchange}
        bind:selected
        variant="pill"
        chips="inline"
        label="Search for a location"
        labelHidden
        placeholder="Search for a location"
        messages={{
            empty: "No locations found",
            error: "Location search is unavailable right now",
        }}
    />
</div>
