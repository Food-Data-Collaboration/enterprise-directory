import { Directory } from "#lib/models/directory.ts";
import type { Enterprise } from "#lib/models/enterprise.ts";
import { ukEnterpriseGraph, ukEnterpriseImages } from "./uk_enterprises";
import type { EnterpriseSource } from ".";

export class DummyEnterpriseSource implements EnterpriseSource {
    fetchDirectory(): Promise<Directory> {
        const directory = Directory.fromData(ukEnterpriseGraph());
        for (const enterprise of directory.enterprises)
            enterprise.images = ukEnterpriseImages.get(enterprise.id) ?? [];
        return Promise.resolve(directory);
    }

    async fetchEnterprises(): Promise<Enterprise[]> {
        return (await this.fetchDirectory()).enterprises;
    }
}
