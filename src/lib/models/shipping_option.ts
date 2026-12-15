import type { ShippingOptionData } from "#lib/data/ld/mapping.ts";
import { toDate } from "./uri";

export type ShippingKind = "pickup" | "delivery" | "unknown";

/** How customers get their order from a sale session: collected from, or delivered to, a place. */
export class ShippingOption {
    id: string = "";
    kind: ShippingKind = "unknown";
    fee: number | null = null;
    quantity: number | null = null;
    start: Date | null = null;
    end: Date | null = null;
    /** The pickup or delivery place (an id, to keep the models acyclic; see Directory.place). */
    placeId: string | null = null;

    static fromData(data: ShippingOptionData): ShippingOption {
        const option = new ShippingOption();
        option.id = data.$id;
        option.kind = ShippingOption.toKind(data);
        option.fee = data.fee;
        option.quantity = data.quantity;
        option.start = toDate(data.start);
        option.end = toDate(data.end);
        option.placeId = data.pickupPlaceId ?? data.deliveryPlaceId;
        return option;
    }

    static toKind(data: Pick<ShippingOptionData, "kind" | "pickupPlaceId" | "deliveryPlaceId">): ShippingKind {
        if (data.kind && /pick\s*up|pickup/i.test(data.kind)) return "pickup";
        if (data.kind && /deliver/i.test(data.kind)) return "delivery";
        if (data.pickupPlaceId) return "pickup";
        if (data.deliveryPlaceId) return "delivery";
        return "unknown";
    }
}
