import type { OrganizationCategoryData } from "#lib/data/ld/mapping.ts";

/** What an enterprise produces or sells, e.g. "Fruits" or "Eggs". */
export class OrganizationCategory {
    id: string = "";
    name: string = "";
    /** Enterprises in this category (ids; see Directory.enterprise). */
    organizationIds: string[] = [];

    static fromData(data: OrganizationCategoryData): OrganizationCategory {
        const category = new OrganizationCategory();
        category.id = data.$id;
        category.name = data.name ?? "";
        category.organizationIds = data.organizationIds;
        return category;
    }
}
