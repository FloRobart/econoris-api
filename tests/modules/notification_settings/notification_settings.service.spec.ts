import * as NotificationSettingsRepository from '../../../src/modules/notification_settings/notification_settings.repository';
import * as NotificationSettingsService from '../../../src/modules/notification_settings/notification_settings.service';
import { NotificationSettings } from '../../../src/modules/notification_settings/notification_settings.types';



jest.mock('../../../src/modules/notification_settings/notification_settings.repository');

const repositoryMock = jest.mocked(NotificationSettingsRepository);

const USER_ID = 42;

/* Wednesday 9 December 2026, 14:00 in Paris: the current week starts on Monday 7 December */
const NOW = new Date('2026-12-09T13:00:00Z');
const CURRENT_MONDAY = '2026-12-07';

const SAVED_SETTINGS: NotificationSettings = {
    ...NotificationSettingsService.DEFAULT_NOTIFICATION_SETTINGS,
    reminder_week_interval: 2,
    reminder_week_anchor: '2026-11-02',
};



/**
 * Notification settings service tests: the default settings and the week anchor.
 */
describe('Notification settings service tests', () => {
    beforeEach(() => {
        repositoryMock.upsertNotificationSettings.mockImplementation(async (_userId, settings) => settings);
    });


    it('Gives the default settings to a user who never saved any', async () => {
        repositoryMock.selectNotificationSettings.mockResolvedValue(null);

        const settings = await NotificationSettingsService.selectNotificationSettings(USER_ID, NOW);

        expect(settings).toEqual({
            reminders_enabled: true,
            reminder_days: [1, 5],
            reminder_time: '13:00',
            reminder_week_interval: 1,
            reminder_week_anchor: CURRENT_MONDAY,
            month_end_enabled: true,
            month_end_days_before: 7,
            time_zone: 'Europe/Paris',
        });
    });


    it('Keeps the weeks with reminders when only the days or the time change', async () => {
        repositoryMock.selectNotificationSettings.mockResolvedValue(SAVED_SETTINGS);

        const { reminder_week_anchor: _anchor, ...settingsUpdate } = SAVED_SETTINGS;
        const settings = await NotificationSettingsService.updateNotificationSettings(USER_ID, { ...settingsUpdate, reminder_days: [3], reminder_time: '18:30' }, NOW);

        expect(settings.reminder_week_anchor).toBe('2026-11-02');
        expect(repositoryMock.upsertNotificationSettings).toHaveBeenCalledWith(USER_ID, expect.objectContaining({ reminder_days: [3], reminder_time: '18:30' }));
    });


    it('Starts the weeks with reminders with the current week when the interval changes', async () => {
        repositoryMock.selectNotificationSettings.mockResolvedValue(SAVED_SETTINGS);

        const { reminder_week_anchor: _anchor, ...settingsUpdate } = SAVED_SETTINGS;
        const settings = await NotificationSettingsService.updateNotificationSettings(USER_ID, { ...settingsUpdate, reminder_week_interval: 3 }, NOW);

        expect(settings.reminder_week_anchor).toBe(CURRENT_MONDAY);
    });


    it('Starts the weeks with reminders with the current week of the time zone of the user', async () => {
        repositoryMock.selectNotificationSettings.mockResolvedValue(null);

        /* Monday 7 December at 01:00 in Paris is still Sunday 6 December in New York */
        const mondayInParis = new Date('2026-12-07T00:00:00Z');
        const settings = await NotificationSettingsService.updateNotificationSettings(
            USER_ID,
            { ...NotificationSettingsService.DEFAULT_NOTIFICATION_SETTINGS, time_zone: 'America/New_York' },
            mondayInParis,
        );

        expect(settings.reminder_week_anchor).toBe('2026-11-30');
    });


    it('Saves the default settings of a new user without replacing saved ones', async () => {
        await NotificationSettingsService.insertDefaultNotificationSettings(USER_ID, NOW);

        expect(repositoryMock.insertNotificationSettingsIfMissing).toHaveBeenCalledWith(USER_ID, expect.objectContaining({ reminder_days: [1, 5], reminder_week_anchor: CURRENT_MONDAY }));
    });
});
