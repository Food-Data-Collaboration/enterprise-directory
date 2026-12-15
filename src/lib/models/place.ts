import type { PlaceData } from "#lib/data/ld/mapping.ts";
import type { Address } from "./address";
import type { Geometry, LngLat } from "./geometry";
import type { Person } from "./person";
import type { SaleSession } from "./sale_session";
import type { ShippingOption } from "./shipping_option";

export interface PlaceLinks {
    address: Address | null;
    mainContact: Person | null;
    saleSessions: SaleSession[];
    shippingOptions: ShippingOption[];
    geometry: Geometry | null;
}

export class Place {
    id: string = "";
    name: string = "";
    url: string = "";
    phone: string = "";
    isVirtual: boolean | null = null;
    address: Address | null = null;
    geometry: Geometry | null = null;
    mainContact: Person | null = null;
    saleSessions: SaleSession[] = [];
    shippingOptions: ShippingOption[] = [];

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
        place.address = links.address ?? null;
        place.mainContact = links.mainContact ?? null;
        place.saleSessions = links.saleSessions ?? [];
        place.shippingOptions = links.shippingOptions ?? [];
        return place;
    }
}
