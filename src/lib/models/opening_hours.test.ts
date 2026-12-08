import { describe, expect, it } from "vitest";
import { formatTime, mergeSpans, openDays, recurrenceHours, weekHours, type Schedule } from "./opening_hours";
import { Place } from "./place";
import { Vevent } from "./vevent";

const UK = "Europe/London";
const NOW = new Date("2026-12-08T12:00:00Z");

const vevent = (start: string | null, end: string | null, rrule: string | null) =>
    Vevent.fromData({ $id: `vevent/${start}/${rrule}`, start, end, rrule, templateSaleSessionIds: [] });

const schedule = (vevents: Vevent[], timeZone = UK): Schedule => ({ place: new Place(), vevents, timeZone });

/** The week as a { day: hours } object, for short assertions. */
const week = (...vevents: Vevent[]) => Object.fromEntries(weekHours(schedule(vevents), NOW));

const closedExcept = (open: Record<string, string>) => ({
    Monday: "Closed",
    Tuesday: "Closed",
    Wednesday: "Closed",
    Thursday: "Closed",
    Friday: "Closed",
    Saturday: "Closed",
    Sunday: "Closed",
    ...open,
});

const SATURDAYS = vevent("2026-11-28T09:00:00Z", "2026-11-28T15:00:00Z", "FREQ=WEEKLY;BYDAY=SA");

describe("weekHours", () => {
    it("lists every day from Monday, closed unless a vevent covers it", () => {
        const hours = weekHours(schedule([SATURDAYS]), NOW);

        expect(hours.map(([day]) => day)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
        expect(Object.fromEntries(hours)).toEqual(closedExcept({ Saturday: "9:00AM-3:00PM" }));
    });

    it("converts with the offset at the vevent's start, so summer patterns keep their local time", () => {
        expect(week(vevent("2026-06-06T08:00:00Z", "2026-06-06T16:30:00Z", "FREQ=WEEKLY;BYDAY=SA"))).toEqual(
            closedExcept({ Saturday: "9:00AM-5:30PM" }),
        );
    });

    it("reads weekday patterns", () => {
        expect(week(vevent("2026-12-07T08:00:00Z", "2026-12-07T17:30:00Z", "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR"))).toEqual(
            closedExcept({
                Monday: "8:00AM-5:30PM",
                Tuesday: "8:00AM-5:30PM",
                Wednesday: "8:00AM-5:30PM",
                Thursday: "8:00AM-5:30PM",
                Friday: "8:00AM-5:30PM",
            }),
        );
    });

    it("merges several patterns: separate spans in order, overlapping ones joined", () => {
        expect(
            week(
                vevent("2026-12-07T13:00:00Z", "2026-12-07T17:00:00Z", "FREQ=WEEKLY;BYDAY=MO"),
                vevent("2026-12-07T08:00:00Z", "2026-12-07T12:00:00Z", "FREQ=WEEKLY;BYDAY=MO,TU"),
                vevent("2026-12-08T11:00:00Z", "2026-12-08T14:00:00Z", "FREQ=WEEKLY;BYDAY=TU"),
            ),
        ).toEqual(closedExcept({ Monday: "8:00AM-12:00PM, 1:00PM-5:00PM", Tuesday: "8:00AM-2:00PM" }));
    });

    it("moves a pattern to the local day when the zone crosses midnight", () => {
        // 23:30Z on a Saturday is 00:30 on Sunday in BST.
        expect(week(vevent("2026-06-06T23:30:00Z", "2026-06-07T03:00:00Z", "FREQ=WEEKLY;BYDAY=SA"))).toEqual(
            closedExcept({ Sunday: "12:30AM-4:00AM" }),
        );
    });

    it("keeps a span that runs past midnight on its starting day", () => {
        expect(week(vevent("2026-12-04T22:00:00Z", "2026-12-05T02:00:00Z", "FREQ=WEEKLY;BYDAY=FR"))).toEqual(
            closedExcept({ Friday: "10:00PM-2:00AM" }),
        );
    });

    it("opens daily patterns every day, and weekly ones without BYDAY on the start's day", () => {
        expect(Object.values(week(vevent("2026-12-07T09:00:00Z", "2026-12-07T17:00:00Z", "FREQ=DAILY")))).toEqual(
            Array(7).fill("9:00AM-5:00PM"),
        );
        expect(week(vevent("2026-12-09T09:00:00Z", "2026-12-09T12:00:00Z", "FREQ=WEEKLY"))).toEqual(
            closedExcept({ Wednesday: "9:00AM-12:00PM" }),
        );
    });

    it("ignores expired, one-off, monthly and incomplete vevents", () => {
        expect(
            week(
                vevent("2025-01-04T09:00:00Z", "2025-01-04T12:00:00Z", "FREQ=WEEKLY;BYDAY=SA;UNTIL=20251231T000000Z"),
                vevent("2026-12-09T09:00:00Z", "2026-12-09T12:00:00Z", null),
                vevent("2026-12-05T09:00:00Z", "2026-12-05T12:00:00Z", "FREQ=MONTHLY;BYDAY=1SA"),
                vevent(null, "2026-12-07T12:00:00Z", "FREQ=WEEKLY;BYDAY=MO"),
            ),
        ).toEqual(closedExcept({}));
    });

    it("falls back to UK time for an unknown zone", () => {
        expect(weekHours(schedule([SATURDAYS], "Nowhere/Land"), NOW)[5]).toEqual(["Saturday", "9:00AM-3:00PM"]);
    });
});

describe("openDays", () => {
    it("leaves out closed days", () => {
        expect(
            openDays(
                schedule([vevent("2026-12-08T16:00:00Z", "2026-12-08T18:00:00Z", "FREQ=WEEKLY;BYDAY=TU,FR")]),
                NOW,
            ),
        ).toEqual([
            ["Tuesday", "4:00PM-6:00PM"],
            ["Friday", "4:00PM-6:00PM"],
        ]);
        expect(openDays(schedule([]), NOW)).toEqual([]);
    });
});

describe("recurrenceHours", () => {
    /** The pattern text for one rule, starting at 09:00 UK time on Saturday 5 December 2026. */
    const pattern = (rrule: string | null, start = "2026-12-05T09:00:00Z") => {
        const rows = recurrenceHours(schedule([vevent(start, start.replace("T09", "T13"), rrule)]), NOW);
        return rows.map(([text]) => text)[0] ?? null;
    };

    it.each([
        ["FREQ=DAILY", "Every day"],
        ["FREQ=DAILY;INTERVAL=2", "Every 2 days"],
        ["FREQ=WEEKLY;BYDAY=FR", "Every Friday"],
        ["FREQ=WEEKLY;BYDAY=FR,MO,WE", "Every Monday, Wednesday and Friday"],
        ["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR", "Every weekday"],
        ["FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR,SA,SU", "Every day"],
        ["FREQ=WEEKLY;INTERVAL=2;BYDAY=SA", "Every other Saturday"],
        ["FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TU,WE,TH,FR", "Every 2 weeks on weekdays"],
        ["FREQ=WEEKLY;INTERVAL=3;BYDAY=SA", "Every 3 weeks on Saturday"],
        ["FREQ=WEEKLY", "Every Saturday"],
        ["FREQ=MONTHLY;BYDAY=2SA", "Every second Saturday of the month"],
        ["FREQ=MONTHLY;BYDAY=SA;BYSETPOS=2", "Every second Saturday of the month"],
        ["FREQ=MONTHLY;BYDAY=1SA,3SA", "Every first and third Saturday of the month"],
        ["FREQ=MONTHLY;BYDAY=1SA,3SU", "Every first Saturday and third Sunday of the month"],
        ["FREQ=MONTHLY;BYDAY=-1FR", "Every last Friday of the month"],
        ["FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1", "Every last weekday of the month"],
        ["FREQ=MONTHLY;BYMONTHDAY=15", "Every month on the 15th"],
        ["FREQ=MONTHLY;BYMONTHDAY=1,-1", "Every month on the 1st and last day"],
        ["FREQ=MONTHLY", "Every month on the 5th"],
        ["FREQ=MONTHLY;INTERVAL=2;BYDAY=2SA", "Every second Saturday of the month, every other month"],
        ["FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=22", "Every month on the 22nd, every 3 months"],
        ["FREQ=YEARLY", "Every year on 5 December"],
        ["FREQ=YEARLY;INTERVAL=2", "Every 2 years on 5 December"],
        ["FREQ=WEEKLY;BYDAY=SA;UNTIL=20270630T000000Z", "Every Saturday until 30 June 2027"],
    ])("describes %s as %j", (rrule, text) => {
        expect(pattern(rrule)).toBe(text);
    });

    it("dates a one-off that's still to come", () => {
        expect(pattern(null, "2026-12-12T09:00:00Z")).toBe("Saturday 12 December 2026");
    });

    it("gives each pattern's local times", () => {
        expect(recurrenceHours(schedule([SATURDAYS]), NOW)).toEqual([["Every Saturday", "9:00AM-3:00PM"]]);
    });

    it("shares a row between vevents with the same pattern", () => {
        expect(
            recurrenceHours(
                schedule([
                    vevent("2026-12-05T13:00:00Z", "2026-12-05T16:00:00Z", "FREQ=MONTHLY;BYDAY=1SA"),
                    vevent("2026-12-04T15:00:00Z", "2026-12-04T19:00:00Z", "FREQ=WEEKLY;BYDAY=FR"),
                    vevent("2026-12-05T09:00:00Z", "2026-12-05T12:00:00Z", "FREQ=MONTHLY;BYDAY=1SA"),
                ]),
                NOW,
            ),
        ).toEqual([
            ["Every first Saturday of the month", "9:00AM-12:00PM, 1:00PM-4:00PM"],
            ["Every Friday", "3:00PM-7:00PM"],
        ]);
    });

    it("moves weekdays to the local day when the zone crosses midnight", () => {
        expect(pattern("FREQ=WEEKLY;BYDAY=SA", "2026-06-06T23:30:00Z")).toBe("Every Sunday");
    });

    it("leaves out expired patterns and past one-offs, and rules it can't put simply", () => {
        expect(pattern("FREQ=WEEKLY;BYDAY=SA;UNTIL=20251231T000000Z")).toBeNull();
        expect(pattern(null, "2026-11-28T09:00:00Z")).toBeNull();
        expect(pattern("FREQ=HOURLY")).toBeNull();
    });
});

describe("formatTime", () => {
    it("writes 12-hour times with no space before AM/PM", () => {
        expect([0, 30, 510, 720, 750, 1050, 1439, 1440 + 120].map(formatTime)).toEqual([
            "12:00AM",
            "12:30AM",
            "8:30AM",
            "12:00PM",
            "12:30PM",
            "5:30PM",
            "11:59PM",
            "2:00AM",
        ]);
    });
});

describe("mergeSpans", () => {
    it("joins touching spans", () => {
        expect(mergeSpans([{ from: 720, to: 900 }, { from: 480, to: 720 }])).toEqual([{ from: 480, to: 900 }]);
    });
});
