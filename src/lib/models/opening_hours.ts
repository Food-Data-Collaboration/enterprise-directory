import type { Place } from "./place";
import type { Recurrence, Vevent, Weekday } from "./vevent";

/** Every pattern at one place, and the zone to show its times in. Formatted by the functions below. */
export interface Schedule {
    place: Place;
    vevents: Vevent[];
    timeZone: string;
}

export type DayName = "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday";

/** A label and its times, e.g. ["Monday", "8:00AM-5:30PM"] or ["Every Friday", "9:00AM-1:00PM"]. */
export type HoursRow = [label: string, time: string];

/** A week from Monday, e.g. [["Monday", "8:00AM-5:30PM"], ["Tuesday", "Closed"], …]. */
export type OpeningHours = [DayName, string][];

/** Minutes from local midnight; `to` passes 1440 when a span runs past midnight. */
export interface Span {
    from: number;
    to: number;
}

/** Where enterprises are when the data doesn't say. */
export const DEFAULT_TIME_ZONE = "Europe/London";
export const CLOSED = "Closed";

const WEEK: [Weekday, DayName][] = [
    ["MO", "Monday"],
    ["TU", "Tuesday"],
    ["WE", "Wednesday"],
    ["TH", "Thursday"],
    ["FR", "Friday"],
    ["SA", "Saturday"],
    ["SU", "Sunday"],
];
const NAMES = new Map(WEEK);
const MONDAY_FIRST = WEEK.map(([day]) => day);

/** In Date.getUTCDay() order. */
const FROM_SUNDAY: Weekday[] = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
const SHORT_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const WEEKDAYS: Weekday[] = ["MO", "TU", "WE", "TH", "FR"];
const DAY = 24 * 60;

const ORDINALS = new Map([
    [1, "first"],
    [2, "second"],
    [3, "third"],
    [4, "fourth"],
    [5, "fifth"],
    [-1, "last"],
    [-2, "second to last"],
]);

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
    let format = formatters.get(timeZone);
    if (!format) {
        const options = {
            weekday: "short",
            day: "numeric",
            month: "long",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            hourCycle: "h23",
        } as const;
        try {
            format = new Intl.DateTimeFormat("en-US", { ...options, timeZone });
        } catch {
            // An unknown zone name; fall back rather than break the profile.
            format = new Intl.DateTimeFormat("en-US", { ...options, timeZone: DEFAULT_TIME_ZONE });
        }
        formatters.set(timeZone, format);
    }
    return format;
}

interface Local {
    /** 0 = Sunday. */
    day: number;
    minutes: number;
    /** e.g. "5 December 2026". */
    date: string;
    dayOfMonth: number;
    /** e.g. "5 December". */
    dayAndMonth: string;
}

/** `date` as seen in `timeZone`. */
function local(date: Date, timeZone: string): Local {
    const parts = Object.fromEntries(formatter(timeZone).formatToParts(date).map((part) => [part.type, part.value]));
    return {
        day: SHORT_NAMES.indexOf(parts.weekday),
        minutes: (Number(parts.hour) % 24) * 60 + Number(parts.minute),
        date: `${parts.day} ${parts.month} ${parts.year}`,
        dayOfMonth: Number(parts.day),
        dayAndMonth: `${parts.day} ${parts.month}`,
    };
}

/** One vevent in local time, if it's complete and not over. */
export interface LocalVevent {
    recurrence: Recurrence | null;
    start: Local;
    span: Span;
    /** Moves a UTC weekday (BYDAY counts in UTC, like the start) to the local one. */
    toLocal: (day: Weekday) => Weekday;
}

export function localVevent({ start, end, recurrence }: Vevent, timeZone: string, now: Date): LocalVevent | null {
    if (!start || !end) return null;
    if (recurrence ? recurrence.until && recurrence.until < now : end < now) return null;

    const from = local(start, timeZone);
    const to = local(end, timeZone);
    // e.g. 23:30Z on a Saturday is 00:30 on Sunday in BST.
    const shift = from.day - start.getUTCDay();
    return {
        recurrence,
        start: from,
        span: { from: from.minutes, to: to.minutes > from.minutes ? to.minutes : to.minutes + DAY },
        toLocal: (day) => FROM_SUNDAY[(FROM_SUNDAY.indexOf(day) + shift + 7) % 7],
    };
}

/**
 * The spans each weekday is open, in local time. Times are converted with the offset at each
 * vevent's start, which recovers the wall-clock time the enterprise entered whatever the season.
 * Only current weekly or daily patterns count as opening hours.
 */
export function weeklySpans(vevents: readonly Vevent[], timeZone: string, now: Date = new Date()): Map<Weekday, Span[]> {
    const spans = new Map<Weekday, Span[]>();

    for (const vevent of vevents) {
        const each = localVevent(vevent, timeZone, now);
        const recurrence = each?.recurrence;
        if (!each || !recurrence || (recurrence.frequency !== "WEEKLY" && recurrence.frequency !== "DAILY")) continue;

        const days =
            recurrence.byDay.length > 0
                ? recurrence.byDay.map(each.toLocal)
                : recurrence.frequency === "DAILY"
                  ? MONDAY_FIRST
                  : [FROM_SUNDAY[each.start.day]];

        for (const day of new Set(days)) spans.set(day, [...(spans.get(day) ?? []), each.span]);
    }

    return spans;
}

/** Overlapping or touching spans as one, in order. */
export function mergeSpans(spans: readonly Span[]): Span[] {
    const merged: Span[] = [];
    for (const span of [...spans].sort((a, b) => a.from - b.from || a.to - b.to)) {
        const last = merged.at(-1);
        if (last && span.from <= last.to) last.to = Math.max(last.to, span.to);
        else merged.push({ ...span });
    }
    return merged;
}

/** e.g. 510 → "8:30AM", 720 → "12:00PM", 0 → "12:00AM". */
export function formatTime(minutes: number): string {
    const time = ((minutes % DAY) + DAY) % DAY;
    const hour = Math.floor(time / 60);
    return `${hour % 12 || 12}:${String(time % 60).padStart(2, "0")}${hour < 12 ? "AM" : "PM"}`;
}

/** e.g. "8:00AM-12:00PM, 1:00PM-5:00PM". */
function formatSpans(spans: readonly Span[]): string {
    return mergeSpans(spans)
        .map((span) => `${formatTime(span.from)}-${formatTime(span.to)}`)
        .join(", ");
}

export function formatWeek(spans: Map<Weekday, Span[]>): OpeningHours {
    return WEEK.map(([day, name]) => [name, spans.has(day) ? formatSpans(spans.get(day)!) : CLOSED]);
}

/** All seven days from Monday, "Closed" where nothing's on: explicit, for shops. */
export function weekHours({ vevents, timeZone }: Schedule, now: Date = new Date()): OpeningHours {
    return formatWeek(weeklySpans(vevents, timeZone, now));
}

/** Only the days with hours: concise, for things like pick-up times. */
export function openDays(schedule: Schedule, now: Date = new Date()): OpeningHours {
    return weekHours(schedule, now).filter(([, time]) => time !== CLOSED);
}

/**
 * Each pattern in words with its times, e.g. ["Every second Saturday of the month", "9:00AM-1:00PM"]:
 * for sporadic things like markets. Vevents with the same pattern share a row.
 */
export function recurrenceHours({ vevents, timeZone }: Schedule, now: Date = new Date()): HoursRow[] {
    const rows = new Map<string, Span[]>();
    for (const vevent of vevents) {
        const each = localVevent(vevent, timeZone, now);
        const pattern = each && describe(each, timeZone, now);
        if (pattern) rows.set(pattern, [...(rows.get(pattern) ?? []), each.span]);
    }
    return [...rows].map(([pattern, spans]) => [pattern, formatSpans(spans)]);
}

/** "a", "a and b", "a, b and c". */
function list(items: readonly string[]): string {
    return items.length > 1 ? `${items.slice(0, -1).join(", ")} and ${items.at(-1)}` : (items[0] ?? "");
}

function ordinal(position: number): string {
    return ORDINALS.get(position) ?? `${position}${suffix(position)}`;
}

/** e.g. 1 → "1st", 22 → "22nd", -1 → "last day". */
function dayOfMonth(day: number): string {
    return day === -1 ? "last day" : day < 0 ? `${ordinal(day)} day` : `${day}${suffix(day)}`;
}

function suffix(number: number): string {
    const n = Math.abs(number);
    if (n % 100 >= 11 && n % 100 <= 13) return "th";
    return ["th", "st", "nd", "rd"][n % 10] ?? "th";
}

/** e.g. "Monday, Wednesday and Friday", "weekday" for Monday to Friday, "day" for all seven. */
function dayList(days: readonly Weekday[]): string {
    const unique = MONDAY_FIRST.filter((day) => days.includes(day));
    if (unique.length === 7) return "day";
    if (unique.length === 5 && WEEKDAYS.every((day) => unique.includes(day))) return "weekday";
    return list(unique.map((day) => NAMES.get(day)!));
}

/** The pattern in words, e.g. "Every second Saturday of the month"; null for rules we can't put simply. */
export function describe({ recurrence, start, toLocal }: LocalVevent, timeZone: string, now: Date = new Date()): string | null {
    if (!recurrence) return `${NAMES.get(FROM_SUNDAY[start.day])} ${start.date}`;

    const { frequency, interval } = recurrence;
    const days = recurrence.byDay.length > 0 ? recurrence.byDay.map(toLocal) : [FROM_SUNDAY[start.day]];
    let text: string | null = null;

    if (frequency === "DAILY" && recurrence.byDay.length === 0) {
        text = interval === 1 ? "Every day" : `Every ${interval} days`;
    } else if (frequency === "WEEKLY" || frequency === "DAILY") {
        const named = dayList(days);
        const plural = named === "weekday" || named === "day" ? `${named}s` : named;
        text =
            interval === 1
                ? `Every ${named}`
                : interval === 2 && plural === named
                  ? `Every other ${named}`
                  : `Every ${interval} weeks on ${plural}`;
    } else if (frequency === "MONTHLY") {
        const ordinals = recurrence.positions.filter((position) => position.ordinal !== null);
        if (ordinals.length > 0) {
            // e.g. 1SA,3SA → "first and third Saturday"; 1SA,3SU → "first Saturday and third Sunday".
            const byDay = new Map<Weekday, number[]>();
            for (const { day, ordinal: position } of ordinals)
                byDay.set(toLocal(day), [...(byDay.get(toLocal(day)) ?? []), position!]);
            const parts = [...byDay].map(([day, positions]) => `${list(positions.map(ordinal))} ${NAMES.get(day)}`);
            text = `Every ${list(parts)} of the month`;
        } else if (recurrence.byDay.length > 0 && recurrence.bySetPos.length > 0) {
            text = `Every ${list(recurrence.bySetPos.map(ordinal))} ${dayList(days)} of the month`;
        } else if (recurrence.byDay.length > 0) {
            text = `Every ${dayList(days)}`;
        } else {
            const monthDays = recurrence.byMonthDay.length > 0 ? recurrence.byMonthDay : [start.dayOfMonth];
            text = `Every month on the ${list(monthDays.map(dayOfMonth))}`;
        }
        if (interval > 1) text += interval === 2 ? ", every other month" : `, every ${interval} months`;
    } else if (frequency === "YEARLY") {
        text = interval === 1 ? `Every year on ${start.dayAndMonth}` : `Every ${interval} years on ${start.dayAndMonth}`;
    }

    if (text && recurrence.until && recurrence.until > now) text += ` until ${local(recurrence.until, timeZone).date}`;
    return text;
}
