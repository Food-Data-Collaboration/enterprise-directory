import type { OfferData } from "#lib/data/ld/mapping.ts";

export class Offer {
    id: string = "";
    /** Prices aren't served yet (/prices/ is empty); kept as an id for later. */
    priceId: string | null = null;

    static fromData(data: OfferData): Offer {
        const offer = new Offer();
        offer.id = data.$id;
        offer.priceId = data.priceId;
        return offer;
    }
}
