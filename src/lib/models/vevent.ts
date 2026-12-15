import type { VeventData } from "#lib/data/ld/mapping.ts";
import { toDate } from "./uri";

export type Weekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

/** The parts of an iCalendar RRULE we read, e.g. "FREQ=WEEKLY;BYDAY=MO,TU". */
export interface Recurrence {
    frequency: string;
    interval: number;
    byDay: Weekday[];
    /** BYDAY with its ordinals, e.g. "2SA" (second Saturday) or "-1FR" (last Friday); null for plain "SA". */
    positions: { day: Weekday; ordinal: number | null }[];
    /** Which of the matches in the period, e.g. BYDAY=SA;BYSETPOS=2 is the second Saturday. */
    bySetPos: number[];
    /** Days of the month, e.g. 15 or -1 (the last day). */
    byMonthDay: number[];
    count: number | null;
    until: Date | null;
}

const WEEKDAYS = new Set<string>(["MO", "TU", "WE", "TH", "FR", "SA", "SU"]);

/** A recurring calendar event (iCalendar VEVENT): when template sale sessions happen. */
export class Vevent {
    id: string = "";
    /** The first occurrence. */
    start: Date | null = null;
    end: Date | null = null;
    rrule: string = "";
    recurrence: Recurrence | null = null;

    static fromData(data: VeventData): Vevent {
        const vevent = new Vevent();
        vevent.id = data.$id;
        vevent.start = toDate(data.start);
        vevent.end = toDate(data.end);
        vevent.rrule = data.rrule ?? "";
        vevent.recurrence = Vevent.parseRrule(data.rrule);
        return vevent;
    }

    static parseRrule(rrule: string | null | undefined): Recurrence | null {
        const parts = new Map(
            (rrule ?? "")
                .replace(/^RRULE:/i, "")
                .split(";")
                .map((part) => part.split("=") as [string, string?])
                .filter(([key, value]) => key && value)
                .map(([key, value]) => [key.trim().toUpperCase(), value!.trim()]),
        );
        const frequency = parts.get("FREQ")?.toUpperCase();
        if (!frequency) return null;

        const interval = Number(parts.get("INTERVAL") ?? 1);
        const count = Number(parts.get("COUNT"));
        const positions = (parts.get("BYDAY") ?? "").split(",").flatMap((value) => {
            const match = value.trim().toUpperCase().match(/^([+-]?\d{1,2})?([A-Z]{2})$/);
            if (!match || !WEEKDAYS.has(match[2])) return [];
            return [{ day: match[2] as Weekday, ordinal: match[1] ? Number(match[1]) || null : null }];
        });
        return {
            frequency,
            interval: Number.isInteger(interval) && interval > 0 ? interval : 1,
            // Keep the weekday from ordinal forms like "1SA" (first Saturday).
            byDay: positions.map((position) => position.day),
            positions,
            bySetPos: Vevent.parseIntegers(parts.get("BYSETPOS")),
            byMonthDay: Vevent.parseIntegers(parts.get("BYMONTHDAY")),
            count: Number.isInteger(count) && count > 0 ? count : null,
            until: Vevent.parseUntil(parts.get("UNTIL")),
        };
    }

    /** A comma-separated list of non-zero integers, e.g. "1,-1". */
    static parseIntegers(value: string | undefined): number[] {
        return (value ?? "")
            .split(",")
            .map((each) => Number(each.trim()))
            .filter((each) => Number.isInteger(each) && each !== 0);
    }

        /** UNTIL is iCalendar basic format, e.g. "20261231T235959Z" or "20261231". */
    static parseUntil(value: string | undefined): Date | null {
        const match = value?.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/);
        if (!match) return toDate(value);
        const [, year, month, day, hour = "00", minute = "00", second = "00"] = match;
        return toDate(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
    }
}
