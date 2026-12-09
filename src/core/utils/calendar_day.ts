/**
 * A day of the calendar, written "YYYY-MM-DD", without time nor time zone.
 *
 * The days are computed with UTC dates: a day then always lasts 24 hours, whatever the changes of time
 * of the time zone of the server. Two days compare as strings, in chronological order.
 */
export type CalendarDay = string;



const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;
const SUNDAY_OF_JAVASCRIPT = 0;
const SUNDAY = 7;



/*============*/
/* ARITHMETIC */
/*============*/
/**
 * Adds days to a day.
 * @param day The day to start from
 * @param days The number of days to add, negative to go back
 * @returns The day that many days later
 */
export function addDays(day: CalendarDay, days: number): CalendarDay {
    const date = toUtcDate(day);
    date.setUTCDate(date.getUTCDate() + days);

    return toCalendarDay(date);
}

/**
 * Adds months to a day. A day missing from the month reached overflows on the next month, as with the
 * DateTime of Dart that the application uses: January 31 + 1 month gives March 3 (March 2 in a leap year).
 * @param day The day to start from
 * @param months The number of months to add, negative to go back
 * @returns The same day of the month reached
 */
export function addMonths(day: CalendarDay, months: number): CalendarDay {
    const [year, month, dayOfMonth] = splitCalendarDay(day);

    return toCalendarDay(new Date(Date.UTC(year, month - 1 + months, dayOfMonth)));
}

/**
 * Finds the first day of a month.
 * @param day A day of the reference month
 * @param months The number of months between the reference month and the month wanted
 * @returns The first day of the month wanted
 */
export function firstDayOfMonth(day: CalendarDay, months: number = 0): CalendarDay {
    const [year, month] = splitCalendarDay(day);

    return toCalendarDay(new Date(Date.UTC(year, month - 1 + months, 1)));
}

/**
 * Counts the days from one day to another.
 * @param from The first day
 * @param to The second day
 * @returns The number of days, negative when the second day comes first
 */
export function daysBetween(from: CalendarDay, to: CalendarDay): number {
    return Math.round((toUtcDate(to).getTime() - toUtcDate(from).getTime()) / MILLISECONDS_PER_DAY);
}



/*==========*/
/* WEEKDAYS */
/*==========*/
/**
 * Finds the ISO day of the week of a day.
 * @param day The day
 * @returns 1 for Monday, up to 7 for Sunday
 */
export function isoDayOfWeek(day: CalendarDay): number {
    const javascriptDayOfWeek = toUtcDate(day).getUTCDay();
    if (javascriptDayOfWeek === SUNDAY_OF_JAVASCRIPT) return SUNDAY;

    return javascriptDayOfWeek;
}

/**
 * Finds the Monday of the week of a day.
 * @param day The day
 * @returns The Monday of its week, the day itself for a Monday
 */
export function mondayOfWeek(day: CalendarDay): CalendarDay {
    return addDays(day, 1 - isoDayOfWeek(day));
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Splits a day into its year, its month (1 to 12) and its day of the month.
 * @param day The day
 * @returns The year, the month and the day of the month
 */
function splitCalendarDay(day: CalendarDay): [number, number, number] {
    const [year, month, dayOfMonth] = day.split('-').map(Number);

    return [year, month, dayOfMonth];
}

/**
 * Converts a day into the UTC date at the midnight that starts it.
 * @param day The day
 * @returns The UTC date
 */
function toUtcDate(day: CalendarDay): Date {
    const [year, month, dayOfMonth] = splitCalendarDay(day);

    return new Date(Date.UTC(year, month - 1, dayOfMonth));
}

/**
 * Converts a UTC date into its day.
 * @param date The UTC date
 * @returns The day
 */
function toCalendarDay(date: Date): CalendarDay {
    return date.toISOString().slice(0, 10);
}
