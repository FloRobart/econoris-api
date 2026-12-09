import { ZodError } from 'zod';
import { AppError } from '../../core/models/AppError.model';
import { getVapidPublicKey, PushMessage, sendWebPushMessage } from '../../core/push/web_push';
import * as logger from '../../core/utils/logger';
import { buildTestMessage } from '../notification_messages/notification_messages.service';
import { insertDefaultNotificationSettings } from '../notification_settings/notification_settings.service';
import * as PushSubscriptionsRepository from './push_subscriptions.repository';
import { PushSubscriptionsPublicSchema, PushSubscriptionsSchema } from './push_subscriptions.schema';
import { PushSubscription, PushSubscriptionInsert, PushSubscriptionPublic } from './push_subscriptions.types';



/* A user has a few browsers at most: this limit keeps a single account from filling the database */
const MAX_PUSH_SUBSCRIPTIONS_PER_USER = 20;



/*========*/
/* SELECT */
/*========*/
/**
 * Get the public VAPID key, which a browser needs to subscribe to the notifications.
 * @returns The public key, in base64url.
 * @throws AppError 503 if the server is not configured to send web push notifications.
 */
export function selectVapidPublicKey(): string {
    const publicKey = getVapidPublicKey();
    if (!publicKey) throw new AppError("Web push notifications are not configured on this server", 503);

    return publicKey;
}


/*========*/
/* INSERT */
/*========*/
/**
 * Save the push subscription of a browser for a user. A user without notification settings
 * gets the default ones, so that the browser receives the notifications.
 * @param userId The ID of the user.
 * @param subscription The subscription, as the browser gives it.
 * @returns The saved push subscription, without the keys of the browser.
 * @throws AppError 403 if the user already has too many push subscriptions, or if there is an issue saving it.
 */
export async function insertPushSubscription(userId: number, subscription: PushSubscriptionInsert): Promise<PushSubscriptionPublic> {
    try {
        await checkPushSubscriptionsLimit(userId, subscription.endpoint);

        const savedSubscription = await PushSubscriptionsRepository.upsertPushSubscription(userId, subscription);
        await insertDefaultNotificationSettings(userId);

        return PushSubscriptionsPublicSchema.parse(savedSubscription);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse push subscription (push subscription saved successfully)", 500) : error;
    }
}


/*========*/
/* DELETE */
/*========*/
/**
 * Delete the push subscription of a browser, if it belongs to a user. Deleting a subscription
 * already deleted is not an error: the browser no longer receives the notifications either way.
 * @param userId The ID of the user.
 * @param endpoint The address of the push service of the browser.
 * @throws AppError if there is an issue deleting the push subscription.
 */
export async function deletePushSubscription(userId: number, endpoint: string): Promise<void> {
    await PushSubscriptionsRepository.deletePushSubscription(userId, endpoint);
}


/*=========*/
/* SENDING */
/*=========*/
/**
 * Send a test notification to a browser of a user, to check that it receives the notifications.
 * @param userId The ID of the user.
 * @param endpoint The address of the push service of the browser.
 * @throws AppError 404 if the browser is not subscribed (or no longer accepts notifications),
 *         502 if the push service failed, 503 if web push is not configured.
 */
export async function sendTestNotification(userId: number, endpoint: string): Promise<void> {
    try {
        const subscription = await PushSubscriptionsRepository.selectPushSubscription(userId, endpoint);
        if (!subscription) throw new AppError("Push subscription not found", 404);

        const parsedSubscription = PushSubscriptionsSchema.parse(subscription);
        const deliveryResult = await sendWebPushMessage(parsedSubscription, buildTestMessage());
        if (deliveryResult === 'delivered') return;

        await PushSubscriptionsRepository.deleteExpiredPushSubscription(parsedSubscription.id);
        throw new AppError("Push subscription expired", 404);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse push subscription", 500) : error;
    }
}

/**
 * Send a notification to every browser of a user. A browser that no longer accepts notifications is forgotten.
 * A browser that cannot be reached is only logged: the other browsers still receive the notification.
 * @param userId The ID of the user.
 * @param message The notification.
 * @throws AppError if there is an issue retrieving the push subscriptions.
 */
export async function sendPushMessageToUser(userId: number, message: PushMessage): Promise<void> {
    try {
        const subscriptions = await PushSubscriptionsRepository.selectPushSubscriptions(userId);

        for (const subscription of PushSubscriptionsSchema.array().parse(subscriptions)) {
            await sendPushMessageToSubscription(subscription, message);
        }
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse push subscriptions", 500) : error;
    }
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Send a notification to a browser. A browser that no longer accepts notifications is forgotten.
 * @param subscription The push subscription of the browser.
 * @param message The notification.
 */
async function sendPushMessageToSubscription(subscription: PushSubscription, message: PushMessage): Promise<void> {
    try {
        const deliveryResult = await sendWebPushMessage(subscription, message);
        if (deliveryResult === 'delivered') return;

        await PushSubscriptionsRepository.deleteExpiredPushSubscription(subscription.id);
    } catch (error) {
        logger.error(`Failed to send a notification to the push subscription ${subscription.id} :`, error);
    }
}

/**
 * Refuse a new push subscription to a user who already has MAX_PUSH_SUBSCRIPTIONS_PER_USER of them.
 * The browser that subscribes again is left out of the count: renewing a subscription is always accepted.
 * @param userId The ID of the user.
 * @param endpoint The address of the push service of the browser that subscribes.
 * @throws AppError 403 if the user has reached the limit.
 */
async function checkPushSubscriptionsLimit(userId: number, endpoint: string): Promise<void> {
    const otherSubscriptionsCount = await PushSubscriptionsRepository.countOtherPushSubscriptions(userId, endpoint);
    if (otherSubscriptionsCount < MAX_PUSH_SUBSCRIPTIONS_PER_USER) return;

    throw new AppError(`A user cannot have more than ${MAX_PUSH_SUBSCRIPTIONS_PER_USER} browsers that receive notifications`, 403);
}
