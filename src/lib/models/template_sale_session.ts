import type { TemplateSaleSessionData } from "#lib/data/ld/mapping.ts";
import type { Schedule } from "./opening_hours";
import type { Place } from "./place";
import type { Vevent } from "./vevent";

export interface TemplateSaleSessionLinks {
    place: Place | null;
    vevents: Vevent[];
}

export class TemplateSaleSession {
    id: string = "";
    organizationId: string | null = null;
    place: Place | null = null;
    vevents: Vevent[] = [];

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
