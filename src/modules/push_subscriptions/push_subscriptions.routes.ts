import { Router } from "express";
import * as PushSubscriptionsController from "./push_subscriptions.controller";
import { bodyValidator } from "../../core/middlewares/validators/body_validator.middleware";
import { PushSubscriptionsDeleteSchema, PushSubscriptionsInsertSchema, PushSubscriptionsTestSchema } from "./push_subscriptions.schema";
import { testNotificationLimiter } from "../../core/middlewares/rate_limiter.middleware";



const router = Router();



/*========*/
/* SELECT */
/*========*/
/**
 * @swagger
 * /push-subscriptions/public-key:
 *   get:
 *     tags:
 *       - Push subscriptions
 *     summary: Retrieve the public VAPID key of the server
 *     description: A browser needs this key to subscribe to the web push notifications (PushManager.subscribe).
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The public VAPID key
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/VapidPublicKey'
 *       401:
 *         description: Unauthorized access.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error401'
 *       503:
 *         description: Web push notifications are not configured on this server (no VAPID key).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error503'
 */
router.get('/public-key', PushSubscriptionsController.selectVapidPublicKey);


/*========*/
/* INSERT */
/*========*/
/**
 * @swagger
 * /push-subscriptions:
 *   post:
 *     tags:
 *       - Push subscriptions
 *     summary: Subscribe a browser of the authenticated user to the web push notifications
 *     description: A browser already subscribed renews its subscription. A user without notification settings gets the default ones.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PushSubscriptionsInsert'
 *     responses:
 *       201:
 *         description: Saved push subscription
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/PushSubscriptions'
 *       400:
 *         description: Bad request. Please check the input data (the endpoint must be the one of a known push service).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error400'
 *       401:
 *         description: Unauthorized access.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error401'
 *       403:
 *         description: Forbidden. The user already has the maximum number of browsers that receive notifications (20).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error403'
 *       500:
 *         description: Internal server error. Please create an issue on Github
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error500'
 */
router.post('/', bodyValidator(PushSubscriptionsInsertSchema), PushSubscriptionsController.insertPushSubscription);


/*======*/
/* TEST */
/*======*/
/**
 * @swagger
 * /push-subscriptions/test:
 *   post:
 *     tags:
 *       - Push subscriptions
 *     summary: Send a test notification to a browser of the authenticated user
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PushSubscriptionsEndpoint'
 *     responses:
 *       204:
 *         description: The test notification was handed to the push service of the browser.
 *       400:
 *         description: Bad request. Please check the input data.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error400'
 *       401:
 *         description: Unauthorized access.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error401'
 *       404:
 *         description: The browser is not subscribed, or no longer accepts notifications. It must subscribe again.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error404'
 *       429:
 *         description: Too many requests. A user can send at most 10 test notifications per hour.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error429'
 *       502:
 *         description: The push service of the browser failed.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error502'
 *       503:
 *         description: Web push notifications are not configured on this server (no VAPID key).
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error503'
 */
router.post('/test', testNotificationLimiter, bodyValidator(PushSubscriptionsTestSchema), PushSubscriptionsController.sendTestNotification);


/*========*/
/* DELETE */
/*========*/
/**
 * @swagger
 * /push-subscriptions:
 *   delete:
 *     tags:
 *       - Push subscriptions
 *     summary: Unsubscribe a browser of the authenticated user from the web push notifications
 *     description: Unsubscribing a browser already unsubscribed is not an error.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/PushSubscriptionsEndpoint'
 *     responses:
 *       204:
 *         description: The browser no longer receives the notifications.
 *       400:
 *         description: Bad request. Please check the input data.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error400'
 *       401:
 *         description: Unauthorized access.
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error401'
 *       500:
 *         description: Internal server error. Please create an issue on Github
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/error500'
 */
router.delete('/', bodyValidator(PushSubscriptionsDeleteSchema), PushSubscriptionsController.deletePushSubscription);



export default router;
