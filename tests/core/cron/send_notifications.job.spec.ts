import { sendNotificationsJob } from '../../../src/core/cron/send_notifications.job';
import { isWebPushEnabled } from '../../../src/core/push/web_push';
import { sendDueNotifications } from '../../../src/modules/notifications/notifications.service';



/* Only the guard of the job is tested: the sending is replaced by a mock */
jest.mock('../../../src/core/push/web_push', () => ({
    isWebPushEnabled: jest.fn(),
}));
jest.mock('../../../src/modules/notifications/notifications.service', () => ({
    sendDueNotifications: jest.fn(),
}));

const isWebPushEnabledMock = jest.mocked(isWebPushEnabled);
const sendDueNotificationsMock = jest.mocked(sendDueNotifications);



/**
 * sendNotificationsJob tests: nothing is sent by a server without VAPID key.
 */
describe('sendNotificationsJob tests', () => {
    it('Sends the due notifications when web push is configured', async () => {
        isWebPushEnabledMock.mockReturnValue(true);

        await sendNotificationsJob();

        expect(sendDueNotificationsMock).toHaveBeenCalledWith(expect.any(Date));
    });


    it('Does nothing without VAPID key', async () => {
        isWebPushEnabledMock.mockReturnValue(false);

        await sendNotificationsJob();

        expect(sendDueNotificationsMock).not.toHaveBeenCalled();
    });
});
