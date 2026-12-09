/*========*/
/* SELECT */
/*========*/
/**
 * @swagger
 * components:
 *   schemas:
 *     VapidPublicKey:
 *       type: object
 *       required:
 *         - public_key
 *       properties:
 *         public_key:
 *           type: string
 *           description: Public VAPID key of the server, in base64url (applicationServerKey of PushManager.subscribe)
 *           example: "BEl62iUYgUivxIkv69yViEuiBIa-Ib9-SkvMeAtA3LFgDzkrxZJjSgSnfckjBJuBkr3qBUYIHBQFLXYp5Nksh8U"
 *     PushSubscriptions:
 *       type: object
 *       required:
 *         - id
 *         - endpoint
 *       properties:
 *         id:
 *           type: number
 *           example: 1
 *         endpoint:
 *           type: string
 *           example: "https://fcm.googleapis.com/fcm/send/dpH5lCsTSSM:APA91bHq..."
 */


/*========*/
/* INSERT */
/*========*/
/**
 * @swagger
 * components:
 *   schemas:
 *     PushSubscriptionsInsert:
 *       type: object
 *       description: The subscription of the browser, as PushSubscription.toJSON() gives it.
 *       required:
 *         - endpoint
 *         - keys
 *       properties:
 *         endpoint:
 *           type: string
 *           description: Address given by the push service of the browser (Google, Mozilla, Apple or Microsoft)
 *           example: "https://fcm.googleapis.com/fcm/send/dpH5lCsTSSM:APA91bHq..."
 *         keys:
 *           type: object
 *           required:
 *             - p256dh
 *             - auth
 *           properties:
 *             p256dh:
 *               type: string
 *               description: Public key of the browser, in base64url
 *               example: "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM"
 *             auth:
 *               type: string
 *               description: Authentication secret of the browser, in base64url
 *               example: "tBHItJI5svbpez7KI4CCXg"
 */


/*========*/
/* DELETE */
/*========*/
/**
 * @swagger
 * components:
 *   schemas:
 *     PushSubscriptionsEndpoint:
 *       type: object
 *       required:
 *         - endpoint
 *       properties:
 *         endpoint:
 *           type: string
 *           description: Address given by the push service of the browser
 *           example: "https://fcm.googleapis.com/fcm/send/dpH5lCsTSSM:APA91bHq..."
 */
