import { isValidTimeZone, toLocalDateTime, toMinutesOfDay } from '../../../src/core/utils/time_zone';



/**
 * Time zone tests: the day and the time of the user, whatever the time zone of the server.
 */
describe('Time zone tests', () => {
    it('Gives the day and the time of an instant in Paris, in winter and in summer', () => {
        expect(toLocalDateTime(new Date('2026-12-09T12:30:00Z'), 'Europe/Paris')).toEqual({ day: '2026-12-09', minutesOfDay: 13 * 60 + 30 });
        expect(toLocalDateTime(new Date('2026-07-01T11:00:00Z'), 'Europe/Paris')).toEqual({ day: '2026-07-01', minutesOfDay: 13 * 60 });
    });


    it('Gives the local day when it differs from the day in UTC', () => {
        expect(toLocalDateTime(new Date('2026-12-09T23:30:00Z'), 'Europe/Paris')).toEqual({ day: '2026-12-10', minutesOfDay: 30 });
        expect(toLocalDateTime(new Date('2026-12-09T03:00:00Z'), 'America/New_York')).toEqual({ day: '2026-12-08', minutesOfDay: 22 * 60 });
    });


    it('Recognizes the known time zones only', () => {
        expect(isValidTimeZone('Europe/Paris')).toBe(true);
        expect(isValidTimeZone('America/Montreal')).toBe(true);
        expect(isValidTimeZone('Mars/Olympus_Mons')).toBe(false);
    });


    it('Converts a time into minutes since midnight', () => {
        expect(toMinutesOfDay('00:00')).toBe(0);
        expect(toMinutesOfDay('13:00')).toBe(780);
        expect(toMinutesOfDay('23:59')).toBe(1439);
    });
});
