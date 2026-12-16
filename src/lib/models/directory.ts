import type { GraphData, OrganizationData } from "#lib/data/ld/mapping.ts";
import { Address } from "./address";
import { CatalogItem } from "./catalog_item";
import { Certification } from "./certification";
import { Coordination } from "./coordination";
import { Enterprise } from "./enterprise";
import { Feature, FeatureCollection } from "./feature";
import { Geometry, type LngLat } from "./geometry";
import { idKey, Lookup } from "./lookup";
import { Offer } from "./offer";
import { OrganizationCategory } from "./organization_category";
import { Person } from "./person";
import { Photo } from "./photo";
import { Place } from "./place";
import { Product } from "./product";
import { SaleSession } from "./sale_session";
import { Service } from "./service";
import { ShippingOption } from "./shipping_option";
import { SocialMedia } from "./social_media";
import { TemplateSaleSession } from "./template_sale_session";
import { idFromUri } from "./uri";
import { Vevent } from "./vevent";

const pointKey = ({ lng, lat }: LngLat) => `${lng},${lat}`;

function backlinks<R extends { $id: string }>(
    records: readonly R[],
    id: string,
    link: (record: R) => string | readonly string[] | null,
): string[] {
    const key = idKey(id);
    return records
        .filter((record) => {
            const target = link(record);
            return (typeof target === "string" ? [target] : (target ?? [])).some((each) => idKey(each) === key);
        })
        .map((record) => record.$id);
}

/**
 * The whole sioldata graph as models. Built in dependency order so every model holds
 * its children as objects; links back up the graph (a session's place, a product's
 * enterprise) are ids, which keeps the models acyclic.
 */
export class Directory {
    enterprises: Enterprise[] = [];
    products: Product[] = [];
    places: Place[] = [];
    saleSessions: SaleSession[] = [];
    services: Service[] = [];
    persons: Person[] = [];
    coordinations: Coordination[] = [];
    organizationCategories: OrganizationCategory[] = [];
    certifications: Certification[] = [];
    templateSaleSessions: TemplateSaleSession[] = [];
    vevents: Vevent[] = [];
    features: Feature[] = [];
    featureCollections: FeatureCollection[] = [];

    #enterprises = new Lookup<Enterprise>();
    #products = new Lookup<Product>();
    #places = new Lookup<Place>();

    enterprise(id: string | null | undefined): Enterprise | null {
        return this.#enterprises.get(id);
    }

    product(id: string | null | undefined): Product | null {
        return this.#products.get(id);
    }

    place(id: string | null | undefined): Place | null {
        return this.#places.get(id);
    }

    static fromData(graph: GraphData): Directory {
        const directory = new Directory();

        const addresses = Lookup.of(graph.addresses, (data) => Address.fromData(data));
        const services = Lookup.of(graph.services, (data) => Service.fromData(data));
        const persons = Lookup.of(graph.persons, (data) => Person.fromData(data));
        const offers = Lookup.of(graph.offers, (data) => Offer.fromData(data));
        const socialMedia = Lookup.of(graph.socialMedia, (data) => SocialMedia.fromData(data));
        const photos = Lookup.of(graph.photos, (data) => Photo.fromData(data));
        const shippingOptions = Lookup.of(graph.shippingOptions, (data) => ShippingOption.fromData(data));

        const categories = Lookup.of(graph.organizationCategories, (data) => OrganizationCategory.fromData(data));
        const certifications = Lookup.of(graph.certifications, (data) => Certification.fromData(data));

        const geometries = Lookup.of(graph.geometries, (data) => Geometry.fromData(data));
        const features = Lookup.of(graph.features, (data) => Feature.fromData(data, geometries.get(data.geometryId)));
        const featureCollections = Lookup.of(graph.featureCollections, (data) =>
            FeatureCollection.fromData(data, features.pick(data.featureIds)),
        );

        const saleSessions = Lookup.of(graph.saleSessions, (data) =>
            SaleSession.fromData(data, shippingOptions.pick(data.shippingOptionIds)),
        );
        const places = Lookup.of(graph.places, (data) =>
            Place.fromData(data, {
                address: addresses.get(data.addressId),
                mainContact: persons.get(data.mainContactId),
                geometry: features.get(data.featureId)?.geometry ?? null,
                saleSessions: saleSessions.pick(data.saleSessionIds),
                // Sessions' own option containers are empty on the server; options only point at places.
                shippingOptions: shippingOptions
                    .values()
                    .filter((option) => option.placeId && idKey(option.placeId) === idKey(data.$id)),
            }),
        );
        // A template sale session holds its place and vevents; either may link it instead, so look from both ends.
        const vevents = Lookup.of(graph.vevents, (data) => Vevent.fromData(data));
        const templates = Lookup.of(graph.templateSaleSessions, (data) =>
            TemplateSaleSession.fromData(data, {
                place:
                    places.get(data.placeId) ??
                    places.pick(backlinks(graph.places, data.$id, (place) => place.templateSaleSessionIds))[0] ??
                    null,
                vevents: vevents.pick([
                    ...data.veventIds,
                    ...backlinks(graph.vevents, data.$id, (vevent) => vevent.templateSaleSessionIds),
                ]),
            }),
        );
        const coordinations = Lookup.of(graph.coordinations, (data) =>
            Coordination.fromData(data, saleSessions.pick(data.saleSessionIds)),
        );

        // Products know their enterprise by profile id and name, so find each one's supplier first.
        const suppliers = new Map<string, OrganizationData>();
        for (const organization of graph.organizations)
            for (const productId of organization.productIds)
                if (!suppliers.has(idKey(productId))) suppliers.set(idKey(productId), organization);

        const products = Lookup.of(graph.products, (data) => {
            const supplier = suppliers.get(idKey(data.$id));
            return Product.fromData(data, supplier ? idFromUri(supplier.$id) : "", supplier?.name ?? "");
        });
        const catalogItems = Lookup.of(graph.catalogItems, (data) =>
            CatalogItem.fromData(data, products.get(data.productId), offers.pick(data.offerIds)),
        );
        const serviceOf = Lookup.of(graph.organizationServices, (data) => services.get(data.serviceId));

        // Template sale sessions link an organisation to the places it sells at, from either end.
        // Categories and certifications also link from either end.
        const templatesFor = (organization: OrganizationData) =>
            templates.pick([
                ...organization.templateSaleSessionIds,
                ...backlinks(graph.templateSaleSessions, organization.$id, (template) => template.organizationId),
            ]);

        const placesByPoint = new Map<string, Place>();
        for (const place of places.values()) {
            const point = place.geometry?.lnglat;
            if (point && !placesByPoint.has(pointKey(point))) placesByPoint.set(pointKey(point), place);
        }
        const placeAt = (lnglat: LngLat) => placesByPoint.get(pointKey(lnglat)) ?? null;

        const enterprises = Lookup.of(graph.organizations, (data) => {
            const templatesOf = templatesFor(data);
            return Enterprise.fromData(data, {
                addresses: addresses.pick(data.addressIds),
                products: products.pick(data.productIds),
                catalogItems: catalogItems.pick(data.catalogItemIds),
                socialMedia: socialMedia.pick(data.socialMediaIds),
                photos: photos.pick(data.photoIds),
                services: serviceOf.pick(data.organizationServiceIds).filter((service) => service !== null),
                places: [...new Set(templatesOf.flatMap((template) => template.place ?? []))],
                templateSaleSessions: templatesOf,
                placeAt,
                shippingOptions: shippingOptions.pick(data.shippingOptionIds),
                coordinations: coordinations.pick(data.coordinationIds),
                categories: categories.pick([
                    ...data.categoryIds,
                    ...backlinks(graph.organizationCategories, data.$id, (category) => category.organizationIds),
                ]),
                certifications: certifications.pick([
                    ...data.certificationIds,
                    ...backlinks(graph.certifications, data.$id, (certification) => certification.organizationId),
                ]),
            });
        });

        directory.#enterprises = enterprises;
        directory.#products = products;
        directory.#places = places;
        directory.enterprises = enterprises.values().filter((enterprise) => enterprise.name);
        directory.products = directory.enterprises.flatMap((enterprise) => enterprise.products);
        directory.places = places.values();
        directory.saleSessions = saleSessions.values();
        directory.services = services.values();
        directory.persons = persons.values();
        directory.coordinations = coordinations.values();
        directory.organizationCategories = categories.values();
        directory.certifications = certifications.values();
        directory.templateSaleSessions = templates.values();
        directory.vevents = vevents.values();
        directory.features = features.values();
        directory.featureCollections = featureCollections.values();

        return directory;
    }
}
