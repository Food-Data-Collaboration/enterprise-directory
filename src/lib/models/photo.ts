import type { PhotoData } from "#lib/data/ld/mapping.ts";

export class Photo {
    id: string = "";
    url: string = "";

    static fromData(data: PhotoData): Photo {
        const photo = new Photo();
        photo.id = data.$id;
        photo.url = data.url ?? "";
        return photo;
    }
}
