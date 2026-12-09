import { selectFinancialMonth } from '../../../src/modules/financial_months/financial_months.service';
import * as NotificationSettingsService from '../../../src/modules/notification_settings/notification_settings.service';
import { NotificationRecipient } from '../../../src/modules/notification_settings/notification_settings.types';
import { isMonthEndCheckDue, isMonthEndNotificationDue, isReminderDue, sendDueNotifications } from '../../../src/modules/notifications/notifications.service';
import { sendPushMessageToUser } from '../../../src/modules/push_subscriptions/push_subscriptions.service';



/* Only the choice of the notifications is tested: the users, the operations and the sending are replaced by mocks */
jest.mock('../../../src/modules/notification_settings/notification_settings.service', () => ({
    selectWebPushRecipients: jest.fn(),
    updateLastReminderSentOn: jest.fn(),
    updateMonthEndState: jest.fn(),
}));
jest.mock('../../../src/modules/push_subscriptions/push_subscriptions.service', () => ({
    sendPushMessageToUser: jest.fn(),
}));
jest.mock('../../../src/modules/financial_months/financial_months.service', () => ({
    selectFinancialMonth: jest.fn(),
}));

/* The failure is expected: its log would only clutter the output of the tests */
jest.mock('../../../src/core/utils/logger');

const settingsServiceMock = jest.mocked(NotificationSettingsService);
const sendPushMessageToUserMock = jest.mocked(sendPushMessageToUser);
const selectFinancialMonthMock = jest.mocked(selectFinancialMonth);

/* The default settings: Monday and Friday at 13:00, every week, 7 days before the next salary */
const RECIPIENT: NotificationRecipient = {
    user_id: 42,
    reminders_enabled: true,
    reminder_days: [1, 5],
    reminder_time: '13:00',
    reminder_week_interval: 1,
    reminder_week_anchor: '2026-12-07',
    month_end_enabled: true,
    month_end_days_before: 7,
    time_zone: 'Europe/Paris',
    last_reminder_sent_on: null,
    month_end_notified_month_start: null,
    month_end_checked_on: null,
};

const FRIDAY_AT_13_05 = { day: '2026-12-11', minutesOfDay: 13 * 60 + 5 };
const FINANCIAL_MONTH = { start_date: '2026-11-27', next_start_date: '2026-12-27', possible_expenses: 312.4, has_income: true };



/**
 * Notifications service tests: which notifications are due, and when.
 */
describe('Notifications service tests', () => {
    it('Sends the reminder on a chosen day, from the chosen time and during one hour', () => {
        expect(isReminderDue(RECIPIENT, FRIDAY_AT_13_05)).toBe(true);
        expect(isReminderDue(RECIPIENT, { day: '2026-12-11', minutesOfDay: 12 * 60 + 59 })).toBe(false);
        expect(isReminderDue(RECIPIENT, { day: '2026-12-11', minutesOfDay: 14 * 60 })).toBe(false);
    });


    it('Does not send the reminder on another day, twice a day, or when disabled', () => {
        expect(isReminderDue(RECIPIENT, { ...FRIDAY_AT_13_05, day: '2026-12-10' })).toBe(false);
        expect(isReminderDue({ ...RECIPIENT, last_reminder_sent_on: '2026-12-11' }, FRIDAY_AT_13_05)).toBe(false);
        expect(isReminderDue({ ...RECIPIENT, reminders_enabled: false }, FRIDAY_AT_13_05)).toBe(false);
    });


    it('Sends the reminder one week out of two, counted from the week anchor', () => {
        const everyOtherWeek = { ...RECIPIENT, reminder_week_interval: 2 };

        expect(isReminderDue(everyOtherWeek, FRIDAY_AT_13_05)).toBe(true);
        expect(isReminderDue(everyOtherWeek, { ...FRIDAY_AT_13_05, day: '2026-12-18' })).toBe(false);
        expect(isReminderDue(everyOtherWeek, { ...FRIDAY_AT_13_05, day: '2026-12-25' })).toBe(true);

        /* Also before the anchor */
        expect(isReminderDue(everyOtherWeek, { ...FRIDAY_AT_13_05, day: '2026-11-27' })).toBe(true);
        expect(isReminderDue(everyOtherWeek, { ...FRIDAY_AT_13_05, day: '2026-12-04' })).toBe(false);
    });


    it('Checks the end of the financial month once a day, at the time of the reminders', () => {
        const wednesdayAt13 = { day: '2026-12-09', minutesOfDay: 13 * 60 };

        expect(isMonthEndCheckDue(RECIPIENT, wednesdayAt13)).toBe(true);
        expect(isMonthEndCheckDue({ ...RECIPIENT, month_end_checked_on: '2026-12-09' }, wednesdayAt13)).toBe(false);
        expect(isMonthEndCheckDue({ ...RECIPIENT, month_end_enabled: false }, wednesdayAt13)).toBe(false);
    });


    it('Sends the money left to spend once per financial month, from the chosen number of days before the salary', () => {
        expect(isMonthEndNotificationDue(RECIPIENT, FINANCIAL_MONTH, 8)).toBe(false);
        expect(isMonthEndNotificationDue(RECIPIENT, FINANCIAL_MONTH, 7)).toBe(true);

        /* Still sent on the next days if it could not be sent before */
        expect(isMonthEndNotificationDue(RECIPIENT, FINANCIAL_MONTH, 3)).toBe(true);

        expect(isMonthEndNotificationDue({ ...RECIPIENT, month_end_notified_month_start: '2026-11-27' }, FINANCIAL_MONTH, 7)).toBe(false);
        expect(isMonthEndNotificationDue(RECIPIENT, FINANCIAL_MONTH, 0)).toBe(false);
    });


    it('Sends the due notifications and remembers them', async () => {
        settingsServiceMock.selectWebPushRecipients.mockResolvedValue([RECIPIENT]);
        selectFinancialMonthMock.mockResolvedValue({ ...FINANCIAL_MONTH, next_start_date: '2026-12-18' });

        /* Friday 11 December 2026 at 13:05 in Paris: the reminder of the week, and 7 days before the salary */
        await sendDueNotifications(new Date('2026-12-11T12:05:00Z'));

        expect(sendPushMessageToUserMock).toHaveBeenCalledWith(42, expect.objectContaining({ title: 'Notez vos dépenses de la semaine' }));
        expect(sendPushMessageToUserMock).toHaveBeenCalledWith(42, expect.objectContaining({ title: 'Fin du mois dans 7 jours' }));
        expect(settingsServiceMock.updateLastReminderSentOn).toHaveBeenCalledWith(42, '2026-12-11');
        expect(settingsServiceMock.updateMonthEndState).toHaveBeenCalledWith(42, '2026-12-11', '2026-11-27');
    });


    it('Remembers the check of the end of the month without sending when it is not near', async () => {
        settingsServiceMock.selectWebPushRecipients.mockResolvedValue([{ ...RECIPIENT, reminders_enabled: false }]);
        selectFinancialMonthMock.mockResolvedValue(FINANCIAL_MONTH);

        await sendDueNotifications(new Date('2026-12-11T12:05:00Z'));

        expect(sendPushMessageToUserMock).not.toHaveBeenCalled();
        expect(settingsServiceMock.updateMonthEndState).toHaveBeenCalledWith(42, '2026-12-11', null);
    });


    it('Still sends the notifications of the next users when one of them fails', async () => {
        settingsServiceMock.selectWebPushRecipients.mockResolvedValue([
            { ...RECIPIENT, user_id: 1, month_end_enabled: false },
            { ...RECIPIENT, user_id: 2, month_end_enabled: false },
        ]);
        sendPushMessageToUserMock.mockRejectedValueOnce(new Error('Database down')).mockResolvedValue(undefined);

        await expect(sendDueNotifications(new Date('2026-12-11T12:05:00Z'))).resolves.toBeUndefined();

        expect(sendPushMessageToUserMock).toHaveBeenCalledWith(2, expect.anything());
        expect(settingsServiceMock.updateLastReminderSentOn).toHaveBeenCalledWith(2, '2026-12-11');
        expect(settingsServiceMock.updateLastReminderSentOn).not.toHaveBeenCalledWith(1, expect.anything());
    });
});
