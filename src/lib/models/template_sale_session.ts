import type { TemplateSaleSessionData } from "#lib/data/ld/mapping.ts";
import type { Schedule } from "./opening_hours";
import type { Place } from "./place";
import type { Vevent } from "./vevent";

export interface TemplateSaleSessionLinks {
    /** Where it happens. */
    place: Place | null;
    /** When it happens: usually one recurring pattern, sometimes several. */
    vevents: Vevent[];
}

/** A recurring arrangement: an enterprise sells at a place on a schedule, e.g. every Saturday. */
export class TemplateSaleSession {
    id: string = "";
    /** The selling enterprise (an id, to keep the models acyclic; see Directory). */
    organizationId: string | null = null;
    /** Where it happens; its geometry comes from the place's GeoJSON feature. */
    place: Place | null = null;
    /** When it happens. */
    vevents: Vevent[] = [];

    /** Its own hours at its place, for the hours components; null without a place. */
    schedule(timeZone: string): Schedule | null {
        return this.place ? { place: this.place, vevents: this.vevents, timeZone } : null;
    }

    static fromData(data: TemplateSaleSessionData, links: Partial<TemplateSaleSessionLinks> = {}): TemplateSaleSession {
        const template = new TemplateSaleSession();
        template.id = data.$id;
        template.organizationId = data.organizationId;
        template.place = links.place ?? null;
        template.vevents = links.vevents ?? [];
        return template;
    }
}
