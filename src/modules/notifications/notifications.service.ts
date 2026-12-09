import { CalendarDay, daysBetween, isoDayOfWeek, mondayOfWeek } from '../../core/utils/calendar_day';
import * as logger from '../../core/utils/logger';
import { LocalDateTime, toLocalDateTime, toMinutesOfDay } from '../../core/utils/time_zone';
import { selectFinancialMonth } from '../financial_months/financial_months.service';
import { FinancialMonth } from '../financial_months/financial_months.types';
import { buildMonthEndMessage, buildReminderMessage } from '../notification_messages/notification_messages.service';
import * as NotificationSettingsService from '../notification_settings/notification_settings.service';
import { NotificationRecipient } from '../notification_settings/notification_settings.types';
import { sendPushMessageToUser } from '../push_subscriptions/push_subscriptions.service';



/* A notification goes at the time chosen by the user, or a little later if the API was stopped at that time.
   After this delay it is no longer sent: a reminder at an unexpected time would surprise the user */
const SENDING_WINDOW_MINUTES = 60;

const DAYS_PER_WEEK = 7;



/*===================*/
/* DUE NOTIFICATIONS */
/*===================*/
/**
 * Send the web push notifications due at an instant, to every user who receives them.
 * The notifications of a user that fail are logged: the other users still receive theirs.
 * @param now The instant.
 * @throws AppError if there is an issue retrieving the users who receive notifications.
 */
export async function sendDueNotifications(now: Date): Promise<void> {
    const recipients = await NotificationSettingsService.selectWebPushRecipients();

    for (const recipient of recipients) {
        try {
            await sendDueNotificationsOfRecipient(recipient, toLocalDateTime(now, recipient.time_zone));
        } catch (error) {
            logger.error(`Failed to send the notifications of the user ${recipient.user_id} :`, error);
        }
    }
}

/**
 * Send the notifications due to a user.
 * @param recipient The user, with their settings and what was already sent to them.
 * @param localNow The current day and time, in the time zone of the user.
 */
async function sendDueNotificationsOfRecipient(recipient: NotificationRecipient, localNow: LocalDateTime): Promise<void> {
    if (isReminderDue(recipient, localNow)) {
        await sendPushMessageToUser(recipient.user_id, buildReminderMessage(localNow.day));
        await NotificationSettingsService.updateLastReminderSentOn(recipient.user_id, localNow.day);
    }

    if (isMonthEndCheckDue(recipient, localNow)) {
        await checkMonthEnd(recipient, localNow.day);
    }
}


/*===========*/
/* REMINDERS */
/*===========*/
/**
 * Tell whether the reminder to note the expenses is due: on a chosen day, in a week with reminders,
 * at the chosen time, and not already sent that day.
 * @param recipient The user, with their settings and what was already sent to them.
 * @param localNow The current day and time, in the time zone of the user.
 * @returns true if the reminder must be sent now.
 */
export function isReminderDue(recipient: NotificationRecipient, localNow: LocalDateTime): boolean {
    if (!recipient.reminders_enabled) return false;
    if (recipient.last_reminder_sent_on === localNow.day) return false;
    if (!recipient.reminder_days.includes(isoDayOfWeek(localNow.day))) return false;
    if (!isWeekWithReminders(recipient, localNow.day)) return false;

    return isInSendingWindow(recipient.reminder_time, localNow);
}


/*===========*/
/* MONTH END */
/*===========*/
/**
 * Tell whether the end of the financial month must be checked: once a day, at the time of the reminders.
 * @param recipient The user, with their settings and what was already sent to them.
 * @param localNow The current day and time, in the time zone of the user.
 * @returns true if the end of the financial month must be checked now.
 */
export function isMonthEndCheckDue(recipient: NotificationRecipient, localNow: LocalDateTime): boolean {
    if (!recipient.month_end_enabled) return false;
    if (recipient.month_end_checked_on === localNow.day) return false;

    return isInSendingWindow(recipient.reminder_time, localNow);
}

/**
 * Tell whether the money left to spend must be sent: once per financial month, from the chosen number
 * of days before the next salary. It still goes on the next days if it could not go on the first one
 * (API stopped, notification enabled late), until the next salary.
 * @param recipient The user, with their settings and what was already sent to them.
 * @param financialMonth The current financial month of the user.
 * @param daysLeft The number of days before the next salary.
 * @returns true if the money left to spend must be sent now.
 */
export function isMonthEndNotificationDue(recipient: NotificationRecipient, financialMonth: FinancialMonth, daysLeft: number): boolean {
    if (recipient.month_end_notified_month_start === financialMonth.start_date) return false;

    return daysLeft >= 1 && daysLeft <= recipient.month_end_days_before;
}

/**
 * Send the money left to spend if the end of the financial month is near, then remember the check.
 * @param recipient The user, with their settings and what was already sent to them.
 * @param today The current day, in the time zone of the user.
 */
async function checkMonthEnd(recipient: NotificationRecipient, today: CalendarDay): Promise<void> {
    const financialMonth = await selectFinancialMonth(recipient.user_id, today);
    const daysLeft = daysBetween(today, financialMonth.next_start_date);

    if (!isMonthEndNotificationDue(recipient, financialMonth, daysLeft)) {
        await NotificationSettingsService.updateMonthEndState(recipient.user_id, today, recipient.month_end_notified_month_start);
        return;
    }

    await sendPushMessageToUser(recipient.user_id, buildMonthEndMessage(financialMonth, daysLeft));
    await NotificationSettingsService.updateMonthEndState(recipient.user_id, today, financialMonth.start_date);
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Tell whether a day is in a week with reminders: one week out of reminder_week_interval,
 * counted from the week anchor.
 * @param recipient The settings of the user.
 * @param day The day.
 * @returns true if the week of the day has reminders.
 */
function isWeekWithReminders(recipient: NotificationRecipient, day: CalendarDay): boolean {
    const weeksSinceAnchor = daysBetween(mondayOfWeek(recipient.reminder_week_anchor), mondayOfWeek(day)) / DAYS_PER_WEEK;
    const weekInterval = recipient.reminder_week_interval;

    /* The remainder of a negative number is negative in JavaScript: this one also works before the anchor */
    return ((weeksSinceAnchor % weekInterval) + weekInterval) % weekInterval === 0;
}

/**
 * Tell whether the current time is in the sending window of the notifications, which opens at the chosen time.
 * @param time The chosen time, "HH:MM".
 * @param localNow The current day and time, in the time zone of the user.
 * @returns true if the notifications can be sent now.
 */
function isInSendingWindow(time: string, localNow: LocalDateTime): boolean {
    const minutesSinceTime = localNow.minutesOfDay - toMinutesOfDay(time);

    return minutesSinceTime >= 0 && minutesSinceTime < SENDING_WINDOW_MINUTES;
}
