import { CalendarDay } from './calendar_day';



/**
 * The day and the time of an instant, as a clock of a time zone shows them.
 */
export type LocalDateTime = {
    day: CalendarDay;

    /* Minutes since midnight: 13:30 gives 810 */
    minutesOfDay: number;
};



/* Building a formatter is slow: the job of the notifications reuses one for each time zone */
const formattersByTimeZone = new Map<string, Intl.DateTimeFormat>();



/**
 * Checks that a time zone is known, such as "Europe/Paris".
 * @param timeZone The IANA name of the time zone
 * @returns true if the time zone is known
 */
export function isValidTimeZone(timeZone: string): boolean {
    try {
        new Intl.DateTimeFormat('en-US', { timeZone });
        return true;
    } catch {
        return false;
    }
}

/**
 * Finds the day and the time of an instant in a time zone.
 * @param instant The instant
 * @param timeZone The IANA name of the time zone, such as "Europe/Paris"
 * @returns The day and the time that a clock of this time zone shows at this instant
 * @throws RangeError if the time zone is unknown
 */
export function toLocalDateTime(instant: Date, timeZone: string): LocalDateTime {
    const parts = getFormatter(timeZone).formatToParts(instant);
    const partValue = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? '';

    return {
        day: `${partValue('year')}-${partValue('month')}-${partValue('day')}`,
        minutesOfDay: Number(partValue('hour')) * 60 + Number(partValue('minute')),
    };
}

/**
 * Converts a time "HH:MM" into minutes since midnight.
 * @param time The time, such as "13:30"
 * @returns The minutes since midnight, such as 810
 */
export function toMinutesOfDay(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);

    return hours * 60 + minutes;
}



/**
 * Gets the formatter of a time zone, built at its first use.
 * @param timeZone The IANA name of the time zone
 * @returns A formatter that gives the year, the month, the day, the hour and the minute
 */
function getFormatter(timeZone: string): Intl.DateTimeFormat {
    const knownFormatter = formattersByTimeZone.get(timeZone);
    if (knownFormatter) return knownFormatter;

    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
    });
    formattersByTimeZone.set(timeZone, formatter);

    return formatter;
}
