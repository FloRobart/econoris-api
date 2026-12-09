import { AppError } from "../../core/models/AppError.model";
import { Database, Query } from "../../core/models/Database.model";
import { CalendarDay } from "../../core/utils/calendar_day";
import { NotificationRecipient, NotificationSettings } from "./notification_settings.types";



/* to_char gives the time without its seconds, and the day as it is stored: the pg driver would turn
   a date into a JavaScript Date at midnight in the time zone of the server, which can shift the day */
const SETTINGS_COLUMNS = `
    reminders_enabled,
    reminder_days,
    to_char(reminder_time, 'HH24:MI') AS reminder_time,
    reminder_week_interval,
    to_char(reminder_week_anchor, 'YYYY-MM-DD') AS reminder_week_anchor,
    month_end_enabled,
    month_end_days_before,
    time_zone`;

const INSERT_SETTINGS = `
    INSERT INTO notification_settings (
        user_id,
        reminders_enabled,
        reminder_days,
        reminder_time,
        reminder_week_interval,
        reminder_week_anchor,
        month_end_enabled,
        month_end_days_before,
        time_zone
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`;



/*========*/
/* SELECT */
/*========*/
/**
 * Get the notification settings of a user.
 * @param userId The ID of the user.
 * @returns The settings, or null if the user never saved any.
 * @throws AppError if there is an issue retrieving the settings.
 */
export async function selectNotificationSettings(userId: number): Promise<NotificationSettings | null> {
    try {
        const query = `SELECT ${SETTINGS_COLUMNS} FROM notification_settings WHERE user_id = $1;`;

        const rows = await Database.execute<NotificationSettings>({ text: query, values: [userId] });
        return rows[0] ?? null;
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to retrieve notification settings", 500);
    }
}

/**
 * Get the users who can receive web push notifications: at least one kind of notification enabled,
 * and at least one browser subscribed.
 * @returns Their settings, with what was already sent to them.
 * @throws AppError if there is an issue retrieving the users.
 */
export async function selectWebPushRecipients(): Promise<NotificationRecipient[]> {
    try {
        const query = `
            SELECT
                user_id,
                ${SETTINGS_COLUMNS},
                to_char(last_reminder_sent_on, 'YYYY-MM-DD') AS last_reminder_sent_on,
                to_char(month_end_notified_month_start, 'YYYY-MM-DD') AS month_end_notified_month_start,
                to_char(month_end_checked_on, 'YYYY-MM-DD') AS month_end_checked_on
            FROM notification_settings
            WHERE (reminders_enabled OR month_end_enabled)
            AND EXISTS (SELECT 1 FROM push_subscriptions WHERE push_subscriptions.user_id = notification_settings.user_id);`;

        return await Database.execute<NotificationRecipient>({ text: query, values: [] });
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to retrieve the recipients of the notifications", 500);
    }
}


/*========*/
/* INSERT */
/*========*/
/**
 * Insert the notification settings of a user, unless the user already has some: they are kept.
 * @param userId The ID of the user.
 * @param settings The settings to insert.
 * @throws AppError if there is an issue inserting the settings.
 */
export async function insertNotificationSettingsIfMissing(userId: number, settings: NotificationSettings): Promise<void> {
    try {
        const query = `${INSERT_SETTINGS} ON CONFLICT (user_id) DO NOTHING;`;

        await Database.execute(buildSettingsQuery(query, userId, settings));
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to insert notification settings", 500);
    }
}


/*========*/
/* UPDATE */
/*========*/
/**
 * Save the notification settings of a user: inserted the first time, updated afterwards.
 * What was already sent to the user is kept: a notification is never sent twice.
 * @param userId The ID of the user.
 * @param settings The settings to save.
 * @returns The saved settings.
 * @throws AppError if there is an issue saving the settings.
 */
export async function upsertNotificationSettings(userId: number, settings: NotificationSettings): Promise<NotificationSettings> {
    try {
        const query = `
            ${INSERT_SETTINGS}
            ON CONFLICT (user_id) DO UPDATE SET
                reminders_enabled = EXCLUDED.reminders_enabled,
                reminder_days = EXCLUDED.reminder_days,
                reminder_time = EXCLUDED.reminder_time,
                reminder_week_interval = EXCLUDED.reminder_week_interval,
                reminder_week_anchor = EXCLUDED.reminder_week_anchor,
                month_end_enabled = EXCLUDED.month_end_enabled,
                month_end_days_before = EXCLUDED.month_end_days_before,
                time_zone = EXCLUDED.time_zone
            RETURNING ${SETTINGS_COLUMNS};`;

        const rows = await Database.execute<NotificationSettings>(buildSettingsQuery(query, userId, settings));
        if (rows.length === 0) { throw new AppError("No notification settings saved", 500); }

        return rows[0];
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to save notification settings", 500);
    }
}

/**
 * Remember that the reminder of a day was sent to a user by web push.
 * @param userId The ID of the user.
 * @param day The day of the reminder, in the time zone of the user.
 * @throws AppError if there is an issue updating the settings.
 */
export async function updateLastReminderSentOn(userId: number, day: CalendarDay): Promise<void> {
    try {
        const query = "UPDATE notification_settings SET last_reminder_sent_on = $1 WHERE user_id = $2;";

        await Database.execute({ text: query, values: [day, userId] });
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to update the last reminder sent", 500);
    }
}

/**
 * Remember that the end of the financial month of a user was checked, and which month was notified.
 * @param userId The ID of the user.
 * @param checkedOn The day of the check, in the time zone of the user.
 * @param notifiedMonthStart The first day of the last financial month whose end was notified, or null if none.
 * @throws AppError if there is an issue updating the settings.
 */
export async function updateMonthEndState(userId: number, checkedOn: CalendarDay, notifiedMonthStart: CalendarDay | null): Promise<void> {
    try {
        const query = "UPDATE notification_settings SET month_end_checked_on = $1, month_end_notified_month_start = $2 WHERE user_id = $3;";

        await Database.execute({ text: query, values: [checkedOn, notifiedMonthStart, userId] });
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to update the end of month notification", 500);
    }
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Build a query that inserts the settings of a user, with its values in the order of INSERT_SETTINGS.
 * @param text The text of the query.
 * @param userId The ID of the user.
 * @param settings The settings.
 * @returns The query to execute.
 */
function buildSettingsQuery(text: string, userId: number, settings: NotificationSettings): Query {
    return {
        text,
        values: [
            userId,
            settings.reminders_enabled,
            settings.reminder_days,
            settings.reminder_time,
            settings.reminder_week_interval,
            settings.reminder_week_anchor,
            settings.month_end_enabled,
            settings.month_end_days_before,
            settings.time_zone,
        ],
    };
}
