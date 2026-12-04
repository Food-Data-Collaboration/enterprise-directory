import { afterEach, describe, expect, it, vi } from "vitest";
import { parseSidebarState } from "./sidebar_state";

describe("parseSidebarState", () => {
    afterEach(() => vi.restoreAllMocks());

    it("accepts every state, ignoring case and whitespace", () => {
        expect(parseSidebarState("NONE")).toBe("none");
        expect(parseSidebarState(" Fixed ")).toBe("fixed");
        expect(parseSidebarState("toggle")).toBe("toggle");
    });

    it("defaults to toggle when unset or blank, without warning", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        expect(parseSidebarState(undefined)).toBe("toggle");
        expect(parseSidebarState(null)).toBe("toggle");
        expect(parseSidebarState("  ")).toBe("toggle");
        expect(warn).not.toHaveBeenCalled();
    });

    it("warns and falls back on an unknown value", () => {
        const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
        expect(parseSidebarState("hidden")).toBe("toggle");
        expect(parseSidebarState("hidden", "fixed")).toBe("fixed");
        expect(warn).toHaveBeenCalledTimes(2);
    });
});
