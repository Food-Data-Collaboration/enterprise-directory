import { describe, expect, it } from "vitest";
import { mapGraph } from "#lib/data/ld/mapping.ts";
import { sioldata } from "#lib/data/ld/__fixtures__/sioldata.ts";
import { Directory } from "./directory";
import { Enterprise } from "./enterprise";
import { activeFilterCount, filterEnterprises, matchesFilters, type FilterSelection } from "./enterprise_filter";

const H = "https://data.test";
const [orchard] = Directory.fromData(mapGraph(Object.values(sioldata()))).enterprises;
const bare = Object.assign(new Enterprise(), { id: `${H}/organizations/1/`, name: "Bare Farm" });
const enterprises = [orchard, bare];

const none: FilterSelection = { categories: [], services: [], howtobuy: [], delivery: [], certifications: [] };
const select = (selection: Partial<FilterSelection>) => ({ ...none, ...selection });
const names = (filters: FilterSelection) => filterEnterprises(enterprises, filters).map((enterprise) => enterprise.name);

describe("filterEnterprises", () => {
    it("passes everyone with nothing selected", () => {
        expect(names(none)).toEqual(["Blackdown Hills Orchard", "Bare Farm"]);
    });

    it("matches any selected category, by @id with or without a trailing slash", () => {
        expect(names(select({ categories: [`${H}/organizationcategorys/2/`] }))).toEqual(["Blackdown Hills Orchard"]);
        expect(names(select({ categories: [`${H}/organizationcategorys/3`] }))).toEqual(["Blackdown Hills Orchard"]);
        expect(names(select({ categories: [`${H}/organizationcategorys/1/`, `${H}/organizationcategorys/3/`] }))).toEqual([
            "Blackdown Hills Orchard",
        ]);
        expect(names(select({ categories: [`${H}/organizationcategorys/1/`] }))).toEqual([]);
    });

    it("matches services and certifications (by certifying body)", () => {
        expect(names(select({ services: [`${H}/services/4/`] }))).toEqual(["Blackdown Hills Orchard"]);
        expect(names(select({ services: [`${H}/services/8`] }))).toEqual([]);
        expect(names(select({ certifications: ["GB-ORG-05"] }))).toEqual(["Blackdown Hills Orchard"]);
        expect(names(select({ certifications: ["GB-ORG-02"] }))).toEqual([]);
    });

    it("requires every filter to match", () => {
        const fruits = `${H}/organizationcategorys/2/`;
        expect(names(select({ categories: [fruits], services: [`${H}/services/4`] }))).toEqual(["Blackdown Hills Orchard"]);
        expect(names(select({ categories: [fruits], services: [`${H}/services/8`] }))).toEqual([]);
    });

    it("ignores filters without a rule yet", () => {
        expect(names(select({ howtobuy: ["1"], delivery: ["2"] }))).toEqual(["Blackdown Hills Orchard", "Bare Farm"]);
    });

    it("agrees with matchesFilters", () => {
        const filters = select({ categories: [`${H}/organizationcategorys/2/`] });
        expect(enterprises.filter((enterprise) => matchesFilters(enterprise, filters))).toEqual(
            filterEnterprises(enterprises, filters),
        );
    });
});

describe("activeFilterCount", () => {
    it("counts selected options across filters", () => {
        expect(activeFilterCount(none)).toBe(0);
        expect(activeFilterCount(select({ categories: ["a", "b"], delivery: ["c"] }))).toBe(3);
    });
});
