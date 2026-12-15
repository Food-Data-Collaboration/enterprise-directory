import type { ServiceData } from "#lib/data/ld/mapping.ts";

/** Something an enterprise offers beyond products, e.g. "Farm tours" or "Venue hire". */
export class Service {
    id: string = "";
    name: string = "";

    static fromData(data: ServiceData): Service {
        const service = new Service();
        service.id = data.$id;
        service.name = data.name ?? "";
        return service;
    }
}
