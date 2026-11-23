/** The last path segment of a URI, e.g. ".../organizations/6/" → "6". */
export function idFromUri(uri: string): string {
    if (!URL.canParse(uri)) return "";
    return new URL(uri).pathname.split("/").filter(Boolean).pop() ?? "";
}

/**
 * A readable label from a taxonomy URI or machine name, e.g.
 * ".../productTypes.rdf#local-grocery-store" → "Local grocery store",
 * "...owl#PickupOption" → "Pickup option", "whatsapp_phone" → "Whatsapp phone".
 */
export function labelFromUri(uri: string | null | undefined): string {
    const tail = (uri ?? "").split(/[#/]/).filter(Boolean).pop() ?? "";
    const words = tail
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[-_]+/g, " ")
        .trim()
        .toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

/** A date from an ISO string, or null when missing or unparseable. */
export function toDate(value: string | null | undefined): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
