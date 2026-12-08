// Maps the sioldata LDP containers (compact JSON-LD) to a normalised graph of plain
// records, by hand.
//
// The server's context (https://cdn.startinblox.com/owl/context.jsonld) doesn't define
// the `dfc-b` prefix, so its keys arrive as literal "dfc-b:name" etc. and are read
// as-is. Records mostly hold `{@id, @type}` stubs for the things they link to (inside
// nested LDP containers, single stubs or plain arrays); the full records live in the
// flat containers. Every node from every container is pooled, split by @type, and
// mapped to a flat record whose links are kept as @id strings. Joining those ids into
// objects is the models' job (see $lib/models/directory.ts).
//
// Containers that are empty on the server (prices, customer_categories,
// suppliedproductgroups) aren't mapped yet; links to them are kept as ids. The geometry
// containers other than /points/ are empty too: they're mapped by GeoJSON-LD naming
// (geojson:Polygon, geojson:coordinates…), so check them once they hold data.

import {
    boolean,
    CONTAINS,
    coordinates,
    fieldCount,
    hasType,
    linked,
    literal,
    number,
    ref,
    refs,
    type Coordinates,
    type Node,
} from "./jsonld";

export type { Coordinates } from "./jsonld";

/** How one @type (or any of several) maps to a record: data key → JSON-LD term, grouped by value kind. */
interface Spec {
    type: string | readonly string[];
    text?: Record<string, string>;
    number?: Record<string, string>;
    boolean?: Record<string, string>;
    /** GeoJSON coordinates (see jsonld.ts `coordinates`). */
    coordinates?: Record<string, string>;
    /** Single link, kept as one @id. */
    link?: Record<string, string>;
    /** Many links, kept as @ids. */
    links?: Record<string, string>;
}

const organizations = {
    type: "dfc-b:Organization",
    text: {
        name: "dfc-b:name",
        description: "dfc-b:hasDescription",
        longDescription: "ofn:long_description",
        website: "dfc-b:websitePage",
        email: "dfc-b:email",
        phone: "dfc-b:hasPhoneNumber",
        logo: "dfc-b:logo",
        logoUrl: "ofn:logo_url",
        promoImage: "ofn:promo_image_url",
        contactName: "ofn:contact_name",
        vatNumber: "dfc-b:VATnumber",
    },
    boolean: {
        vatStatus: "dfc-b:VATStatus",
    },
    links: {
        addressIds: "dfc-b:hasAddress",
        productIds: "dfc-b:supplies",
        catalogItemIds: "dfc-b:manages",
        socialMediaIds: "dfc-b:hasSocialMedia",
        organizationServiceIds: "cqcm:services",
        shippingOptionIds: "cqcm:shippingOptions",
        templateSaleSessionIds: "dfc-b:hasTemplateSaleSession",
        coordinationIds: "dfc-b:coordinatedBy",
        affiliatedIds: "dfc-b:affiliatedTo",
        certificationIds: "dfc-b:isCertifiedBy",
        customerCategoryIds: "dfc-b:defines",
        // Served without a prefix
        categoryIds: "org_categories",
    },
    coordinates: {
        // Served without a prefix: [[lng, lat], …]
        distributionPoints: "distribution_points",
        totalDeliveryArea: "total_delivery_area",
    },
} as const satisfies Spec;

const organizationCategories = {
    type: "lwa:OrganizationCategory",
    text: { name: "dfc-b:name" },
    // Served without a prefix
    links: { organizationIds: "organizations" },
} as const satisfies Spec;

const certifications = {
    type: "dfc-b:Certification",
    text: {
        operatorId: "dfc-b:operatorid",
        score: "dfc-b:certificationScore",
        // Sic: the server spells it "certifer"
        certifierReference: "dfc-b:certiferReference",
    },
    link: { organizationId: "dfc-b:certifies" },
} as const satisfies Spec;

/** Both /organization_addresses/ and /physicalplaceaddresss/ hold dfc-b:Address. */
const addresses = {
    type: "dfc-b:Address",
    text: {
        street: "dfc-b:street",
        city: "dfc-b:city",
        region: "dfc-b:region",
        postcode: "dfc-b:postcode",
        country: "dfc-b:hasCountry",
        // Served as strings, e.g. "51.46762"
        latitude: "dfc-b:latitude",
        longitude: "dfc-b:longitude",
    },
} as const satisfies Spec;

const products = {
    type: "dfc-b:SuppliedProduct",
    text: {
        name: "dfc-b:name",
        description: "dfc-b:description",
        type: "dfc-b:hasType",
        image: "dfc-b:Image",
        url: "dfc-b:URL",
    },
    link: {
        // Points at an external product group; /suppliedproductgroups/ is empty.
        variantOfId: "dfc-b:isVariantOf",
    },
} as const satisfies Spec;

const catalogItems = {
    type: "dfc-b:CatalogItem",
    text: {
        sku: "dfc-b:sku",
        extraAvailabilityTime: "dfc-b:extraAvailabilityTime",
        extraDeliveryCondition: "dfc-b:extraDeliveryCondition",
    },
    number: { stock: "dfc-b:stockLimitation" },
    link: { productId: "dfc-b:references" },
    links: { offerIds: "dfc-b:offeredThrough" },
} as const satisfies Spec;

const offers = {
    type: "dfc-b:Offer",
    link: { priceId: "dfc-b:hasPrice" },
} as const satisfies Spec;

const services = {
    type: "cqcm:Service",
    text: { name: "dfc-b:name" },
} as const satisfies Spec;

/** Join record between an organisation and a service. */
const organizationServices = {
    type: "cqcm:OrganizationService",
    link: { serviceId: "cqcm:supplies" },
} as const satisfies Spec;

const socialMedia = {
    type: "dfc-b:SocialMedia",
    text: { name: "dfc-b:name", url: "dfc-b:URL" },
} as const satisfies Spec;

const places = {
    type: "dfc-b:PhysicalPlace",
    text: { name: "dfc-b:name", url: "dfc-b:URL", phone: "dfc-b:hasPhoneNumber" },
    // Served without a prefix
    boolean: { isVirtual: "is_virtual" },
    link: {
        addressId: "dfc-b:hasAddress",
        mainContactId: "dfc-b:hasMainContact",
        featureId: "dfc-b:hasGeoJsonFeature",
    },
    links: {
        saleSessionIds: "dfc-b:hosts",
        // Served without a prefix
        templateSaleSessionIds: "template_sale_sessions",
    },
} as const satisfies Spec;

const saleSessions = {
    type: "dfc-b:SaleSession",
    text: { start: "dfc-b:startDate", end: "dfc-b:endDate" },
    number: { quantity: "dfc-b:quantity" },
    link: { placeId: "dfc-b:hostedAt" },
    links: { shippingOptionIds: "dfc-b:hasOption" },
} as const satisfies Spec;

const templateSaleSessions = {
    type: "dfc-b:TemplateSaleSession",
    link: {
        organizationId: "dfc-b:isTemplateSaleSessionOf",
        placeId: "dfc-b:hostedAt",
    },
    // Usually one vevent, but a session can follow several patterns.
    links: { veventIds: "dfc-b:occursAt" },
} as const satisfies Spec;

/** The recurrence behind template sale sessions, e.g. every Saturday 9–3. */
const vevents = {
    type: "cal:Vevent",
    // Its own dfc-b:occursAt is "" or a template session URL as a plain string; the link is unused.
    text: { start: "ical:dtstart", end: "ical:dtend", rrule: "ical:rrule" },
    links: { templateSaleSessionIds: "dfc-b:hasTemplateSaleSession" },
} as const satisfies Spec;

const shippingOptions = {
    type: "dfc-b:ShippingOption",
    // `has_type` is served without a prefix, e.g. "…/DFC_BusinessOntology.owl#PickupOption"
    text: { kind: "has_type", start: "dfc-b:startDate", end: "dfc-b:endDate" },
    number: { fee: "dfc-b:fee", quantity: "dfc-b:quantity" },
    link: { pickupPlaceId: "dfc-b:pickedUpAt", deliveryPlaceId: "dfc-b:deliveredAt" },
} as const satisfies Spec;

const coordinations = {
    type: "dfc-b:Coordination",
    text: { name: "dfc-b:name" },
    number: { marginPercent: "dfc-b:marginPercent" },
    links: { saleSessionIds: "dfc-b:hasObject" },
} as const satisfies Spec;

const persons = {
    type: "dfc-b:Person",
    text: {
        firstName: "dfc-b:firstName",
        familyName: "dfc-b:familyName",
        email: "dfc-b:email",
        phone: "dfc-b:hasPhoneNumber",
        logo: "dfc-b:logo",
        logoUrl: "ofn:logo_url",
        promoImage: "ofn:promo_image_url",
    },
    links: { placeIds: "dfc-b:mainContactOf", organizationIds: "dfc-b:isMemberOf" },
} as const satisfies Spec;

const features = {
    type: "geojson:Feature",
    link: { geometryId: "geojson:geometry" },
} as const satisfies Spec;

const featureCollections = {
    type: "geojson:FeatureCollection",
    links: { featureIds: "geojson:features" },
} as const satisfies Spec;

export const GEOMETRY_TYPES = [
    "geojson:Point",
    "geojson:MultiPoint",
    "geojson:LineString",
    "geojson:MultiLineString",
    "geojson:Polygon",
    "geojson:MultiPolygon",
] as const;

/** Every geometry kind in one list, from /points/, /polygons/, /multipolygons/… */
const geometries = {
    type: GEOMETRY_TYPES,
    text: { kind: "@type" },
    coordinates: { coordinates: "geojson:coordinates" },
} as const satisfies Spec;

const RECORDS = {
    organizations,
    addresses,
    products,
    catalogItems,
    offers,
    services,
    organizationServices,
    socialMedia,
    places,
    saleSessions,
    templateSaleSessions,
    shippingOptions,
    coordinations,
    persons,
    organizationCategories,
    certifications,
    vevents,
    features,
    featureCollections,
    geometries,
} as const;

/** Everything the mapper reads. Also hashed for the cache version (cache.ts). */
export const MAPPING = { contains: CONTAINS, records: RECORDS } as const;

type Group<S, G extends keyof Spec> = S extends { [K in G]: infer Fields } ? Fields : Record<never, never>;
type Values<Fields, Value> = { -readonly [K in keyof Fields]: Value };

export type RecordOf<S> = { $id: string } & Values<Group<S, "text">, string | null> &
    Values<Group<S, "number">, number | null> &
    Values<Group<S, "boolean">, boolean | null> &
    Values<Group<S, "coordinates">, Coordinates | null> &
    Values<Group<S, "link">, string | null> &
    Values<Group<S, "links">, string[]>;

type Records = typeof RECORDS;

/** The whole graph as plain, JSON-safe records, linked by @id. */
export type GraphData = { -readonly [K in keyof Records]: RecordOf<Records[K]>[] };

export type OrganizationData = RecordOf<typeof organizations>;
export type AddressData = RecordOf<typeof addresses>;
export type ProductData = RecordOf<typeof products>;
export type CatalogItemData = RecordOf<typeof catalogItems>;
export type OfferData = RecordOf<typeof offers>;
export type ServiceData = RecordOf<typeof services>;
export type OrganizationServiceData = RecordOf<typeof organizationServices>;
export type SocialMediaData = RecordOf<typeof socialMedia>;
export type PlaceData = RecordOf<typeof places>;
export type SaleSessionData = RecordOf<typeof saleSessions>;
export type TemplateSaleSessionData = RecordOf<typeof templateSaleSessions>;
export type ShippingOptionData = RecordOf<typeof shippingOptions>;
export type CoordinationData = RecordOf<typeof coordinations>;
export type PersonData = RecordOf<typeof persons>;
export type OrganizationCategoryData = RecordOf<typeof organizationCategories>;
export type CertificationData = RecordOf<typeof certifications>;
export type VeventData = RecordOf<typeof vevents>;
export type FeatureData = RecordOf<typeof features>;
export type FeatureCollectionData = RecordOf<typeof featureCollections>;
export type GeometryData = RecordOf<typeof geometries>;

export function emptyGraph(): GraphData {
    return Object.fromEntries(Object.keys(RECORDS).map((key) => [key, []])) as unknown as GraphData;
}

function mapRecord<S extends Spec>(node: Node, spec: S): RecordOf<S> {
    const record: Record<string, unknown> = { $id: node["@id"] };
    const read = (fields: Record<string, string> | undefined, as: (value: unknown) => unknown) => {
        for (const [key, term] of Object.entries(fields ?? {})) record[key] = as(node[term]);
    };

    read(spec.text, literal);
    read(spec.number, number);
    read(spec.boolean, boolean);
    read(spec.coordinates, coordinates);
    read(spec.link, ref);
    read(spec.links, refs);

    return record as RecordOf<S>;
}

/**
 * Every node in the containers, plus any full record embedded in place of a stub.
 * When the same @id appears more than once, the copy with the most fields wins.
 */
function collect(containers: unknown[]): Node[] {
    const nodes = new Map<string, Node>();

    const visit = (node: Node) => {
        const seen = nodes.get(node["@id"]);
        if (seen && fieldCount(seen) >= fieldCount(node)) return;
        nodes.set(node["@id"], node);

        for (const [key, value] of Object.entries(node)) {
            if (key.startsWith("@")) continue;
            linked(value)
                .filter((child) => fieldCount(child) > 0)
                .forEach(visit);
        }
    };

    containers.forEach((container) => linked(container).forEach(visit));
    return [...nodes.values()];
}

/** Map any number of fetched containers (unparsed beyond JSON) into the graph. */
export function mapGraph(containers: unknown[]): GraphData {
    const nodes = collect(containers);

    return Object.fromEntries(
        Object.entries(RECORDS).map(([key, spec]) => [
            key,
            nodes.filter((node) => hasType(node, spec.type)).map((node) => mapRecord(node, spec)),
        ]),
    ) as unknown as GraphData;
}
