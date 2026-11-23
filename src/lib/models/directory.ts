import type { GraphData, OrganizationData } from "$lib/data/ld/mapping";
import { Address } from "./address";
import { CatalogItem } from "./catalog_item";
import { Coordination } from "./coordination";
import { Enterprise } from "./enterprise";
import { idKey, Lookup } from "./lookup";
import { Offer } from "./offer";
import { Person } from "./person";
import { Place } from "./place";
import { Product } from "./product";
import { SaleSession } from "./sale_session";
import { Service } from "./service";
import { ShippingOption } from "./shipping_option";
import { SocialMedia } from "./social_media";
import { idFromUri } from "./uri";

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
        const shippingOptions = Lookup.of(graph.shippingOptions, (data) => ShippingOption.fromData(data));

        const saleSessions = Lookup.of(graph.saleSessions, (data) =>
            SaleSession.fromData(data, shippingOptions.pick(data.shippingOptionIds)),
        );
        const places = Lookup.of(graph.places, (data) =>
            Place.fromData(data, {
                address: addresses.get(data.addressId),
                mainContact: persons.get(data.mainContactId),
                saleSessions: saleSessions.pick(data.saleSessionIds),
                // Sessions' own option containers are empty on the server; options only point at places.
                shippingOptions: shippingOptions
                    .values()
                    .filter((option) => option.placeId && idKey(option.placeId) === idKey(data.$id)),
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
        const templates = Lookup.of(graph.templateSaleSessions, (data) => data);
        const templatesFor = (organization: OrganizationData) => [
            ...templates.pick(organization.templateSaleSessionIds),
            ...graph.templateSaleSessions.filter(
                (template) => template.organizationId && idKey(template.organizationId) === idKey(organization.$id),
            ),
        ];

        const enterprises = Lookup.of(graph.organizations, (data) =>
            Enterprise.fromData(data, {
                addresses: addresses.pick(data.addressIds),
                products: products.pick(data.productIds),
                catalogItems: catalogItems.pick(data.catalogItemIds),
                socialMedia: socialMedia.pick(data.socialMediaIds),
                services: serviceOf.pick(data.organizationServiceIds).filter((service) => service !== null),
                places: places.pick(templatesFor(data).flatMap((template) => template.placeId ?? [])),
                shippingOptions: shippingOptions.pick(data.shippingOptionIds),
                coordinations: coordinations.pick(data.coordinationIds),
            }),
        );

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

        return directory;
    }
}
