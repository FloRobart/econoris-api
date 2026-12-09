import { z } from "zod";
import { isValidTimeZone } from "../../core/utils/time_zone";



const MONDAY = 1;
const SUNDAY = 7;
const DAYS_PER_WEEK = 7;

/* ISO days of the week: 1 = Monday ... 7 = Sunday */
const ReminderDaysSchema = z.array(z.int().min(MONDAY).max(SUNDAY)).min(1).max(DAYS_PER_WEEK);

/* "HH:MM", from 00:00 to 23:59 */
const ReminderTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);



/*========*/
/* SELECT */
/*========*/
/**
 * The notification settings of a user, shared by all their devices.
 * The days and the time are those of the time zone of the user.
 */
export const NotificationSettingsSchema = z.object({
    /* Reminders to note the expenses */
    reminders_enabled: z.boolean(),
    reminder_days: ReminderDaysSchema,
    reminder_time: ReminderTimeSchema,
    /* 1 = every week, 2 = every other week... up to 4 */
    reminder_week_interval: z.int().min(1).max(4),
    /* Monday of a week with reminders: with an interval above 1 week, the weeks with reminders are counted from it */
    reminder_week_anchor: z.iso.date(),

    /* Money left to spend, a few days before the end of the financial month */
    month_end_enabled: z.boolean(),
    month_end_days_before: z.int().min(5).max(10),

    /* IANA name of the time zone of the user, such as "Europe/Paris" */
    time_zone: z.string().min(1).max(64),
});

/**
 * A user who receives web push notifications: their settings, and what the API already sent them.
 */
export const NotificationRecipientSchema = NotificationSettingsSchema.extend({
    user_id: z.int().min(1),

    last_reminder_sent_on: z.iso.date().nullable(),
    month_end_notified_month_start: z.iso.date().nullable(),
    month_end_checked_on: z.iso.date().nullable(),
});



/*========*/
/* UPDATE */
/*========*/
/**
 * The settings sent by a client. The server chooses the week anchor (see updateNotificationSettings).
 */
export const NotificationSettingsUpdateSchema = NotificationSettingsSchema.omit({
    reminder_week_anchor: true,
}).extend({
    /* Each day once, in the order of the week */
    reminder_days: ReminderDaysSchema.transform(days => [...new Set(days)].sort((first, second) => first - second)),

    time_zone: NotificationSettingsSchema.shape.time_zone.refine(isValidTimeZone),
});
