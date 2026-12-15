import type { OrganizationData } from "#lib/data/ld/mapping.ts";
import type { Address } from "./address";
import type { CatalogItem } from "./catalog_item";
import type { Certification } from "./certification";
import type { Coordination } from "./coordination";
import { Geometry, type LngLat } from "./geometry";
import { DEFAULT_TIME_ZONE, type Schedule } from "./opening_hours";
import type { OrganizationCategory } from "./organization_category";
import type { Place } from "./place";
import type { Product } from "./product";
import type { SaleSession } from "./sale_session";
import type { Service } from "./service";
import type { ShippingOption } from "./shipping_option";
import type { SocialMedia } from "./social_media";
import type { TemplateSaleSession } from "./template_sale_session";
import type { Vevent } from "./vevent";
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
    categories: OrganizationCategory[];
    certifications: Certification[];
    templateSaleSessions: TemplateSaleSession[];
}

export class Enterprise {
    id: string = "";
    name: string = "";
    addresses: Address[] = [];
    products: Product[] = [];
    description: string = "";
    longDescription: string = "";
    profileId: string = "";
    /** Category names, for tags; see organizationCategories. */
    categories: string[] = [];
    organizationCategories: OrganizationCategory[] = [];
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
    /** Its recurring sessions at those places, with their schedules. */
    templateSaleSessions: TemplateSaleSession[] = [];
    /** Dated sessions hosted at those places. */
    saleSessions: SaleSession[] = [];
    /** Its own shipping options plus those of its places and sale sessions. */
    shippingOptions: ShippingOption[] = [];
    coordinations: Coordination[] = [];
    /** Other enterprises this one is affiliated to (ids; see Directory.enterprise). */
    affiliatedIds: string[] = [];
    certifications: Certification[] = [];
    certificationIds: string[] = [];
    /** Customer categories aren't served yet; kept as ids. */
    customerCategoryIds: string[] = [];
    /** Where the enterprise distributes from or to. */
    distributionPoints: LngLat[] = [];
    /** The whole area it delivers to (Polygon or MultiPolygon). */
    deliveryArea: Geometry | null = null;
    /** IANA zone its times are shown in; the data stores them in UTC. */
    timeZone: string = DEFAULT_TIME_ZONE;

    /** One schedule per place, merging every session pattern there; pass to the hours components. */
    get schedules(): Schedule[] {
        const byPlace = new Map<Place, Vevent[]>();
        for (const { place, vevents } of this.templateSaleSessions)
            if (place) byPlace.set(place, [...new Set([...(byPlace.get(place) ?? []), ...vevents])]);

        return [...byPlace].map(([place, vevents]) => ({ place, vevents, timeZone: this.timeZone }));
    }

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
        enterprise.distributionPoints = (data.distributionPoints ?? []).flatMap(
            (position) => Geometry.toLngLat(position) ?? [],
        );
        enterprise.deliveryArea = Geometry.area(data.totalDeliveryArea);
        enterprise.images = images;

        enterprise.addresses = links.addresses ?? [];
        enterprise.products = links.products ?? [];
        enterprise.catalogItems = links.catalogItems ?? [];
        enterprise.socialMedia = links.socialMedia ?? [];
        enterprise.services = links.services ?? [];
        enterprise.places = links.places ?? [];
        enterprise.templateSaleSessions = links.templateSaleSessions ?? [];
        enterprise.organizationCategories = links.categories ?? [];
        enterprise.categories = enterprise.organizationCategories.map((category) => category.name).filter(Boolean);
        enterprise.certifications = links.certifications ?? [];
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
