import type { CertificationData } from "#lib/data/ld/mapping.ts";

export class Certification {
    id: string = "";
    operatorId: string = "";
    certifierReference: string = "";
    score: string = "";
    organizationId: string | null = null;

    static fromData(data: CertificationData): Certification {
        const certification = new Certification();
        certification.id = data.$id;
        certification.operatorId = data.operatorId ?? "";
        certification.certifierReference = data.certifierReference ?? "";
        certification.score = data.score ?? "";
        certification.organizationId = data.organizationId;
        return certification;
    }
}
