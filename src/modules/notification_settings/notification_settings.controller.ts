import { Request, Response, NextFunction } from 'express';
import * as NotificationSettingsService from './notification_settings.service';
import { NotificationSettingsUpdate } from './notification_settings.types';



/*========*/
/* SELECT */
/*========*/
/**
 * Get the notification settings of a user.
 * @param req.body.user The user object containing the user ID.
 * @param res The response object.
 * @param next The next middleware function.
 */
export const selectNotificationSettings = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId: number = req.body.user.id;

        const settings = await NotificationSettingsService.selectNotificationSettings(userId);
        res.status(200).json(settings);
    } catch (error) {
        next(error);
    }
};


/*========*/
/* UPDATE */
/*========*/
/**
 * Save the notification settings of a user.
 * @param req.body.user The user object containing the user ID.
 * @param req.body.validatedData.body The validated settings.
 * @param res The response object.
 * @param next The next middleware function.
 */
export const updateNotificationSettings = async (req: Request, res: Response, next: NextFunction) => {
    try {
        const userId: number = req.body.user.id;
        const settingsUpdate: NotificationSettingsUpdate = req.body.validatedData.body;

        const settings = await NotificationSettingsService.updateNotificationSettings(userId, settingsUpdate);
        res.status(200).json(settings);
    } catch (error) {
        next(error);
    }
};
