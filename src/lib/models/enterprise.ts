import type { OrganizationData } from "$lib/data/ld/mapping";
import type { Address } from "./address";
import type { CatalogItem } from "./catalog_item";
import type { Coordination } from "./coordination";
import type { Place } from "./place";
import type { Product } from "./product";
import type { SaleSession } from "./sale_session";
import type { Service } from "./service";
import type { ShippingOption } from "./shipping_option";
import type { SocialMedia } from "./social_media";
import { idFromUri } from "./uri";

/** An enterprise's resolved links, built by Directory.fromData. */
export interface EnterpriseLinks {
    addresses: Address[];
    products: Product[];
    catalogItems: CatalogItem[];
    socialMedia: SocialMedia[];
    services: Service[];
    places: Place[];
    shippingOptions: ShippingOption[];
    coordinations: Coordination[];
}

export class Enterprise {
    id: string = "";
    name: string = "";
    addresses: Address[] = [];
    products: Product[] = [];
    description: string = "";
    longDescription: string = "";
    profileId: string = "";
    categories: string[] = ["Bakery", "Pastries", "Bread"];
    logoUrl: string = "";
    promoImage: string = "";
    images: string[] = [];
    website: string = "";
    email: string = "";
    phone: string = "";
    contactName: string = "";
    vatNumber: string = "";
    vatStatus: boolean | null = null;
    csa: string = "";

    /** Products as listed for sale, with stock, SKU and offers. */
    catalogItems: CatalogItem[] = [];
    socialMedia: SocialMedia[] = [];
    services: Service[] = [];
    /** Where the enterprise sells (from its template sale sessions). */
    places: Place[] = [];
    /** Dated sessions hosted at those places. */
    saleSessions: SaleSession[] = [];
    /** Its own shipping options plus those of its places and sale sessions. */
    shippingOptions: ShippingOption[] = [];
    coordinations: Coordination[] = [];
    /** Other enterprises this one is affiliated to (ids; see Directory.enterprise). */
    affiliatedIds: string[] = [];
    /** Certifications aren't served yet (/certifications/ is empty); kept as ids. */
    certificationIds: string[] = [];
    /** Customer categories aren't served yet; kept as ids. */
    customerCategoryIds: string[] = [];

    static fromData(data: OrganizationData, links: Partial<EnterpriseLinks> = {}, images: string[] = []): Enterprise {
        const enterprise = new Enterprise();

        if (!data.name)
            return enterprise;

        enterprise.id = data.$id;
        enterprise.profileId = idFromUri(data.$id);
        enterprise.name = data.name;
        enterprise.description = data.description ?? "";
        enterprise.longDescription = data.longDescription ?? "";
        enterprise.website = data.website ?? "";
        enterprise.email = data.email ?? "";
        enterprise.phone = data.phone ?? "";
        enterprise.logoUrl = data.logo ?? data.logoUrl ?? "";
        enterprise.promoImage = data.promoImage ?? "";
        enterprise.contactName = data.contactName ?? "";
        enterprise.vatNumber = data.vatNumber ?? "";
        enterprise.vatStatus = data.vatStatus;
        enterprise.affiliatedIds = data.affiliatedIds;
        enterprise.certificationIds = data.certificationIds;
        enterprise.customerCategoryIds = data.customerCategoryIds;
        enterprise.images = images;

        enterprise.addresses = links.addresses ?? [];
        enterprise.products = links.products ?? [];
        enterprise.catalogItems = links.catalogItems ?? [];
        enterprise.socialMedia = links.socialMedia ?? [];
        enterprise.services = links.services ?? [];
        enterprise.places = links.places ?? [];
        enterprise.saleSessions = enterprise.places.flatMap((place) => place.saleSessions);
        enterprise.coordinations = links.coordinations ?? [];
        enterprise.shippingOptions = unique([
            ...(links.shippingOptions ?? []),
            ...enterprise.places.flatMap((place) => place.shippingOptions),
            ...enterprise.saleSessions.flatMap((session) => session.shippingOptions),
        ]);

        return enterprise;
    }
}

function unique<T>(items: T[]): T[] {
    return [...new Set(items)];
}
