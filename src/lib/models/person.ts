import type { PersonData } from "#lib/data/ld/mapping.ts";

export class Person {
    id: string = "";
    firstName: string = "";
    familyName: string = "";
    fullName: string = "";
    email: string = "";
    phone: string = "";
    logoUrl: string = "";
    promoImage: string = "";
    /** Places this person is the main contact for. */
    placeIds: string[] = [];
    /** Enterprises this person is a member of (ids; see Directory.enterprise). */
    organizationIds: string[] = [];

    static fromData(data: PersonData): Person {
        const person = new Person();
        person.id = data.$id;
        person.firstName = data.firstName ?? "";
        person.familyName = data.familyName ?? "";
        person.fullName = [person.firstName, person.familyName].filter(Boolean).join(" ");
        person.email = data.email ?? "";
        person.phone = data.phone ?? "";
        person.logoUrl = data.logo ?? data.logoUrl ?? "";
        person.promoImage = data.promoImage ?? "";
        person.placeIds = data.placeIds;
        person.organizationIds = data.organizationIds;
        return person;
    }
}
