export function idFromUri(uri: string): string {
    if (!URL.canParse(uri)) return "";
    return new URL(uri).pathname.split("/").filter(Boolean).pop() ?? "";
}

export function labelFromUri(uri: string | null | undefined): string {
    const tail = (uri ?? "").split(/[#/]/).filter(Boolean).pop() ?? "";
    const words = tail
        .replace(/([a-z])([A-Z])/g, "$1 $2")
        .replace(/[-_]+/g, " ")
        .trim()
        .toLowerCase();
    return words.charAt(0).toUpperCase() + words.slice(1);
}

export function toDate(value: string | null | undefined): Date | null {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
}
