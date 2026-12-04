import type { Enterprise } from "./enterprise";
import { idKey } from "./lookup";

/** The selected option keys per filter, as held by FilterState. */
export interface FilterSelection {
    categories: readonly string[];
    services: readonly string[];
    howtobuy: readonly string[];
    delivery: readonly string[];
    certifications: readonly string[];
}

export type FilterKey = keyof FilterSelection;

export const FILTER_KEYS: readonly FilterKey[] = ["categories", "services", "howtobuy", "delivery", "certifications"];

/** Whether an enterprise has any of the selected options (keys already normalised). */
type Rule = (enterprise: Enterprise, selected: ReadonlySet<string>) => boolean;

/**
 * One rule per filter. How to buy and delivery have no rule until their options come from
 * data, so selecting them doesn't narrow anything yet.
 */
const RULES: Partial<Record<FilterKey, Rule>> = {
    categories: (enterprise, selected) =>
        enterprise.organizationCategories.some((category) => selected.has(idKey(category.id))),
    services: (enterprise, selected) =>
        enterprise.services.some((service) => selected.has(idKey(service.id))),
    certifications: (enterprise, selected) =>
        enterprise.certifications.some((certification) => selected.has(certification.operatorId)),
};

/** Option keys are @ids (trailing slash optional) or plain codes; idKey leaves codes alone. */
const normalise = (keys: readonly string[]) => new Set(keys.map(idKey));

export function matchesFilters(enterprise: Enterprise, filters: FilterSelection): boolean {
    return FILTER_KEYS.every((key) => {
        const rule = RULES[key];
        return !rule
            || filters[key].length === 0
            || rule(enterprise, normalise(filters[key]));
    });
}

/** The enterprises passing every filter. Normalises each selection once rather than per enterprise. */
export function filterEnterprises(enterprises: readonly Enterprise[], filters: FilterSelection): Enterprise[] {
    const active = FILTER_KEYS.flatMap((key) => {
        const rule = RULES[key];
        return rule && filters[key].length > 0
            ? [{ rule, selected: normalise(filters[key]) }]
            : [];
    });

    if (active.length === 0)
        return [...enterprises];

    return enterprises.filter((enterprise) => active.every(({ rule, selected }) => rule(enterprise, selected)));
}

export function activeFilterCount(filters: FilterSelection): number {
    return FILTER_KEYS.reduce((count, key) => count + filters[key].length, 0);
}
