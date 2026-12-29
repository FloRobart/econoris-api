import { addDays as addDaysToDate, format, parseISO } from 'date-fns';
import { generateSubscriptionOperationsJob } from '../../../src/core/cron/generate_subscription_operations.job';
import { CalendarDay } from '../../../src/core/utils/calendar_day';
import { selectFinancialMonth } from '../../../src/modules/financial_months/financial_months.service';
import { FinancialMonthOperation } from '../../../src/modules/financial_months/financial_months.types';
import { OperationGeneratedInsert } from '../../../src/modules/operations/operations.types';
import * as SubscriptionsRepository from '../../../src/modules/subscriptions/subscriptions.repository';
import { Subscription } from '../../../src/modules/subscriptions/subscriptions.types';



const SALARY_CATEGORY_ID = 1;
const OTHER_CATEGORY_ID = 2;

type SavedOperation = {
    subscriptionId: number | null;
    levyDay: CalendarDay;
    amount: number;
    categoryId: number;
    createdOn: CalendarDay;
};

/* The tables of the database, kept in memory. Jest only lets a mock use variables whose name starts with "mock" */
let mockOperations: SavedOperation[] = [];
let mockSubscriptions: Subscription[] = [];
let mockToday: CalendarDay = '2026-01-01';



/* Only the database is replaced: the job, the generation and the financial month are the real ones */
jest.mock('../../../src/core/utils/logger');
jest.mock('../../../src/modules/categories/categories.repository', () => ({
    selectCategoryById: async (id: number) => ({ id, code: id === 1 ? 'income_salary' : 'other' }),
}));
jest.mock('../../../src/modules/subscriptions/subscriptions.repository', () => ({
    selectAllSubscriptionsActive: jest.fn(async () => mockSubscriptions),
    updateSubscriptionsLastGeneratedAt: async (id: number, lastGeneratedAt: Date) => {
        const subscription = mockSubscriptions.find(candidate => candidate.id === id);
        if (subscription) subscription.last_generated_at = lastGeneratedAt;
    },
}));
jest.mock('../../../src/modules/operations/operations.repository', () => ({
    insertBulkOperations: async (operations: OperationGeneratedInsert[]) => {
        operations.forEach(operation => mockOperations.push({
            subscriptionId: operation.subscription_id,
            levyDay: format(operation.levy_date, 'yyyy-MM-dd'),
            amount: operation.amount,
            categoryId: operation.category_id,
            createdOn: mockToday,
        }));
    },
}));
jest.mock('../../../src/modules/financial_months/financial_months.repository', () => ({
    selectFinancialMonthOperations: async (_userId: number, firstDay: CalendarDay, lastDay: CalendarDay): Promise<FinancialMonthOperation[]> => mockOperations
        .filter(operation => operation.levyDay >= firstDay && operation.levyDay <= lastDay)
        .map(operation => ({ levy_date: operation.levyDay, amount: operation.amount, is_salary: operation.categoryId === 1 })),
}));



/**
 * Generation of the operations night after night: they must appear when the financial month starts,
 * on payday, and not on the first day of the calendar month.
 */
describe('Generation by financial month tests', () => {
    beforeEach(() => {
        mockOperations = [];
        mockSubscriptions = [];
    });


    afterEach(() => {
        jest.useRealTimers();
    });


    it.each([5, 15, 28])('Creates the operations on payday when a subscription generates the salary of the %ith', async (payday) => {
        const paydayText = String(payday).padStart(2, '0');
        const salary = buildSubscription(1, `2026-01-${paydayText}`, 2000);

        /* One levy on payday, one the day before the next payday, and two around the change of calendar month */
        const expenses = [payday, payday - 1, 1, 27].map((day, index) => buildSubscription(index + 2, `2026-01-${String(day).padStart(2, '0')}`, -10));
        mockSubscriptions = [salary, ...expenses];

        await runNights('2026-01-28', '2026-12-31');

        const expensesOfLastMonths = mockOperations.filter(operation => operation.amount < 0 && operation.levyDay >= `2026-04-${paydayText}`);
        expect(expensesOfLastMonths.length).toBeGreaterThan(24);
        for (const expense of expensesOfLastMonths) {
            expect(expense.createdOn).toBe(findLastPayday(expense.levyDay, paydayText));
        }
        expectOneOperationPerMonth();
    });


    it.each([5, 28])('Knows the next salary of the %ith during the whole financial month, so that it ends on it', async (payday) => {
        const paydayText = String(payday).padStart(2, '0');
        mockSubscriptions = [buildSubscription(1, `2026-01-${paydayText}`, 2000)];
        await runNights('2026-10-01', `2026-11-${paydayText}`);

        for (const today of [`2026-11-${paydayText}`, '2026-11-30', '2026-12-04']) {
            await runNights(today, today);

            const financialMonth = await selectFinancialMonth(42, today);
            expect(financialMonth.next_start_date).toBe(`2026-12-${paydayText}`);
        }
    });


    it('Follows a salary paid on the last day of each month', async () => {
        mockSubscriptions = [buildSubscription(1, '2026-01-31', 2000), buildSubscription(2, '2026-01-10', -10)];

        await runNights('2026-01-31', '2026-12-31');

        const creationDays = mockOperations.filter(operation => operation.subscriptionId === 2 && operation.levyDay >= '2026-03-01').map(operation => operation.createdOn);
        expect(creationDays.slice(0, 4)).toEqual(['2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);
        expectOneOperationPerMonth();
    });


    it('Creates the operations at the latest the night after a salary noted by hand', async () => {
        mockSubscriptions = [buildSubscription(1, '2026-01-10', -10)];
        await runNights('2026-10-20', '2026-10-28');
        noteSalary('2026-10-28');

        await runNights('2026-10-29', '2026-10-29');

        expect(mockOperations.find(operation => operation.levyDay === '2026-11-10')?.createdOn).toBe('2026-10-29');
    });


    it('Never leaves out a levy already due when the salary noted by hand is late', async () => {
        mockSubscriptions = [buildSubscription(1, '2026-01-06', -10)];
        noteSalary('2026-10-05');

        await runNights('2026-10-06', '2026-11-06');

        expect(mockOperations.some(operation => operation.levyDay === '2026-11-06')).toBe(true);
        expectOneOperationPerMonth();
    });


    it('Creates the operations on the first day of the calendar month without any salary', async () => {
        mockSubscriptions = [buildSubscription(1, '2026-01-10', -10)];

        await runNights('2026-10-20', '2026-11-02');

        expect(mockOperations.find(operation => operation.levyDay === '2026-11-10')?.createdOn).toBe('2026-11-01');
    });


    it('Asks for the salaries first: they give the end of the financial month', async () => {
        await generateSubscriptionOperationsJob();

        expect(SubscriptionsRepository.selectAllSubscriptionsActive).toHaveBeenCalledWith('income_salary', null);
    });
});



/*=========*/
/* HELPERS */
/*=========*/
/**
 * Runs the job each night of a period, at 3 a.m. as in production.
 * @param firstDay The first day, included
 * @param lastDay The last day, included
 */
async function runNights(firstDay: CalendarDay, lastDay: CalendarDay): Promise<void> {
    for (let day = parseISO(firstDay); day <= parseISO(lastDay); day = addDaysToDate(day, 1)) {
        mockToday = format(day, 'yyyy-MM-dd');

        /* Only the date is faked: promises must keep running */
        jest.useFakeTimers({ now: new Date(`${mockToday}T03:00:00`), doNotFake: ['nextTick', 'queueMicrotask'] });
        await generateSubscriptionOperationsJob();
    }
}

/**
 * Builds a monthly subscription, without any generated operation yet.
 * @param id The ID of the subscription
 * @param startDay The day of its first levy
 * @param amount Its amount: positive for a salary, negative for an expense
 * @returns The subscription
 */
function buildSubscription(id: number, startDay: CalendarDay, amount: number): Subscription {
    return {
        id,
        label: `Subscription ${id}`,
        amount,
        category_id: amount > 0 ? SALARY_CATEGORY_ID : OTHER_CATEGORY_ID,
        category: 'Category',
        source: null,
        destination: null,
        costs: 0,
        active: true,
        interval_value: 1,
        interval_unit: 'months',
        start_date: parseISO(startDay),
        end_date: null,
        day_of_month: parseISO(startDay).getDate(),
        last_generated_at: null,
        user_id: 42,
        created_at: parseISO(startDay),
        updated_at: parseISO(startDay),
    };
}

/**
 * Notes a salary by hand, as a user does in the application.
 * @param levyDay The day of the salary
 */
function noteSalary(levyDay: CalendarDay): void {
    mockOperations.push({ subscriptionId: null, levyDay, amount: 2000, categoryId: SALARY_CATEGORY_ID, createdOn: levyDay });
}

/**
 * Finds the last payday up to a day, for a salary paid the same day each month.
 * @param day The day
 * @param paydayText The day of the month of the salary, on two digits
 * @returns The payday that starts the financial month of the day
 */
function findLastPayday(day: CalendarDay, paydayText: string): CalendarDay {
    const paydayOfMonth = `${day.slice(0, 7)}-${paydayText}`;
    if (paydayOfMonth <= day) return paydayOfMonth;

    const [year, month] = day.split('-').map(Number);
    return format(new Date(year, month - 2, Number(paydayText)), 'yyyy-MM-dd');
}

/**
 * Checks that each monthly subscription has exactly one operation per month, without gap nor duplicate.
 */
function expectOneOperationPerMonth(): void {
    for (const subscription of mockSubscriptions) {
        const months = mockOperations
            .filter(operation => operation.subscriptionId === subscription.id)
            .map(operation => Number(operation.levyDay.slice(0, 4)) * 12 + Number(operation.levyDay.slice(5, 7)));

        expect(months).toEqual(months.map((_, index) => months[0] + index));
    }
}
