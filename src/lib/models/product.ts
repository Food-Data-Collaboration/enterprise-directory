import type { ProductData } from "#lib/data/ld/mapping.ts";
import { idFromUri, labelFromUri } from "./uri";

export class Product {
    id: string = "";
    name: string = "";
    description: string = "";
    /** Taxonomy URI as served, e.g. ".../productTypes.rdf#vegetable". */
    type: string = "";
    /** Readable product type, e.g. "Vegetable". */
    typeLabel: string = "";
    image: string = "";
    url: string = "";
    /** The product group this is a variant of (an external URI; groups aren't served yet). */
    variantOfId: string = "";
    profileId: string = "";
    enterpriseId: string = "";
    enterpriseName: string = "";

    static fromData(data: ProductData, enterpriseId: string, enterpriseName: string): Product {
        const product = new Product();

        if (!data.name)
            return product;

        product.id = data.$id;
        product.name = data.name;
        product.description = data.description ?? "";
        product.type = data.type ?? "";
        product.typeLabel = labelFromUri(data.type);
        product.image = data.image ?? "";
        product.url = data.url ?? "";
        product.variantOfId = data.variantOfId ?? "";
        product.enterpriseId = enterpriseId;
        product.enterpriseName = enterpriseName;
        product.profileId = idFromUri(product.id);

        return product;
    }
}
