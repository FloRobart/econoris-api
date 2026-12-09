import { Router } from "express";
import * as NotificationSettingsController from "./notification_settings.controller";
import { bodyValidator } from "../../core/middlewares/validators/body_validator.middleware";
import { NotificationSettingsUpdateSchema } from "./notification_settings.schema";



const router = Router();



/*========*/
/* SELECT */
/*========*/
/**
 * @swagger
 * /notification-settings:
 *   get:
 *     tags:
 *       - Notification settings
 *     summary: Retrieve the notification settings of the authenticated user
 *     description: The settings are shared by all the devices of the user. A user who never saved any gets the default ones.
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: The notification settings
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/NotificationSettings'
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
router.get('/', NotificationSettingsController.selectNotificationSettings);


/*========*/
/* UPDATE */
/*========*/
/**
 * @swagger
 * /notification-settings:
 *   put:
 *     tags:
 *       - Notification settings
 *     summary: Save the notification settings of the authenticated user
 *     description: The server chooses the week anchor. It only changes with the interval of the weeks, and then starts with the current week.
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/NotificationSettingsUpdate'
 *     responses:
 *       200:
 *         description: The saved notification settings
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/NotificationSettings'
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
router.put('/', bodyValidator(NotificationSettingsUpdateSchema), NotificationSettingsController.updateNotificationSettings);



export default router;
