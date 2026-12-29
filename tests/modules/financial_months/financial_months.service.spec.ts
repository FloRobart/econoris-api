import { addDays, addMonths } from '../../../src/core/utils/calendar_day';
import { computeFinancialMonth, findLastDayToGenerate } from '../../../src/modules/financial_months/financial_months.service';
import { FinancialMonth, FinancialMonthOperation } from '../../../src/modules/financial_months/financial_months.types';



const TODAY = '2026-12-09';
const SALARY_AMOUNT = 2000;



/**
 * Build a salary.
 * @param levyDate The day of the salary
 * @param amount The amount of the salary
 * @returns The salary
 */
function salary(levyDate: string, amount: number = SALARY_AMOUNT): FinancialMonthOperation {
    return { levy_date: levyDate, amount, is_salary: true };
}

/**
 * Build an operation that is not a salary.
 * @param levyDate The day of the operation
 * @param amount The amount of the operation, negative for an expense
 * @returns The operation
 */
function operation(levyDate: string, amount: number): FinancialMonthOperation {
    return { levy_date: levyDate, amount, is_salary: false };
}



/**
 * Financial month tests: the same cases as the tests of the application (FinancialDate),
 * which shows the money left to spend that the notifications give.
 */
describe('Financial month tests', () => {
    it('Starts on the salary received a few days ago, not on the one of last month', () => {
        const operations = [salary(addDays(addMonths(TODAY, -1), -2)), salary(addDays(TODAY, -2))];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe(addDays(TODAY, -2));
    });


    it('Starts on the salary received a few days ago, even when the one of last month was higher', () => {
        const operations = [salary(addDays(addMonths(TODAY, -1), -2), 2100), salary(addDays(TODAY, -2))];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe(addDays(TODAY, -2));
    });


    it('Stays on the salary of last month while the next one is to come', () => {
        const operations = [salary(addDays(addMonths(TODAY, -1), 2)), salary(addDays(TODAY, 2))];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe(addDays(addMonths(TODAY, -1), 2));
    });


    it('Stays on the salary of last month while a higher next one is to come', () => {
        const operations = [salary(addDays(addMonths(TODAY, -1), 2)), salary(addDays(TODAY, 2), 2100)];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe(addDays(addMonths(TODAY, -1), 2));
    });


    it('Starts on the first day of the month while the only salary is still to come', () => {
        const operations = [salary(addDays(TODAY, 2))];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe('2026-12-01');
    });


    it('Starts on the first salary of a pay received in two parts', () => {
        const operations = [salary(addDays(TODAY, -3)), salary(addDays(TODAY, -1))];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe(addDays(TODAY, -3));
    });


    it('Ends the day before the next salary, with the operations of the month only', () => {
        /* As DateTime(year, month, day - 10) and DateTime(year, month + 1, day - 10) in the application */
        const operations = [
            salary('2026-11-29'),
            salary('2026-12-30'),
            operation('2026-12-29', -50),
        ];

        const financialMonth = computeFinancialMonth(operations, TODAY);

        expect(financialMonth.start_date).toBe('2026-11-29');
        expect(financialMonth.next_start_date).toBe('2026-12-30');
        expect(financialMonth.possible_expenses).toBe(1950);
        expect(financialMonth.has_income).toBe(true);
    });


    it('Is the calendar month without any salary', () => {
        const financialMonth = computeFinancialMonth([operation('2026-12-02', -30)], TODAY);

        expect(financialMonth.start_date).toBe('2026-12-01');
        expect(financialMonth.next_start_date).toBe('2027-01-01');
        expect(financialMonth.has_income).toBe(false);
        expect(financialMonth.possible_expenses).toBe(-30);
    });


    it('Does not start a month on a small salary, such as a regularization', () => {
        const operations = [salary('2026-11-27'), salary('2026-12-05', 100)];

        expect(computeFinancialMonth(operations, TODAY).start_date).toBe('2026-11-27');
    });


    it('Lasts one month when the next salary is too close', () => {
        const operations = [salary('2026-11-27'), salary('2026-12-12')];

        expect(computeFinancialMonth(operations, TODAY).next_start_date).toBe('2026-12-27');
    });


    it('Rounds the money left to spend to the cent', () => {
        const operations = [salary('2026-11-27', 0.1), operation('2026-12-01', 0.2), operation('2026-12-02', -0.05)];

        expect(computeFinancialMonth(operations, TODAY).possible_expenses).toBe(0.25);
    });
});



/**
 * findLastDayToGenerate tests: the subscriptions are generated for the whole financial month.
 */
describe('findLastDayToGenerate tests', () => {
    const financialMonth: FinancialMonth = {
        start_date: '2026-11-28',
        next_start_date: '2026-12-28',
        possible_expenses: 0,
        has_income: true,
    };


    it('Stops the day before the next financial month', () => {
        expect(findLastDayToGenerate(financialMonth, '2026-11-28', false)).toBe('2026-12-27');
    });


    it('Goes far enough for a salary to reach the next one, which ends the financial month', () => {
        expect(findLastDayToGenerate(financialMonth, '2026-11-28', true)).toBe('2027-01-05');
    });


    it('Never stops before today, even when the next salary is late', () => {
        expect(findLastDayToGenerate(financialMonth, '2026-12-30', false)).toBe('2026-12-30');
    });
});
