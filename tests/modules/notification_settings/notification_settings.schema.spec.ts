import { NotificationSettingsUpdateSchema } from '../../../src/modules/notification_settings/notification_settings.schema';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../../src/modules/notification_settings/notification_settings.service';



/**
 * Notification settings schema tests: the settings that a client can send.
 */
describe('Notification settings schema tests', () => {
    it('Accepts the default settings', () => {
        expect(NotificationSettingsUpdateSchema.parse(DEFAULT_NOTIFICATION_SETTINGS)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
    });


    it('Keeps each day once, in the order of the week', () => {
        const settings = NotificationSettingsUpdateSchema.parse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_days: [5, 1, 5] });

        expect(settings.reminder_days).toEqual([1, 5]);
    });


    it('Refuses a reminder without day, or a day outside the week', () => {
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_days: [] }).success).toBe(false);
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_days: [0] }).success).toBe(false);
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_days: [8] }).success).toBe(false);
    });


    it('Refuses a time that is not "HH:MM"', () => {
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_time: '24:00' }).success).toBe(false);
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_time: '9:00' }).success).toBe(false);
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_time: '13:00:00' }).success).toBe(false);
    });


    it('Refuses an interval of weeks or a number of days before the salary out of their bounds', () => {
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, reminder_week_interval: 5 }).success).toBe(false);
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, month_end_days_before: 4 }).success).toBe(false);
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, month_end_days_before: 11 }).success).toBe(false);
    });


    it('Refuses an unknown time zone', () => {
        expect(NotificationSettingsUpdateSchema.safeParse({ ...DEFAULT_NOTIFICATION_SETTINGS, time_zone: 'Mars/Olympus_Mons' }).success).toBe(false);
    });
});
