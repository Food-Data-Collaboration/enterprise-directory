import type { OrganizationCategoryData } from "#lib/data/ld/mapping.ts";

export class OrganizationCategory {
    id: string = "";
    name: string = "";
    organizationIds: string[] = [];

    static fromData(data: OrganizationCategoryData): OrganizationCategory {
        const category = new OrganizationCategory();
        category.id = data.$id;
        category.name = data.name ?? "";
        category.organizationIds = data.organizationIds;
        return category;
    }
}
