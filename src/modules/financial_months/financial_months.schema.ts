import { z } from "zod";



/*========*/
/* SELECT */
/*========*/
/**
 * An operation, reduced to what finds the financial month and the money left to spend in it.
 */
export const FinancialMonthOperationSchema = z.object({
    levy_date: z.iso.date(),
    amount: z.number(),
    is_salary: z.boolean(),
});

/**
 * A financial month: the month between two salaries, with the money left to spend in it.
 */
export const FinancialMonthSchema = z.object({
    /* The day of the salary that starts the month, or the first day of the calendar month without salary */
    start_date: z.iso.date(),

    /* The first day of the next financial month: the day the next salary is expected */
    next_start_date: z.iso.date(),

    /* Income minus expenses of the financial month, rounded to the cent: negative when the budget is exceeded */
    possible_expenses: z.number(),

    /* Without any income noted in the financial month, the money left to spend means nothing */
    has_income: z.boolean(),
});
