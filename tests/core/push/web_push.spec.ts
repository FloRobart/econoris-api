import webpush, { WebPushError } from 'web-push';



/* Each test loads its own copy of the module (see loadWebPush): its errors are matched by their status,
   since they are instances of its own copy of AppError */
type WebPushModule = typeof import('../../../src/core/push/web_push');

const TARGET = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc:123',
    p256dh_key: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM',
    auth_secret: 'tBHItJI5svbpez7KI4CCXg',
};
const MESSAGE = { title: 'Title', body: 'Body', tag: 'reminder', url: '/' };



/**
 * Load the web push module with a private VAPID key: the public key is derived when the module loads.
 * @param vapidPrivateKey The private VAPID key of the configuration
 * @param sendNotification The replacement of webpush.sendNotification
 * @returns The module
 */
function loadWebPush(vapidPrivateKey: string, sendNotification: jest.Mock = jest.fn()): WebPushModule {
    let webPushModule: WebPushModule | undefined;

    jest.isolateModules(() => {
        jest.doMock('../../../src/config/AppConfig', () => ({
            __esModule: true,
            default: { app_name: 'Econoris', app_env: 'silent', vapid_subject: 'mailto:contact@econoris.fr' },
        }));
        jest.doMock('../../../src/config/AppSecrets', () => ({
            __esModule: true,
            default: { vapid_private_key: vapidPrivateKey },
        }));
        /* The class of the errors of this file: an error of another copy of web-push would not be recognized */
        jest.doMock('web-push', () => ({
            __esModule: true,
            default: { ...jest.requireActual('web-push'), sendNotification },
            WebPushError,
        }));

        webPushModule = require('../../../src/core/push/web_push');
    });

    return webPushModule as WebPushModule;
}



/**
 * Web push tests: the keys, the push services accepted, and the expired subscriptions.
 */
describe('Web push tests', () => {
    const vapidKeys = webpush.generateVAPIDKeys();


    it('Derives the public VAPID key that matches the private one', () => {
        const webPush = loadWebPush(vapidKeys.privateKey);

        expect(webPush.isWebPushEnabled()).toBe(true);
        expect(webPush.getVapidPublicKey()).toBe(vapidKeys.publicKey);
    });


    it('Disables web push without a valid private key', () => {
        expect(loadWebPush('').isWebPushEnabled()).toBe(false);
        expect(loadWebPush('not-a-key').getVapidPublicKey()).toBeNull();
    });


    it('Accepts the push services of the browsers only, in HTTPS', () => {
        const webPush = loadWebPush(vapidKeys.privateKey);

        expect(webPush.isPushServiceEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true);
        expect(webPush.isPushServiceEndpoint('https://updates.push.services.mozilla.com/wpush/v2/abc')).toBe(true);
        expect(webPush.isPushServiceEndpoint('https://web.push.apple.com/abc')).toBe(true);
        expect(webPush.isPushServiceEndpoint('https://wns2-par02p.notify.windows.com/w/?token=abc')).toBe(true);

        expect(webPush.isPushServiceEndpoint('http://fcm.googleapis.com/fcm/send/abc')).toBe(false);
        expect(webPush.isPushServiceEndpoint('https://fcm.googleapis.com:8443/fcm/send/abc')).toBe(false);
        expect(webPush.isPushServiceEndpoint('https://fcm.googleapis.com.example.com/abc')).toBe(false);
        expect(webPush.isPushServiceEndpoint('https://192.168.1.1/abc')).toBe(false);
        expect(webPush.isPushServiceEndpoint('not an url')).toBe(false);
    });


    it('Sends the notification signed with the VAPID keys, its tag as topic', async () => {
        const sendNotification = jest.fn().mockResolvedValue({ statusCode: 201 });
        const webPush = loadWebPush(vapidKeys.privateKey, sendNotification);

        await expect(webPush.sendWebPushMessage(TARGET, MESSAGE)).resolves.toBe('delivered');

        const [subscription, payload, options] = sendNotification.mock.calls[0];
        expect(subscription).toEqual({ endpoint: TARGET.endpoint, keys: { p256dh: TARGET.p256dh_key, auth: TARGET.auth_secret } });
        expect(JSON.parse(payload)).toEqual(MESSAGE);
        expect(options.vapidDetails).toEqual({ subject: 'mailto:contact@econoris.fr', publicKey: vapidKeys.publicKey, privateKey: vapidKeys.privateKey });
        expect(options.topic).toBe('reminder');
    });


    it('Tells that a subscription expired when the push service answers 404 or 410', async () => {
        const sendNotification = jest.fn().mockRejectedValue(new WebPushError('Gone', 410, {}, '', TARGET.endpoint));
        const webPush = loadWebPush(vapidKeys.privateKey, sendNotification);

        await expect(webPush.sendWebPushMessage(TARGET, MESSAGE)).resolves.toBe('expired');
    });


    it('Fails with a 502 when the push service fails for another reason', async () => {
        const sendNotification = jest.fn().mockRejectedValue(new WebPushError('Server error', 500, {}, '', TARGET.endpoint));
        const webPush = loadWebPush(vapidKeys.privateKey, sendNotification);

        await expect(webPush.sendWebPushMessage(TARGET, MESSAGE)).rejects.toMatchObject({ httpStatus: 502 });
    });


    it('Never sends a notification to an address that is not a push service', async () => {
        const sendNotification = jest.fn();
        const webPush = loadWebPush(vapidKeys.privateKey, sendNotification);

        await expect(webPush.sendWebPushMessage({ ...TARGET, endpoint: 'https://10.0.0.1/abc' }, MESSAGE)).resolves.toBe('expired');
        expect(sendNotification).not.toHaveBeenCalled();
    });


    it('Refuses to send without VAPID key', async () => {
        const webPush = loadWebPush('');

        await expect(webPush.sendWebPushMessage(TARGET, MESSAGE)).rejects.toMatchObject({ httpStatus: 503 });
    });
});
