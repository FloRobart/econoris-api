import { Request, Response, NextFunction } from 'express';
import * as PushSubscriptionsService from './push_subscriptions.service';
import { PushSubscriptionDelete, PushSubscriptionInsert, PushSubscriptionTest } from './push_subscriptions.types';



/*========*/
/* SELECT */
/*========*/
/**
 * Get the public VAPID key, which a browser needs to subscribe to the notifications.
 * @param _req The request object.
 * @param res The response object.
 * @param next The next middleware function.
 */
export const selectVapidPublicKey = (_req: Request, res: Response, next: NextFunction) => {
    try {
        const publicKey = PushSubscriptionsService.selectVapidPublicKey();
        res.status(200).json({ public_key: publicKey });
    } catch (error) {
        next(error);
    }
};


/*========*/
/* INSERT */
/*========*/
/**
 * Save the push subscription of a browser for a user.
 * @param req.body.user The user object containing the user ID.
 * @param req.body.validatedData.body The validated subscription, as the browser gives it.
 * @param res The response object.
 * @param next The next middleware function.
 */
export const insertPushSubscription = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId: number = req.body.user.id;
        const subscription: PushSubscriptionInsert = req.body.validatedData.body;

        const savedSubscription = await PushSubscriptionsService.insertPushSubscription(userId, subscription);
        res.status(201).json(savedSubscription);
    } catch (error) {
        next(error);
    }
};


/*========*/
/* DELETE */
/*========*/
/**
 * Delete the push subscription of a browser of a user.
 * @param req.body.user The user object containing the user ID.
 * @param req.body.validatedData.body The validated address of the push service of the browser.
 * @param res The response object.
 * @param next The next middleware function.
 */
export const deletePushSubscription = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId: number = req.body.user.id;
        const { endpoint }: PushSubscriptionDelete = req.body.validatedData.body;

        await PushSubscriptionsService.deletePushSubscription(userId, endpoint);
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};


/*======*/
/* TEST */
/*======*/
/**
 * Send a test notification to a browser of a user.
 * @param req.body.user The user object containing the user ID.
 * @param req.body.validatedData.body The validated address of the push service of the browser.
 * @param res The response object.
 * @param next The next middleware function.
 */
export const sendTestNotification = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId: number = req.body.user.id;
        const { endpoint }: PushSubscriptionTest = req.body.validatedData.body;

        await PushSubscriptionsService.sendTestNotification(userId, endpoint);
        res.status(204).send();
    } catch (error) {
        next(error);
    }
};
