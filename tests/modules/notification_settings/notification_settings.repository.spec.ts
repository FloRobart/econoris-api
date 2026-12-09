import { Database } from '../../../src/core/models/Database.model';
import * as NotificationSettingsRepository from '../../../src/modules/notification_settings/notification_settings.repository';
import { DEFAULT_NOTIFICATION_SETTINGS } from '../../../src/modules/notification_settings/notification_settings.service';



const USER_ID = 42;
const SETTINGS = { ...DEFAULT_NOTIFICATION_SETTINGS, reminder_week_anchor: '2026-12-07' };



/**
 * Notification settings repository tests: a user only reaches their own settings.
 */
describe('Notification settings repository tests', () => {
    let executeMock: jest.SpyInstance;


    beforeEach(() => {
        executeMock = jest.spyOn(Database, 'execute').mockResolvedValue([SETTINGS]);
    });


    afterEach(() => {
        jest.restoreAllMocks();
    });


    it('Selects only the settings of the user, with the time without its seconds', async () => {
        await NotificationSettingsRepository.selectNotificationSettings(USER_ID);

        const query = executeMock.mock.calls[0][0];
        expect(query.text).toContain('WHERE user_id = $1');
        expect(query.text).toContain("to_char(reminder_time, 'HH24:MI')");
        expect(query.values).toEqual([USER_ID]);
    });


    it('Gives null to a user who never saved any settings', async () => {
        executeMock.mockResolvedValue([]);

        await expect(NotificationSettingsRepository.selectNotificationSettings(USER_ID)).resolves.toBeNull();
    });


    it('Saves the settings of the user, the days as an array', async () => {
        await NotificationSettingsRepository.upsertNotificationSettings(USER_ID, SETTINGS);

        const query = executeMock.mock.calls[0][0];
        expect(query.text).toContain('ON CONFLICT (user_id) DO UPDATE');
        expect(query.values).toEqual([USER_ID, true, [1, 5], '13:00', 1, '2026-12-07', true, 7, 'Europe/Paris']);
    });


    it('Keeps the settings already saved when inserting the default ones', async () => {
        await NotificationSettingsRepository.insertNotificationSettingsIfMissing(USER_ID, SETTINGS);

        expect(executeMock.mock.calls[0][0].text).toContain('ON CONFLICT (user_id) DO NOTHING');
    });


    it('Remembers the reminder sent to the user only', async () => {
        await NotificationSettingsRepository.updateLastReminderSentOn(USER_ID, '2026-12-11');

        expect(executeMock).toHaveBeenCalledWith({ text: expect.stringContaining('WHERE user_id = $2'), values: ['2026-12-11', USER_ID] });
    });
});
