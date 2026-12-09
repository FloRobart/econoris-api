import { ZodError } from 'zod';
import { AppError } from '../../core/models/AppError.model';
import { CalendarDay, mondayOfWeek } from '../../core/utils/calendar_day';
import { toLocalDateTime } from '../../core/utils/time_zone';
import * as NotificationSettingsRepository from './notification_settings.repository';
import { NotificationRecipientSchema, NotificationSettingsSchema } from './notification_settings.schema';
import { NotificationRecipient, NotificationSettings, NotificationSettingsUpdate } from './notification_settings.types';



/* The settings of a user who never changed them: a reminder on Monday for the expenses of the weekend,
   another on Friday for those of the week, and the money left to spend 7 days before the next salary */
export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettingsUpdate = {
    reminders_enabled: true,
    reminder_days: [1, 5],
    reminder_time: "13:00",
    reminder_week_interval: 1,
    month_end_enabled: true,
    month_end_days_before: 7,
    time_zone: "Europe/Paris",
};



/*========*/
/* SELECT */
/*========*/
/**
 * Get the notification settings of a user: the default ones if the user never saved any.
 * @param userId The ID of the user.
 * @param now The current instant, which places the week anchor of the default settings.
 * @returns The settings.
 * @throws AppError if there is an issue retrieving the settings.
 */
export async function selectNotificationSettings(userId: number, now: Date = new Date()): Promise<NotificationSettings> {
    try {
        const settings = await NotificationSettingsRepository.selectNotificationSettings(userId);

        return NotificationSettingsSchema.parse(settings ?? buildDefaultSettings(now));
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse notification settings", 500) : error;
    }
}

/**
 * Get the users who can receive web push notifications, with what was already sent to them.
 * @returns The recipients.
 * @throws AppError if there is an issue retrieving the recipients.
 */
export async function selectWebPushRecipients(): Promise<NotificationRecipient[]> {
    try {
        const recipients = await NotificationSettingsRepository.selectWebPushRecipients();

        return NotificationRecipientSchema.array().parse(recipients);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse the recipients of the notifications", 500) : error;
    }
}


/*========*/
/* INSERT */
/*========*/
/**
 * Save the default settings of a user who has none, so that the job of the notifications finds the user.
 * The settings already saved are kept.
 * @param userId The ID of the user.
 * @param now The current instant, which places the week anchor.
 * @throws AppError if there is an issue saving the settings.
 */
export async function insertDefaultNotificationSettings(userId: number, now: Date = new Date()): Promise<void> {
    await NotificationSettingsRepository.insertNotificationSettingsIfMissing(userId, buildDefaultSettings(now));
}


/*========*/
/* UPDATE */
/*========*/
/**
 * Save the notification settings of a user.
 * @param userId The ID of the user.
 * @param settingsUpdate The settings sent by the client.
 * @param now The current instant, which places the week anchor when the interval changes.
 * @returns The saved settings, with their week anchor.
 * @throws AppError if there is an issue saving the settings.
 */
export async function updateNotificationSettings(userId: number, settingsUpdate: NotificationSettingsUpdate, now: Date = new Date()): Promise<NotificationSettings> {
    try {
        const currentSettings = await NotificationSettingsRepository.selectNotificationSettings(userId);
        const weekAnchor = chooseWeekAnchor(currentSettings, settingsUpdate, now);

        const savedSettings = await NotificationSettingsRepository.upsertNotificationSettings(userId, { ...settingsUpdate, reminder_week_anchor: weekAnchor });
        return NotificationSettingsSchema.parse(savedSettings);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse notification settings (notification settings saved successfully)", 500) : error;
    }
}

/**
 * Remember that the reminder of a day was sent to a user by web push.
 * @param userId The ID of the user.
 * @param day The day of the reminder, in the time zone of the user.
 * @throws AppError if there is an issue saving it.
 */
export async function updateLastReminderSentOn(userId: number, day: CalendarDay): Promise<void> {
    await NotificationSettingsRepository.updateLastReminderSentOn(userId, day);
}

/**
 * Remember that the end of the financial month of a user was checked, and which month was notified.
 * @param userId The ID of the user.
 * @param checkedOn The day of the check, in the time zone of the user.
 * @param notifiedMonthStart The first day of the last financial month whose end was notified, or null if none.
 * @throws AppError if there is an issue saving it.
 */
export async function updateMonthEndState(userId: number, checkedOn: CalendarDay, notifiedMonthStart: CalendarDay | null): Promise<void> {
    await NotificationSettingsRepository.updateMonthEndState(userId, checkedOn, notifiedMonthStart);
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Build the default settings, whose weeks with reminders start with the current week.
 * @param now The current instant.
 * @returns The default settings.
 */
function buildDefaultSettings(now: Date): NotificationSettings {
    return {
        ...DEFAULT_NOTIFICATION_SETTINGS,
        reminder_week_anchor: currentMonday(DEFAULT_NOTIFICATION_SETTINGS.time_zone, now),
    };
}

/**
 * Choose the week from which the weeks with reminders are counted. It only changes with the interval:
 * a user who changes the days or the time keeps the same weeks. A new interval starts with the current week,
 * so that the next reminder comes as soon as possible.
 * @param currentSettings The settings saved before, or null if none.
 * @param settingsUpdate The new settings.
 * @param now The current instant.
 * @returns The Monday of the first week with reminders.
 */
function chooseWeekAnchor(currentSettings: NotificationSettings | null, settingsUpdate: NotificationSettingsUpdate, now: Date): CalendarDay {
    if (currentSettings?.reminder_week_interval === settingsUpdate.reminder_week_interval) return currentSettings.reminder_week_anchor;

    return currentMonday(settingsUpdate.time_zone, now);
}

/**
 * Find the Monday of the current week, in a time zone.
 * @param timeZone The IANA name of the time zone.
 * @param now The current instant.
 * @returns The Monday of the current week.
 */
function currentMonday(timeZone: string, now: Date): CalendarDay {
    return mondayOfWeek(toLocalDateTime(now, timeZone).day);
}
