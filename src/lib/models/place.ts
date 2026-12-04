import type { PlaceData } from "$lib/data/ld/mapping";
import type { Address } from "./address";
import type { Geometry, LngLat } from "./geometry";
import type { Person } from "./person";
import type { SaleSession } from "./sale_session";
import type { ShippingOption } from "./shipping_option";
import type { TemplateSaleSession } from "./template_sale_session";

export interface PlaceLinks {
    address: Address | null;
    mainContact: Person | null;
    saleSessions: SaleSession[];
    shippingOptions: ShippingOption[];
    templateSaleSessions: TemplateSaleSession[];
    /** From the place's GeoJSON feature. */
    geometry: Geometry | null;
}

/** Somewhere sales happen: a farm shop, market stall, collection point or online shop. */
export class Place {
    id: string = "";
    name: string = "";
    url: string = "";
    phone: string = "";
    /** Online-only, e.g. a web shop; null when the server doesn't say. */
    isVirtual: boolean | null = null;
    /** Null for places with no physical address, e.g. an online shop. */
    address: Address | null = null;
    /** Where the place is, from its GeoJSON feature (usually a point). */
    geometry: Geometry | null = null;
    mainContact: Person | null = null;
    saleSessions: SaleSession[] = [];
    /** Options picked up at, or delivered to, this place. */
    shippingOptions: ShippingOption[] = [];
    /** Recurring sessions here, with their schedules. */
    templateSaleSessions: TemplateSaleSession[] = [];

    /** The address's position, else the feature's point. */
    get lnglat(): LngLat | null {
        return this.address?.lnglat ?? this.geometry?.lnglat ?? null;
    }

    static fromData(data: PlaceData, links: Partial<PlaceLinks> = {}): Place {
        const place = new Place();
        place.id = data.$id;
        place.name = data.name ?? "";
        place.url = data.url ?? "";
        place.phone = data.phone ?? "";
        place.isVirtual = data.isVirtual;
        place.geometry = links.geometry ?? null;
        place.templateSaleSessions = links.templateSaleSessions ?? [];
        place.address = links.address ?? null;
        place.mainContact = links.mainContact ?? null;
        place.saleSessions = links.saleSessions ?? [];
        place.shippingOptions = links.shippingOptions ?? [];
        return place;
    }
}
