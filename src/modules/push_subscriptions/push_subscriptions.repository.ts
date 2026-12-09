import { AppError } from "../../core/models/AppError.model";
import { Database } from "../../core/models/Database.model";
import { PushSubscription, PushSubscriptionInsert } from "./push_subscriptions.types";



const SUBSCRIPTION_COLUMNS = "id, user_id, endpoint, p256dh_key, auth_secret";



/*========*/
/* SELECT */
/*========*/
/**
 * Get the push subscriptions of every browser of a user.
 * @param userId The ID of the user.
 * @returns The push subscriptions.
 * @throws AppError if there is an issue retrieving the push subscriptions.
 */
export async function selectPushSubscriptions(userId: number): Promise<PushSubscription[]> {
    try {
        const query = `SELECT ${SUBSCRIPTION_COLUMNS} FROM push_subscriptions WHERE user_id = $1;`;

        return await Database.execute<PushSubscription>({ text: query, values: [userId] });
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to retrieve push subscriptions", 500);
    }
}

/**
 * Get the push subscription of a browser, if it belongs to a user.
 * @param userId The ID of the user.
 * @param endpoint The address of the push service of the browser.
 * @returns The push subscription, or null if the user has no such subscription.
 * @throws AppError if there is an issue retrieving the push subscription.
 */
export async function selectPushSubscription(userId: number, endpoint: string): Promise<PushSubscription | null> {
    try {
        const query = `SELECT ${SUBSCRIPTION_COLUMNS} FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2;`;

        const rows = await Database.execute<PushSubscription>({ text: query, values: [userId, endpoint] });
        return rows[0] ?? null;
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to retrieve push subscription", 500);
    }
}

/**
 * Count the push subscriptions of a user, apart from the one of a browser.
 * @param userId The ID of the user.
 * @param endpoint The address of the push service of the browser left out.
 * @returns The number of the other push subscriptions of the user.
 * @throws AppError if there is an issue counting the push subscriptions.
 */
export async function countOtherPushSubscriptions(userId: number, endpoint: string): Promise<number> {
    try {
        const query = "SELECT COUNT(*) AS subscriptions_count FROM push_subscriptions WHERE user_id = $1 AND endpoint <> $2;";

        const rows = await Database.execute<{ subscriptions_count: string }>({ text: query, values: [userId, endpoint] });

        /* PostgreSQL counts with a bigint, which the driver returns as a string */
        return Number(rows[0].subscriptions_count);
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to count push subscriptions", 500);
    }
}


/*========*/
/* INSERT */
/*========*/
/**
 * Save the push subscription of a browser for a user. A browser keeps its address when another account
 * uses it afterwards: its subscription then moves to that account, with its new keys.
 * @param userId The ID of the user.
 * @param subscription The subscription, as the browser gives it.
 * @returns The saved push subscription.
 * @throws AppError if there is an issue saving the push subscription.
 */
export async function upsertPushSubscription(userId: number, subscription: PushSubscriptionInsert): Promise<PushSubscription> {
    try {
        const query = `
            INSERT INTO push_subscriptions (user_id, endpoint, p256dh_key, auth_secret)
            VALUES ($1, $2, $3, $4)
            ON CONFLICT (endpoint) DO UPDATE SET
                user_id = EXCLUDED.user_id,
                p256dh_key = EXCLUDED.p256dh_key,
                auth_secret = EXCLUDED.auth_secret
            RETURNING ${SUBSCRIPTION_COLUMNS};`;
        const values = [userId, subscription.endpoint, subscription.keys.p256dh, subscription.keys.auth];

        const rows = await Database.execute<PushSubscription>({ text: query, values });
        if (rows.length === 0) { throw new AppError("No push subscription saved", 500); }

        return rows[0];
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to save push subscription", 500);
    }
}


/*========*/
/* DELETE */
/*========*/
/**
 * Delete the push subscription of a browser, if it belongs to a user.
 * @param userId The ID of the user.
 * @param endpoint The address of the push service of the browser.
 * @throws AppError if there is an issue deleting the push subscription.
 */
export async function deletePushSubscription(userId: number, endpoint: string): Promise<void> {
    try {
        const query = "DELETE FROM push_subscriptions WHERE user_id = $1 AND endpoint = $2;";

        await Database.execute({ text: query, values: [userId, endpoint] });
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to delete push subscription", 500);
    }
}

/**
 * Delete a push subscription that the browser no longer accepts.
 * @param subscriptionId The ID of the push subscription.
 * @throws AppError if there is an issue deleting the push subscription.
 */
export async function deleteExpiredPushSubscription(subscriptionId: number): Promise<void> {
    try {
        const query = "DELETE FROM push_subscriptions WHERE id = $1;";

        await Database.execute({ text: query, values: [subscriptionId] });
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to delete expired push subscription", 500);
    }
}
