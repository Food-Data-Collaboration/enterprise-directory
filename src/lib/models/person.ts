import type { PersonData } from "$lib/data/ld/mapping";

export class Person {
    id: string = "";
    firstName: string = "";
    familyName: string = "";
    fullName: string = "";
    email: string = "";
    phone: string = "";
    logoUrl: string = "";
    /** Places this person is the main contact for. */
    placeIds: string[] = [];

    static fromData(data: PersonData): Person {
        const person = new Person();
        person.id = data.$id;
        person.firstName = data.firstName ?? "";
        person.familyName = data.familyName ?? "";
        person.fullName = [person.firstName, person.familyName].filter(Boolean).join(" ");
        person.email = data.email ?? "";
        person.phone = data.phone ?? "";
        person.logoUrl = data.logo ?? "";
        person.placeIds = data.placeIds;
        return person;
    }
}
