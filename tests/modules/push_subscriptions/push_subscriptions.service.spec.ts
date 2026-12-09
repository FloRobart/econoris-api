import { AppError } from '../../../src/core/models/AppError.model';
import { sendWebPushMessage } from '../../../src/core/push/web_push';
import { insertDefaultNotificationSettings } from '../../../src/modules/notification_settings/notification_settings.service';
import * as PushSubscriptionsRepository from '../../../src/modules/push_subscriptions/push_subscriptions.repository';
import * as PushSubscriptionsService from '../../../src/modules/push_subscriptions/push_subscriptions.service';



/* Only the rules of the service are tested: the push services and the database are replaced by mocks */
jest.mock('../../../src/core/push/web_push', () => ({
    ...jest.requireActual('../../../src/core/push/web_push'),
    sendWebPushMessage: jest.fn(),
}));
jest.mock('../../../src/modules/push_subscriptions/push_subscriptions.repository');
jest.mock('../../../src/modules/notification_settings/notification_settings.service', () => ({
    insertDefaultNotificationSettings: jest.fn(),
}));

/* The failure is expected: its log would only clutter the output of the tests */
jest.mock('../../../src/core/utils/logger');

const sendWebPushMessageMock = jest.mocked(sendWebPushMessage);
const repositoryMock = jest.mocked(PushSubscriptionsRepository);

const USER_ID = 42;
const MESSAGE = { title: 'Title', body: 'Body', tag: 'reminder', url: '/' };
const BROWSER_SUBSCRIPTION = {
    endpoint: 'https://fcm.googleapis.com/fcm/send/abc:123',
    keys: { p256dh: 'BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM', auth: 'tBHItJI5svbpez7KI4CCXg' },
};

/**
 * Build a saved push subscription of the user.
 * @param id The ID of the push subscription
 * @returns The push subscription
 */
function savedSubscription(id: number) {
    return {
        id,
        user_id: USER_ID,
        endpoint: `${BROWSER_SUBSCRIPTION.endpoint}${id}`,
        p256dh_key: BROWSER_SUBSCRIPTION.keys.p256dh,
        auth_secret: BROWSER_SUBSCRIPTION.keys.auth,
    };
}



/**
 * Push subscriptions service tests: the limit of browsers, the expired subscriptions and the failures.
 */
describe('Push subscriptions service tests', () => {
    it('Saves the subscription of a browser and gives the default settings to the user', async () => {
        repositoryMock.countOtherPushSubscriptions.mockResolvedValue(0);
        repositoryMock.upsertPushSubscription.mockResolvedValue(savedSubscription(1));

        const subscription = await PushSubscriptionsService.insertPushSubscription(USER_ID, BROWSER_SUBSCRIPTION);

        expect(subscription).toEqual({ id: 1, endpoint: savedSubscription(1).endpoint });
        expect(insertDefaultNotificationSettings).toHaveBeenCalledWith(USER_ID);
    });


    it('Refuses a new browser to a user who already has 20 of them', async () => {
        repositoryMock.countOtherPushSubscriptions.mockResolvedValue(20);

        await expect(PushSubscriptionsService.insertPushSubscription(USER_ID, BROWSER_SUBSCRIPTION)).rejects.toMatchObject({ httpStatus: 403 });
        expect(repositoryMock.upsertPushSubscription).not.toHaveBeenCalled();
    });


    it('Sends a notification to every browser and forgets the expired ones', async () => {
        repositoryMock.selectPushSubscriptions.mockResolvedValue([savedSubscription(1), savedSubscription(2)]);
        sendWebPushMessageMock.mockResolvedValueOnce('expired').mockResolvedValueOnce('delivered');

        await PushSubscriptionsService.sendPushMessageToUser(USER_ID, MESSAGE);

        expect(sendWebPushMessageMock).toHaveBeenCalledTimes(2);
        expect(repositoryMock.deleteExpiredPushSubscription).toHaveBeenCalledWith(1);
        expect(repositoryMock.deleteExpiredPushSubscription).toHaveBeenCalledTimes(1);
    });


    it('Still sends to the next browsers when one of them fails', async () => {
        repositoryMock.selectPushSubscriptions.mockResolvedValue([savedSubscription(1), savedSubscription(2)]);
        sendWebPushMessageMock.mockRejectedValueOnce(new AppError('Push service down', 502)).mockResolvedValueOnce('delivered');

        await expect(PushSubscriptionsService.sendPushMessageToUser(USER_ID, MESSAGE)).resolves.toBeUndefined();

        expect(sendWebPushMessageMock).toHaveBeenCalledTimes(2);
        expect(repositoryMock.deleteExpiredPushSubscription).not.toHaveBeenCalled();
    });


    it('Sends a test notification only to a browser of the user', async () => {
        repositoryMock.selectPushSubscription.mockResolvedValue(null);

        await expect(PushSubscriptionsService.sendTestNotification(USER_ID, BROWSER_SUBSCRIPTION.endpoint)).rejects.toMatchObject({ httpStatus: 404 });
        expect(repositoryMock.selectPushSubscription).toHaveBeenCalledWith(USER_ID, BROWSER_SUBSCRIPTION.endpoint);
        expect(sendWebPushMessageMock).not.toHaveBeenCalled();
    });


    it('Asks the browser to subscribe again when its subscription expired', async () => {
        repositoryMock.selectPushSubscription.mockResolvedValue(savedSubscription(3));
        sendWebPushMessageMock.mockResolvedValue('expired');

        await expect(PushSubscriptionsService.sendTestNotification(USER_ID, savedSubscription(3).endpoint)).rejects.toMatchObject({ httpStatus: 404 });
        expect(repositoryMock.deleteExpiredPushSubscription).toHaveBeenCalledWith(3);
    });
});
