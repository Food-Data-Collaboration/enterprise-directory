import type { CertificationData } from "#lib/data/ld/mapping.ts";

/** An enterprise's certification, e.g. organic: the certifying body's code and the enterprise's licence number. */
export class Certification {
    id: string = "";
    /** The certifying body's operator code, e.g. "GB-ORG-05". */
    operatorId: string = "";
    /** The certifier's reference for the enterprise, e.g. a licence number. */
    certifierReference: string = "";
    score: string = "";
    /** The certified enterprise (an id; see Directory.enterprise). */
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
