import type { SaleSessionData } from "#lib/data/ld/mapping.ts";
import type { ShippingOption } from "./shipping_option";
import { toDate } from "./uri";

/** A dated window when an enterprise sells, e.g. a Saturday market. */
export class SaleSession {
    id: string = "";
    start: Date | null = null;
    end: Date | null = null;
    quantity: number | null = null;
    placeId: string | null = null;
    shippingOptions: ShippingOption[] = [];

    static fromData(data: SaleSessionData, shippingOptions: ShippingOption[] = []): SaleSession {
        const session = new SaleSession();
        session.id = data.$id;
        session.start = toDate(data.start);
        session.end = toDate(data.end);
        session.quantity = data.quantity;
        session.placeId = data.placeId;
        session.shippingOptions = shippingOptions;
        return session;
    }
}
