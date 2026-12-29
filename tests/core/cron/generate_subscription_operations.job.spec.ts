import { generateSubscriptionOperationsJob } from '../../../src/core/cron/generate_subscription_operations.job';
import { insertMissingOperationsOfSubscriptions } from '../../../src/modules/operations/operations.service';
import { selectAllSubscriptionsActive } from '../../../src/modules/subscriptions/subscriptions.service';



/* The subscriptions and the generation are replaced by mocks */
jest.mock('../../../src/modules/subscriptions/subscriptions.service', () => ({
    selectAllSubscriptionsActive: jest.fn(),
}));
jest.mock('../../../src/modules/operations/operations.service', () => ({
    insertMissingOperationsOfSubscriptions: jest.fn(),
}));

const selectAllSubscriptionsActiveMock = selectAllSubscriptionsActive as jest.Mock;



/**
 * generateSubscriptionOperationsJob tests: every active subscription, of every user, gets its operations.
 */
describe('generateSubscriptionOperationsJob tests', () => {
    it('Generates the operations of the active subscriptions of every user', async () => {
        const subscriptions = [{ id: 1, user_id: 42 }, { id: 2, user_id: 43 }];
        selectAllSubscriptionsActiveMock.mockResolvedValue(subscriptions);

        await generateSubscriptionOperationsJob();

        expect(selectAllSubscriptionsActiveMock).toHaveBeenCalledWith();
        expect(insertMissingOperationsOfSubscriptions).toHaveBeenCalledWith(subscriptions);
    });
});
