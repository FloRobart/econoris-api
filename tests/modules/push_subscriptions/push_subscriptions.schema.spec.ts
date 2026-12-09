import { PushSubscriptionsInsertSchema } from '../../../src/modules/push_subscriptions/push_subscriptions.schema';



/* As PushSubscription.toJSON() gives it in Chrome */
const BROWSER_SUBSCRIPTION = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/dpH5lCsTSSM:APA91bHq',
    expirationTime: null,
    keys: {
        p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
        auth: 'tBHItJI5svbpez7KI4CCXg',
    },
};



/**
 * Push subscriptions schema tests: the subscriptions that a browser can send.
 */
describe('Push subscriptions schema tests', () => {
    it('Accepts the subscription of a browser, without its expiration time', () => {
        const subscription = PushSubscriptionsInsertSchema.parse(BROWSER_SUBSCRIPTION);

        expect(subscription).toEqual({ endpoint: BROWSER_SUBSCRIPTION.endpoint, keys: BROWSER_SUBSCRIPTION.keys });
    });


    it('Refuses an address that is not the one of a push service', () => {
        const subscription = { ...BROWSER_SUBSCRIPTION, endpoint: 'http://localhost:26002/operations' };

        expect(PushSubscriptionsInsertSchema.safeParse(subscription).success).toBe(false);
    });


    it('Refuses keys that are not in base64url', () => {
        const subscription = { ...BROWSER_SUBSCRIPTION, keys: { ...BROWSER_SUBSCRIPTION.keys, auth: 'not base64url!' } };

        expect(PushSubscriptionsInsertSchema.safeParse(subscription).success).toBe(false);
    });
});
