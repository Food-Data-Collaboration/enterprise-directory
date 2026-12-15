import type { CoordinationData } from "#lib/data/ld/mapping.ts";
import type { SaleSession } from "./sale_session";

/** A hub that coordinates sales for several enterprises, taking a margin. */
export class Coordination {
    id: string = "";
    name: string = "";
    marginPercent: number | null = null;
    saleSessions: SaleSession[] = [];

    static fromData(data: CoordinationData, saleSessions: SaleSession[] = []): Coordination {
        const coordination = new Coordination();
        coordination.id = data.$id;
        coordination.name = data.name ?? "";
        coordination.marginPercent = data.marginPercent;
        coordination.saleSessions = saleSessions;
        return coordination;
    }
}
