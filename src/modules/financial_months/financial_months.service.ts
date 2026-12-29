import { ZodError } from 'zod';
import { AppError } from '../../core/models/AppError.model';
import { addDays, addMonths, CalendarDay, daysBetween, firstDayOfMonth } from '../../core/utils/calendar_day';
import { SALARY_CATEGORY_CODE } from '../categories/categories.service';
import * as FinancialMonthsRepository from './financial_months.repository';
import { FinancialMonthOperationSchema } from './financial_months.schema';
import { FinancialMonth, FinancialMonthOperation } from './financial_months.types';



/* The rules below are the same as in the application (FinancialDate), which shows the money left to spend:
   the notifications must give the same amount as the application */

/* A salary can come a few days before or after its usual day */
const SALARY_WINDOW_SAFETY_MARGIN_DAYS = 4;

/* A financial month lasts one month, give or take a few days: a pay in several salaries a few days apart
   is one pay, and a next salary too close or too far is not the end of the month */
const MINIMUM_FINANCIAL_MONTH_DAYS = 22;
const MAXIMUM_FINANCIAL_MONTH_DAYS = 38;

/* A salary under a third of the highest one of its window (a regularization, an advance) does not start a month */
const SALARY_CANDIDATE_DIVIDER = 3;

/* Covers the search windows of the current and of the next financial months */
const MONTHS_OF_OPERATIONS_AROUND_TODAY = 2;



/*========*/
/* SELECT */
/*========*/
/**
 * Get the financial month of a user that contains a day, with the money left to spend in it.
 * @param userId The ID of the user.
 * @param today The day, in the time zone of the user.
 * @returns The financial month.
 * @throws AppError if there is an issue retrieving the operations.
 */
export async function selectFinancialMonth(userId: number, today: CalendarDay): Promise<FinancialMonth> {
    try {
        const operations = await FinancialMonthsRepository.selectFinancialMonthOperations(
            userId,
            addMonths(today, -MONTHS_OF_OPERATIONS_AROUND_TODAY),
            addMonths(today, MONTHS_OF_OPERATIONS_AROUND_TODAY),
            SALARY_CATEGORY_CODE,
        );

        return computeFinancialMonth(FinancialMonthOperationSchema.array().parse(operations), today);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse the operations of the financial month", 500) : error;
    }
}

/**
 * Get the last day until which the operations of a subscription must be generated.
 * @param userId The ID of the user.
 * @param today The current day.
 * @param isSalary Whether the subscription is a salary.
 * @returns The last day to generate, included.
 * @throws AppError if there is an issue retrieving the financial month.
 */
export async function selectLastDayToGenerate(userId: number, today: CalendarDay, isSalary: boolean): Promise<CalendarDay> {
    const financialMonth = await selectFinancialMonth(userId, today);

    return findLastDayToGenerate(financialMonth, today, isSalary);
}



/*=============*/
/* COMPUTATION */
/*=============*/
/**
 * Computes the financial month that contains a day: it starts on the last salary received,
 * and ends the day before the next one. Without salary, it is the calendar month.
 * @param operations The operations around the day, from two months before to two months after.
 * @param today The day.
 * @returns The financial month, with the money left to spend in it.
 */
export function computeFinancialMonth(operations: FinancialMonthOperation[], today: CalendarDay): FinancialMonth {
    const startDate = findFinancialMonthStart(operations, today, 0);
    const nextStartDate = findNextFinancialMonthStart(operations, today, startDate);

    const operationsOfMonth = operations.filter(operation => operation.levy_date >= startDate && operation.levy_date < nextStartDate);
    const incomeAmount = sumAmounts(operationsOfMonth.filter(operation => operation.amount > 0));

    return {
        start_date: startDate,
        next_start_date: nextStartDate,
        possible_expenses: roundToCents(sumAmounts(operationsOfMonth)),
        has_income: incomeAmount > 0,
    };
}

/**
 * Finds the last day until which the operations of a subscription must be generated: the last day of the
 * financial month. A salary goes further, up to the longest financial month: the next salary must be known,
 * since it is the one that ends the financial month.
 * @param financialMonth The current financial month.
 * @param today The current day.
 * @param isSalary Whether the subscription is a salary.
 * @returns The last day to generate, included.
 */
export function findLastDayToGenerate(financialMonth: FinancialMonth, today: CalendarDay, isSalary: boolean): CalendarDay {
    const lastDay = isSalary
        ? addDays(financialMonth.start_date, MAXIMUM_FINANCIAL_MONTH_DAYS)
        : addDays(financialMonth.next_start_date, -1);

    /* A salary noted late leaves the previous financial month open after its last day:
       the operations already due must not wait for it */
    return lastDay > today ? lastDay : today;
}

/**
 * Finds the first day of a financial month: the first salary of the last pay received in its search window.
 * @param operations The operations around the day.
 * @param today The day.
 * @param monthOffset 0 for the financial month of the day, 1 for the next one.
 * @returns The first day of the financial month.
 */
function findFinancialMonthStart(operations: FinancialMonthOperation[], today: CalendarDay, monthOffset: number): CalendarDay {
    /* The reference day: today for the current month, the same day of the next month for the next one */
    const referenceDay = addMonths(today, monthOffset);
    const windowStart = addDays(addMonths(today, monthOffset - 1), -SALARY_WINDOW_SAFETY_MARGIN_DAYS);
    const windowEnd = addDays(referenceDay, SALARY_WINDOW_SAFETY_MARGIN_DAYS);

    const salariesByDate = operations
        .filter(operation => operation.is_salary && operation.amount > 0)
        .filter(operation => operation.levy_date >= windowStart && operation.levy_date < windowEnd)
        .sort((first, second) => first.levy_date.localeCompare(second.levy_date));

    const firstSalaryOfLastPay = findFirstSalaryOfLastPay(keepSalaryCandidates(salariesByDate), referenceDay);

    /* No salary received yet: a financial month does not start on a salary still to come */
    return firstSalaryOfLastPay?.levy_date ?? firstDayOfMonth(today, monthOffset);
}

/**
 * Finds the first day of the next financial month: the next salary, or one month after the start
 * of this financial month when the next salary is too close to it or too far from it.
 * @param operations The operations around the day.
 * @param today The day.
 * @param startDate The first day of the financial month of the day.
 * @returns The first day of the next financial month.
 */
function findNextFinancialMonthStart(operations: FinancialMonthOperation[], today: CalendarDay, startDate: CalendarDay): CalendarDay {
    const nextStartDate = findFinancialMonthStart(operations, today, 1);
    const financialMonthDays = daysBetween(startDate, nextStartDate);

    if (financialMonthDays >= MINIMUM_FINANCIAL_MONTH_DAYS && financialMonthDays <= MAXIMUM_FINANCIAL_MONTH_DAYS) return nextStartDate;

    return addMonths(startDate, 1);
}

/**
 * Finds the salary that starts a financial month: the first salary of the last pay received.
 * A pay can come in several salaries a few days apart: the salaries received less than the shortest
 * financial month before the last one belong to its pay.
 * @param salaryCandidatesByDate The salaries of the search window, from the oldest to the most recent.
 * @param referenceDay The salaries after this day are still to come.
 * @returns The first salary of the last pay, or undefined if no salary was received.
 */
function findFirstSalaryOfLastPay(salaryCandidatesByDate: FinancialMonthOperation[], referenceDay: CalendarDay): FinancialMonthOperation | undefined {
    const receivedSalaries = salaryCandidatesByDate.filter(salary => salary.levy_date <= referenceDay);

    const lastReceivedSalary = receivedSalaries[receivedSalaries.length - 1];
    if (!lastReceivedSalary) return undefined;

    return receivedSalaries.find(salary => daysBetween(salary.levy_date, lastReceivedSalary.levy_date) < MINIMUM_FINANCIAL_MONTH_DAYS);
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Keeps the salaries that can start a financial month. No comparison with the average: around payday,
 * the window holds two monthly salaries, and the smaller one would be left out.
 * @param salaries The salaries of a search window.
 * @returns The salaries of at least a third of the highest one.
 */
function keepSalaryCandidates(salaries: FinancialMonthOperation[]): FinancialMonthOperation[] {
    const highestAmount = Math.max(0, ...salaries.map(salary => salary.amount));

    return salaries.filter(salary => salary.amount >= highestAmount / SALARY_CANDIDATE_DIVIDER);
}

/**
 * Adds the amounts of operations.
 * @param operations The operations.
 * @returns The sum of their amounts.
 */
function sumAmounts(operations: FinancialMonthOperation[]): number {
    return operations.reduce((sum, operation) => sum + operation.amount, 0);
}

/**
 * Rounds an amount to the cent: a sum of decimal numbers carries tiny errors (0.1 + 0.2 = 0.30000000000000004).
 * @param amount The amount.
 * @returns The amount rounded to the cent.
 */
function roundToCents(amount: number): number {
    return Math.round(amount * 100) / 100;
}
