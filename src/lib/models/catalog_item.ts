import type { CatalogItemData } from "#lib/data/ld/mapping.ts";
import type { Offer } from "./offer";
import type { Product } from "./product";

/** A product as an enterprise lists it for sale: stock, SKU and offers. */
export class CatalogItem {
    id: string = "";
    sku: string = "";
    /** Free-text extra availability, e.g. "Fridays only". */
    extraAvailabilityTime: string = "";
    extraDeliveryCondition: string = "";
    stock: number | null = null;
    product: Product | null = null;
    offers: Offer[] = [];

    static fromData(data: CatalogItemData, product: Product | null = null, offers: Offer[] = []): CatalogItem {
        const item = new CatalogItem();
        item.id = data.$id;
        item.sku = data.sku ?? "";
        item.extraAvailabilityTime = data.extraAvailabilityTime ?? "";
        item.extraDeliveryCondition = data.extraDeliveryCondition ?? "";
        item.stock = data.stock;
        item.product = product;
        item.offers = offers;
        return item;
    }
}
