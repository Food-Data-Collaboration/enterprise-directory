import type { SocialMediaData } from "#lib/data/ld/mapping.ts";
import { labelFromUri } from "./uri";

export class SocialMedia {
    id: string = "";
    /** Machine name as served, e.g. "whatsapp_phone". */
    name: string = "";
    /** Readable name, e.g. "Whatsapp phone". */
    label: string = "";
    url: string = "";

    static fromData(data: SocialMediaData): SocialMedia {
        const social = new SocialMedia();
        social.id = data.$id;
        social.name = data.name ?? "";
        social.label = labelFromUri(data.name);
        social.url = data.url ?? "";
        return social;
    }
}
