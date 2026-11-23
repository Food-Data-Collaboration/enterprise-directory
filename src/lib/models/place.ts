import type { PlaceData } from "$lib/data/ld/mapping";
import type { Address } from "./address";
import type { Person } from "./person";
import type { SaleSession } from "./sale_session";
import type { ShippingOption } from "./shipping_option";

/** Somewhere sales happen: a farm shop, market stall, collection point or online shop. */
export class Place {
    id: string = "";
    name: string = "";
    url: string = "";
    phone: string = "";
    /** Null for places with no physical address, e.g. an online shop. */
    address: Address | null = null;
    mainContact: Person | null = null;
    saleSessions: SaleSession[] = [];
    /** Options picked up at, or delivered to, this place. */
    shippingOptions: ShippingOption[] = [];

    static fromData(
        data: PlaceData,
        links: {
            address?: Address | null;
            mainContact?: Person | null;
            saleSessions?: SaleSession[];
            shippingOptions?: ShippingOption[];
        } = {},
    ): Place {
        const place = new Place();
        place.id = data.$id;
        place.name = data.name ?? "";
        place.url = data.url ?? "";
        place.phone = data.phone ?? "";
        place.address = links.address ?? null;
        place.mainContact = links.mainContact ?? null;
        place.saleSessions = links.saleSessions ?? [];
        place.shippingOptions = links.shippingOptions ?? [];
        return place;
    }
}
