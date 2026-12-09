import { addDays, addMonths, daysBetween, firstDayOfMonth, isoDayOfWeek, mondayOfWeek } from '../../../src/core/utils/calendar_day';



/**
 * Calendar day tests: the months overflow like the DateTime of Dart, used by the application.
 */
describe('Calendar day tests', () => {
    it('Adds days across a month and a year', () => {
        expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
        expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    });


    it('Adds months like the application: a missing day overflows on the next month', () => {
        expect(addMonths('2026-12-09', 1)).toBe('2027-01-09');
        expect(addMonths('2026-01-31', 1)).toBe('2026-03-03');
        expect(addMonths('2028-01-31', 1)).toBe('2028-03-02');
        expect(addMonths('2026-03-31', -1)).toBe('2026-03-03');
    });


    it('Finds the first day of a month, a few months away', () => {
        expect(firstDayOfMonth('2026-12-09')).toBe('2026-12-01');
        expect(firstDayOfMonth('2026-12-09', 1)).toBe('2027-01-01');
        expect(firstDayOfMonth('2026-01-31', -1)).toBe('2025-12-01');
    });


    it('Counts the days between two days, negative backwards', () => {
        expect(daysBetween('2026-11-27', '2026-12-27')).toBe(30);
        expect(daysBetween('2026-12-27', '2026-11-27')).toBe(-30);

        /* The change of time at the end of March does not shorten the count */
        expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    });


    it('Finds the ISO day of the week and the Monday of the week', () => {
        expect(isoDayOfWeek('2026-12-07')).toBe(1);
        expect(isoDayOfWeek('2026-12-11')).toBe(5);
        expect(isoDayOfWeek('2026-12-13')).toBe(7);

        expect(mondayOfWeek('2026-12-13')).toBe('2026-12-07');
        expect(mondayOfWeek('2026-12-07')).toBe('2026-12-07');
        expect(mondayOfWeek('2027-01-01')).toBe('2026-12-28');
    });
});
