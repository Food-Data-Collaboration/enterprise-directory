import type { LngLat } from "./config";

/** A marker on the map: where it is and which enterprises (ids) it stands for. */
export interface Placement {
    key: string;
    lnglat: LngLat;
    members: string[];
}

/**
 * How a new marker arrives:
 * - `pop`: springs in where it is. It's new, or it's a cluster that several markers merged into.
 * - `slide`: moves out from `from`, where its enterprises were shown before (a cluster split).
 * - `none`: its enterprises were already shown at this spot, so it appears without motion.
 */
export type Entrance = { kind: "pop"; merged: boolean } | { kind: "slide"; from: LngLat } | { kind: "none" };

/**
 * How an old marker leaves:
 * - `merge`: it's pulled into `to`, the marker that now holds its enterprises.
 * - `out`: none of its enterprises are shown any more, so it shrinks away.
 * - `none`: it's removed at once (it split, or the marker replacing it is in the same spot).
 */
export type Exit = { kind: "merge"; to: LngLat } | { kind: "out" } | { kind: "none" };

const same = (a: LngLat, b: LngLat) => a.lng === b.lng && a.lat === b.lat;

/** The distinct placements holding any of the members. */
function holders(members: string[], byMember: Map<string, Placement>): Placement[] {
    return [...new Set(members.flatMap((member) => byMember.get(member) ?? []))];
}

function byMember(placements: Placement[]): Map<string, Placement> {
    return new Map(placements.flatMap((placement) => placement.members.map((member) => [member, placement] as const)));
}

/**
 * Pairs the markers shown before a re-cluster with those shown after, so each change can
 * animate from or to where its enterprises are. `kept` markers are in both and don't move.
 */
export function planMarkerMotion(
    before: Placement[],
    after: Placement[],
    kept: Set<string>,
): { entrances: Map<string, Entrance>; exits: Map<string, Exit> } {
    const wasAt = byMember(before);
    const nowAt = byMember(after);

    const entrances = new Map<string, Entrance>();
    for (const placement of after) {
        if (kept.has(placement.key)) continue;
        const origins = holders(placement.members, wasAt);
        if (origins.length === 0) entrances.set(placement.key, { kind: "pop", merged: false });
        else if (origins.length > 1) entrances.set(placement.key, { kind: "pop", merged: true });
        else if (same(origins[0].lnglat, placement.lnglat)) entrances.set(placement.key, { kind: "none" });
        else entrances.set(placement.key, { kind: "slide", from: origins[0].lnglat });
    }

    const exits = new Map<string, Exit>();
    for (const placement of before) {
        if (kept.has(placement.key)) continue;
        const targets = holders(placement.members, nowAt);
        if (targets.length === 0) exits.set(placement.key, { kind: "out" });
        else if (targets.length > 1 || same(targets[0].lnglat, placement.lnglat)) exits.set(placement.key, { kind: "none" });
        else exits.set(placement.key, { kind: "merge", to: targets[0].lnglat });
    }

    return { entrances, exits };
}

// Web Animations on the marker's inner element: MapLibre owns the outer element's transform.

/** Overshoots slightly, which gives both the spring and the magnetic snap. */
const SPRING = "cubic-bezier(0.34, 1.56, 0.64, 1)";
/** Accelerates, as if pulled in. */
const PULL = "cubic-bezier(0.55, 0, 0.85, 0.35)";

export const MERGE_MS = 260;

export const prefersReducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

export function popIn(element: HTMLElement, delay = 0): Animation {
    return element.animate(
        [
            { transform: "scale(0)", opacity: 0 },
            { transform: "scale(1)", opacity: 1 },
        ],
        { duration: 450, delay, easing: SPRING, fill: "backwards" },
    );
}

/** From `dx, dy` pixels away to where it belongs. */
export function slideIn(element: HTMLElement, dx: number, dy: number): void {
    element.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(0.8)` }, { transform: "none" }],
        { duration: 450, easing: SPRING },
    );
}

/** Towards `dx, dy` pixels away, fading; resolves when done. */
export function pullOut(element: HTMLElement, dx: number, dy: number): Promise<unknown> {
    return element.animate(
        [
            { transform: "none", opacity: 1 },
            { transform: `translate(${dx}px, ${dy}px) scale(0.6)`, opacity: 0 },
        ],
        { duration: MERGE_MS, easing: PULL, fill: "forwards" },
    ).finished;
}

export function shrinkOut(element: HTMLElement): Promise<unknown> {
    return element.animate(
        [
            { transform: "scale(1)", opacity: 1 },
            { transform: "scale(0)", opacity: 0 },
        ],
        { duration: 160, easing: "ease-in", fill: "forwards" },
    ).finished;
}
