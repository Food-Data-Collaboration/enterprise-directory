import type { VeventData } from "$lib/data/ld/mapping";
import { toDate } from "./uri";

export type Weekday = "MO" | "TU" | "WE" | "TH" | "FR" | "SA" | "SU";

/** The parts of an iCalendar RRULE we read, e.g. "FREQ=WEEKLY;BYDAY=MO,TU". */
export interface Recurrence {
    frequency: string;
    interval: number;
    byDay: Weekday[];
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
    templateSaleSessionIds: string[] = [];

    static fromData(data: VeventData): Vevent {
        const vevent = new Vevent();
        vevent.id = data.$id;
        vevent.start = toDate(data.start);
        vevent.end = toDate(data.end);
        vevent.rrule = data.rrule ?? "";
        vevent.recurrence = Vevent.parseRrule(data.rrule);
        vevent.templateSaleSessionIds = data.templateSaleSessionIds;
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
        return {
            frequency,
            interval: Number.isInteger(interval) && interval > 0 ? interval : 1,
            // Keep the weekday from ordinal forms like "1SA" (first Saturday).
            byDay: (parts.get("BYDAY") ?? "")
                .split(",")
                .map((day) => day.trim().toUpperCase().slice(-2))
                .filter((day): day is Weekday => WEEKDAYS.has(day)),
            count: Number.isInteger(count) && count > 0 ? count : null,
            until: Vevent.parseUntil(parts.get("UNTIL")),
        };
    }

    /** UNTIL is iCalendar basic format, e.g. "20261231T235959Z" or "20261231". */
    static parseUntil(value: string | undefined): Date | null {
        const match = value?.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})Z?)?$/);
        if (!match) return toDate(value);
        const [, year, month, day, hour = "00", minute = "00", second = "00"] = match;
        return toDate(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
    }
}
