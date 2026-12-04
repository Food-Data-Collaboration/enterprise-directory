import type { TemplateSaleSessionData } from "$lib/data/ld/mapping";
import type { Vevent } from "./vevent";

/** A recurring arrangement: an enterprise sells at a place on a schedule, e.g. every Saturday. */
export class TemplateSaleSession {
    id: string = "";
    /** The selling enterprise and the place (ids, to keep the models acyclic; see Directory). */
    organizationId: string | null = null;
    placeId: string | null = null;
    /** When it happens. */
    vevent: Vevent | null = null;

    static fromData(data: TemplateSaleSessionData, vevent: Vevent | null = null): TemplateSaleSession {
        const template = new TemplateSaleSession();
        template.id = data.$id;
        template.organizationId = data.organizationId;
        template.placeId = data.placeId;
        template.vevent = vevent;
        return template;
    }
}
