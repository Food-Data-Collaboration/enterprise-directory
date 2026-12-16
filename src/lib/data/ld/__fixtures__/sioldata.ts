// Containers shaped like the live sioldata responses (dev.data.sioldata.com, Nov 2026),
// trimmed to one enterprise. Keeps the server's quirks: literal "dfc-b:" keys, links as
// nested containers / single stubs / plain arrays / null, address ids under
// /enterprise_addresses/ inside /organization_addresses/, and service ids without a
// trailing slash in one place and with one in another. From Dec 2026: categories,
// certifications (linked only from the certification here), vevents (one @id without a
// trailing slash), a GeoJSON feature whose embedded geometry stub carries `permissions`,
// points with unprefixed `coordinates`, distribution points as nested arrays, and photos
// embedded whole under vcard:hasPhoto (foaf:Image with an unprefixed `url`). /polygons/ is
// empty on the server, so its record is a guess at the GeoJSON-LD shape.

const CONTEXT = "https://cdn.startinblox.com/owl/context.jsonld";
const H = "https://data.test";

export const container = (id: string, members: Record<string, unknown>[]) => ({
    "@context": CONTEXT,
    "@id": id,
    "@type": "ldp:Container",
    "ldp:contains": members,
});

const stub = (path: string, type: string) => ({ "@id": `${H}/${path}`, "@type": type });
const nested = (path: string, members: unknown[]) => ({
    "@id": `${H}/${path}`,
    "@type": "ldp:Container",
    "ldp:contains": members,
});

const photo = { "@id": `${H}/imageurls/1/`, "@type": "foaf:Image", url: "https://img.test/photo.png" };

export function sioldata(): Record<string, Record<string, unknown> & { "ldp:contains": Record<string, unknown>[] }> {
    return {
        organizations: container(`${H}/organizations/`, [
            {
                "@id": `${H}/organizations/6/`,
                "@type": "dfc-b:Organization",
                "dfc-b:name": "Blackdown Hills Orchard",
                "dfc-b:hasDescription": "Pasture-fed livestock.",
                "dfc-b:email": "hello@blackdown.example",
                "dfc-b:logo": null,
                "ofn:logo_url": "https://img.test/logo.png",
                "ofn:contact_name": "Priya Brown",
                "dfc-b:VATnumber": "GB238849696",
                "dfc-b:VATStatus": false,
                "dfc-b:hasAddress": nested("organizations/6/addresses/", [stub("enterprise_addresses/5/", "dfc-b:Address")]),
                "dfc-b:supplies": nested("organizations/6/supplied_products/", [
                    stub("supplied_products/14/", "dfc-b:SuppliedProduct"),
                    stub("supplied_products/15/", "dfc-b:SuppliedProduct"),
                ]),
                "dfc-b:manages": nested("organizations/6/catalog_items/", [stub("catalog_items/117/", "dfc-b:CatalogItem")]),
                "dfc-b:hasSocialMedia": nested("organizations/6/social_medias/", [stub("social_medias/5/", "dfc-b:SocialMedia")]),
                "cqcm:services": nested("organizations/6/services/", [
                    stub("sorgainzation-ervices/1", "cqcm:OrganizationService"),
                ]),
                "cqcm:shippingOptions": nested("organizations/6/shipping_options/", []),
                "dfc-b:hasTemplateSaleSession": nested("organizations/6/template_sale_sessions/", [
                    stub("templatesalesessions/1/", "dfc-b:TemplateSaleSession"),
                ]),
                "dfc-b:coordinatedBy": nested("organizations/6/coordinated_by/", [stub("coordinations/1/", "dfc-b:Coordination")]),
                "dfc-b:affiliatedTo": nested("organizations/6/affiliated_to/", []),
                "dfc-b:isCertifiedBy": nested("organizations/6/certifications/", []),
                "dfc-b:defines": [],
                "vcard:hasPhoto": [{ ...photo }],
                org_categories: nested("organizations/6/org_categories/", [
                    stub("organizationcategorys/2/", "lwa:OrganizationCategory"),
                ]),
                distribution_points: [[-2.3618954, 51.3759993]],
                total_delivery_area: [],
            },
        ]),
        addresses: container(`${H}/organization_addresses/`, [
            {
                "@id": `${H}/enterprise_addresses/5/`,
                "@type": "dfc-b:Address",
                "dfc-b:city": "Bath",
                "dfc-b:latitude": "51.46762",
                "dfc-b:longitude": "-2.38335",
                "dfc-b:postcode": "BA2A 8DB",
            },
        ]),
        products: container(`${H}/supplied_products/`, [
            {
                "@id": `${H}/supplied_products/14/`,
                "@type": "dfc-b:SuppliedProduct",
                "dfc-b:name": "Sourdough Loaf",
                "dfc-b:hasType": "https://github.com/datafoodconsortium/taxonomies/releases/latest/download/productTypes.rdf#local-grocery-store",
                "dfc-b:isVariantOf": { "@id": "https://shop.test/api/dfc/product_groups/361194" },
            },
            { "@id": `${H}/supplied_products/15/`, "@type": "dfc-b:SuppliedProduct", "dfc-b:name": "Strawberries" },
        ]),
        catalogItems: container(`${H}/catalog_items/`, [
            {
                "@id": `${H}/catalog_items/117/`,
                "@type": "dfc-b:CatalogItem",
                "dfc-b:references": stub("supplied_products/14/", "dfc-b:SuppliedProduct"),
                "dfc-b:sku": "SD-1",
                "dfc-b:stockLimitation": 64.0,
                "dfc-b:offeredThrough": nested("catalog_items/117/offers/", [stub("offers/1/", "dfc-b:Offer")]),
            },
        ]),
        offers: container(`${H}/offers/`, [{ "@id": `${H}/offers/1/`, "@type": "dfc-b:Offer", "dfc-b:hasPrice": null }]),
        services: container(`${H}/services/`, [
            { "@id": `${H}/services/4`, "@type": "cqcm:Service", "dfc-b:name": "Venue hire" },
            { "@id": `${H}/services/8`, "@type": "cqcm:Service", "dfc-b:name": "Farm tours" },
        ]),
        organizationServices: container(`${H}/organization_services/`, [
            {
                "@id": `${H}/sorgainzation-ervices/1`,
                "@type": "cqcm:OrganizationService",
                // Trailing slash here, none on the service's own @id
                "cqcm:supplies": stub("services/4/", "cqcm:Service"),
            },
        ]),
        photos: container(`${H}/imageurls/`, [photo]),
        socialMedia: container(`${H}/social_medias/`, [
            {
                "@id": `${H}/social_medias/5/`,
                "@type": "dfc-b:SocialMedia",
                "dfc-b:name": "whatsapp_phone",
                "dfc-b:URL": "https://wa.test/987645",
            },
        ]),
        places: container(`${H}/physicalplaces/`, [
            {
                "@id": `${H}/physicalplaces/5/`,
                "@type": "dfc-b:PhysicalPlace",
                "dfc-b:name": "Farm Gate Shop",
                "dfc-b:URL": "https://blackdown.example/shop",
                "dfc-b:hasAddress": stub("physicalplaceaddresss/1/", "dfc-b:Address"),
                "dfc-b:hasMainContact": null,
                "dfc-b:hasGeoJsonFeature": stub("geofeature/1", "geojson:Feature"),
                is_virtual: false,
                "dfc-b:hosts": [stub("salesessions/1/", "dfc-b:SaleSession")],
                template_sale_sessions: [stub("templatesalesessions/1/", "dfc-b:TemplateSaleSession")],
            },
            {
                "@id": `${H}/physicalplaces/9/`,
                "@type": "dfc-b:PhysicalPlace",
                "dfc-b:name": "Online Shop",
                "dfc-b:hasAddress": null,
                "dfc-b:hasGeoJsonFeature": null,
                is_virtual: true,
                "dfc-b:hosts": [],
                template_sale_sessions: [],
            },
        ]),
        placeAddresses: container(`${H}/physicalplaceaddresss/`, [
            {
                "@id": `${H}/physicalplaceaddresss/1/`,
                "@type": "dfc-b:Address",
                "dfc-b:street": "Farm Lane",
                "dfc-b:city": "Bath",
                "dfc-b:latitude": "51.4",
                "dfc-b:longitude": "-2.3",
            },
        ]),
        saleSessions: container(`${H}/salesessions/`, [
            {
                "@id": `${H}/salesessions/1/`,
                "@type": "dfc-b:SaleSession",
                "dfc-b:startDate": "2026-06-06T08:00:00Z",
                "dfc-b:endDate": "2026-06-06T12:00:00Z",
                "dfc-b:quantity": null,
                "dfc-b:hostedAt": stub("physicalplaces/5/", "dfc-b:PhysicalPlace"),
                "dfc-b:hasOption": nested("salesessions/1/shipping_options/", [
                    stub("shippingoptions/1/", "dfc-b:ShippingOption"),
                ]),
            },
        ]),
        templateSaleSessions: container(`${H}/templatesalesessions/`, [
            {
                "@id": `${H}/templatesalesessions/1/`,
                "@type": "dfc-b:TemplateSaleSession",
                "dfc-b:isTemplateSaleSessionOf": stub("organizations/6/", "dfc-b:Organization"),
                "dfc-b:hostedAt": stub("physicalplaces/5/", "dfc-b:PhysicalPlace"),
                "dfc-b:occursAt": stub("vevents/3", "cal:Vevent"),
            },
        ]),
        shippingOptions: container(`${H}/shippingoptions/`, [
            {
                "@id": `${H}/shippingoptions/1/`,
                "@type": "dfc-b:ShippingOption",
                has_type: "https://raw.githubusercontent.com/datafoodconsortium/ontology/refs/heads/master/src/DFC_BusinessOntology.owl#PickupOption",
                "dfc-b:fee": 0.0,
                "dfc-b:pickedUpAt": stub("physicalplaces/5/", "dfc-b:PhysicalPlace"),
                "dfc-b:deliveredAt": null,
            },
        ]),
        coordinations: container(`${H}/coordinations/`, [
            {
                "@id": `${H}/coordinations/1/`,
                "@type": "dfc-b:Coordination",
                "dfc-b:name": "Bath Saturday Market Hub",
                "dfc-b:marginPercent": 10.0,
                "dfc-b:hasObject": nested("coordinations/1/sale_sessions/", [stub("salesessions/1/", "dfc-b:SaleSession")]),
            },
        ]),
        persons: container(`${H}/persons/`, [
            {
                "@id": `${H}/persons/1/`,
                "@type": "dfc-b:Person",
                "dfc-b:firstName": "Carrot",
                "dfc-b:familyName": "Admin",
                "dfc-b:email": null,
                "dfc-b:mainContactOf": nested("persons/1/places/", []),
                "dfc-b:isMemberOf": [],
                "ofn:logo_url": "https://img.test/carrot.png",
                "ofn:promo_image_url": null,
            },
        ]),
        organizationCategories: container(`${H}/organizationcategorys/`, [
            {
                "@id": `${H}/organizationcategorys/1/`,
                "@type": "lwa:OrganizationCategory",
                "dfc-b:name": "Grains & Cereals",
                organizations: nested("organizationcategorys/1/organizations/", []),
            },
            {
                "@id": `${H}/organizationcategorys/2/`,
                "@type": "lwa:OrganizationCategory",
                "dfc-b:name": "Fruits",
                organizations: nested("organizationcategorys/2/organizations/", [
                    stub("organizations/6/", "dfc-b:Organization"),
                ]),
            },
            {
                "@id": `${H}/organizationcategorys/3/`,
                "@type": "lwa:OrganizationCategory",
                "dfc-b:name": "Eggs",
                // Linked from this end only
                organizations: nested("organizationcategorys/3/organizations/", [
                    stub("organizations/6/", "dfc-b:Organization"),
                ]),
            },
        ]),
        certifications: container(`${H}/certifications/`, [
            {
                "@id": `${H}/certifications/1/`,
                "@type": "dfc-b:Certification",
                "dfc-b:certifies": stub("organizations/6/", "dfc-b:Organization"),
                "dfc-b:operatorid": "GB-ORG-05",
                "dfc-b:certificationScore": "",
                "dfc-b:certiferReference": "AB25822",
            },
        ]),
        vevents: container(`${H}/vevents/`, [
            {
                "@id": `${H}/vevents/3`,
                "@type": "cal:Vevent",
                "ical:dtstart": "2026-11-28T09:00:00Z",
                "ical:dtend": "2026-11-28T15:00:00Z",
                "ical:rrule": "FREQ=WEEKLY;BYDAY=SA",
                "dfc-b:occursAt": `${H}/templatesalesessions/1/`,
                "dfc-b:hasTemplateSaleSession": [stub("templatesalesessions/1/", "dfc-b:TemplateSaleSession")],
            },
        ]),
        features: container(`${H}/geofeatures/`, [
            {
                "@id": `${H}/geofeature/1`,
                "@type": "geojson:Feature",
                "geojson:geometry": { ...stub("points/1/", "geojson:Point"), permissions: ["view"] },
            },
        ]),
        points: container(`${H}/points/`, [
            { "@id": `${H}/points/1/`, "@type": "geojson:Point", coordinates: [-2.3618954, 51.3759993] },
        ]),
        polygons: container(`${H}/polygons/`, [
            {
                "@id": `${H}/polygons/1/`,
                "@type": "geojson:Polygon",
                "geojson:coordinates": [
                    [
                        [-2.4, 51.3],
                        [-2.3, 51.3],
                        [-2.3, 51.4],
                        [-2.4, 51.3],
                    ],
                ],
            },
        ]),
    };
}
