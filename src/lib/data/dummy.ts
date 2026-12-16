import { Directory } from "#lib/models/directory.ts";
import type { Enterprise } from "#lib/models/enterprise.ts";
import { ukEnterpriseGraph } from "./uk_enterprises";
import type { EnterpriseSource } from ".";

export class DummyEnterpriseSource implements EnterpriseSource {
    fetchDirectory(): Promise<Directory> {
        return Promise.resolve(Directory.fromData(ukEnterpriseGraph()));
    }

    async fetchEnterprises(): Promise<Enterprise[]> {
        return (await this.fetchDirectory()).enterprises;
    }
}
