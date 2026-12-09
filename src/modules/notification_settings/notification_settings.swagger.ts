/*========*/
/* SELECT */
/*========*/
/**
 * @swagger
 * components:
 *   schemas:
 *     NotificationSettings:
 *       type: object
 *       required:
 *         - reminders_enabled
 *         - reminder_days
 *         - reminder_time
 *         - reminder_week_interval
 *         - reminder_week_anchor
 *         - month_end_enabled
 *         - month_end_days_before
 *         - time_zone
 *       properties:
 *         reminders_enabled:
 *           type: boolean
 *           description: Reminders to note the expenses
 *           example: true
 *         reminder_days:
 *           type: array
 *           description: ISO days of the week of the reminders, from 1 (Monday) to 7 (Sunday)
 *           items:
 *             type: integer
 *             minimum: 1
 *             maximum: 7
 *           example: [1, 5]
 *         reminder_time:
 *           type: string
 *           description: Time of the notifications, "HH:MM" in the time zone of the user
 *           example: "13:00"
 *         reminder_week_interval:
 *           type: integer
 *           description: 1 for every week, 2 for every other week, up to 4
 *           minimum: 1
 *           maximum: 4
 *           example: 1
 *         reminder_week_anchor:
 *           type: string
 *           format: date
 *           description: Monday of a week with reminders, from which the weeks with reminders are counted
 *           example: "2026-12-07"
 *         month_end_enabled:
 *           type: boolean
 *           description: Money left to spend, a few days before the end of the financial month
 *           example: true
 *         month_end_days_before:
 *           type: integer
 *           description: Number of days before the next salary
 *           minimum: 5
 *           maximum: 10
 *           example: 7
 *         time_zone:
 *           type: string
 *           description: IANA name of the time zone of the user
 *           example: "Europe/Paris"
 */


/*========*/
/* UPDATE */
/*========*/
/**
 * @swagger
 * components:
 *   schemas:
 *     NotificationSettingsUpdate:
 *       type: object
 *       description: The notification settings, without the week anchor that the server chooses.
 *       required:
 *         - reminders_enabled
 *         - reminder_days
 *         - reminder_time
 *         - reminder_week_interval
 *         - month_end_enabled
 *         - month_end_days_before
 *         - time_zone
 *       properties:
 *         reminders_enabled:
 *           type: boolean
 *           example: true
 *         reminder_days:
 *           type: array
 *           items:
 *             type: integer
 *             minimum: 1
 *             maximum: 7
 *           example: [1, 5]
 *         reminder_time:
 *           type: string
 *           example: "13:00"
 *         reminder_week_interval:
 *           type: integer
 *           minimum: 1
 *           maximum: 4
 *           example: 1
 *         month_end_enabled:
 *           type: boolean
 *           example: true
 *         month_end_days_before:
 *           type: integer
 *           minimum: 5
 *           maximum: 10
 *           example: 7
 *         time_zone:
 *           type: string
 *           example: "Europe/Paris"
 */
