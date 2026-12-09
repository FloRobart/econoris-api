import { isWebPushEnabled } from '../push/web_push';
import { sendDueNotifications } from '../../modules/notifications/notifications.service';



/**
 * Send the web push notifications due now: the reminders to note the expenses, and the money left
 * to spend near the end of the financial month. Runs every minute, since each user chooses their time.
 * The mobile application schedules its own notifications: this job only serves the browsers.
 * Does nothing when the server has no VAPID key.
 * @throws AppError if the users who receive notifications cannot be retrieved.
 */
export async function sendNotificationsJob(): Promise<void> {
    if (!isWebPushEnabled()) return;

    await sendDueNotifications(new Date());
}
