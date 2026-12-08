import { describe, expect, it } from "vitest";
import { planMarkerMotion, type Placement } from "./marker_motion";

const at = (key: string, lng: number, lat: number, members: string[]): Placement => ({
    key,
    lnglat: { lng, lat },
    members,
});

describe("planMarkerMotion", () => {
    it("pops everything in when nothing was shown", () => {
        const { entrances, exits } = planMarkerMotion([], [at("a", 0, 0, ["a"])], new Set());
        expect(entrances.get("a")).toEqual({ kind: "pop", merged: false });
        expect(exits.size).toBe(0);
    });

    it("slides a cluster's children out from it when it splits", () => {
        const before = [at("cluster:1", 1, 1, ["a", "b"])];
        const after = [at("a", 0, 0, ["a"]), at("b", 2, 2, ["b"])];
        const { entrances, exits } = planMarkerMotion(before, after, new Set());
        expect(entrances.get("a")).toEqual({ kind: "slide", from: { lng: 1, lat: 1 } });
        expect(entrances.get("b")).toEqual({ kind: "slide", from: { lng: 1, lat: 1 } });
        expect(exits.get("cluster:1")).toEqual({ kind: "none" });
    });

    it("pulls markers into the cluster they merge into, which pops in", () => {
        const before = [at("a", 0, 0, ["a"]), at("b", 2, 2, ["b"])];
        const after = [at("cluster:1", 1, 1, ["a", "b"])];
        const { entrances, exits } = planMarkerMotion(before, after, new Set());
        expect(entrances.get("cluster:1")).toEqual({ kind: "pop", merged: true });
        expect(exits.get("a")).toEqual({ kind: "merge", to: { lng: 1, lat: 1 } });
        expect(exits.get("b")).toEqual({ kind: "merge", to: { lng: 1, lat: 1 } });
    });

    it("leaves kept markers alone", () => {
        const both = at("a", 0, 0, ["a"]);
        const { entrances, exits } = planMarkerMotion([both], [both], new Set(["a"]));
        expect(entrances.size).toBe(0);
        expect(exits.size).toBe(0);
    });

    it("swaps a replaced marker in place without motion", () => {
        // e.g. a cluster rebuilt with a new id after the filters change
        const { entrances, exits } = planMarkerMotion(
            [at("cluster:1", 1, 1, ["a", "b"])],
            [at("cluster:9", 1, 1, ["a", "b"])],
            new Set(),
        );
        expect(entrances.get("cluster:9")).toEqual({ kind: "none" });
        expect(exits.get("cluster:1")).toEqual({ kind: "none" });
    });

    it("shrinks out markers whose enterprises are no longer shown", () => {
        const { exits } = planMarkerMotion([at("a", 0, 0, ["a"])], [], new Set());
        expect(exits.get("a")).toEqual({ kind: "out" });
    });
});
