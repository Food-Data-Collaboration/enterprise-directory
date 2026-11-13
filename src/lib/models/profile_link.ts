export type ProfileKind = "enterprise" | "product";

export interface ProfileRef {
    kind: ProfileKind;
    id: string;
}

const KINDS: readonly string[] = ["enterprise", "product"] satisfies ProfileKind[];

export function profileAttributes(profile: ProfileRef | undefined) {
    return profile
        ? { "data-profile-kind": profile.kind, "data-profile-id": profile.id }
        : {};
}

export function profileFromClick(event: MouseEvent): ProfileRef | null {
    for (const target of event.composedPath()) {
        if (!(target instanceof HTMLAnchorElement)) continue;

        const kind = target.dataset.profileKind;
        const id = target.dataset.profileId;
        return kind && id && KINDS.includes(kind) ? { kind: kind as ProfileKind, id } : null;
    }
    return null;
}
