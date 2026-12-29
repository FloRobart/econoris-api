import { Operation, OperationGeneratedInsert, OperationInsert, OperationsOldestDate, OperationsPeriod, OperationUpdate } from './operations.types';
import * as OperationsRepository from './operations.repository';
import { OperationsGeneratedInsertSchema, OperationsOldestDateSchema, OperationsSchema, OperationsUpdateSchema } from './operations.schema';
import { ZodError } from 'zod';
import { AppError } from '../../core/models/AppError.model';
import * as logger from '../../core/utils/logger';
import { addDays, addWeeks, addMonths, endOfDay, format, isAfter, isValid, getDaysInMonth, parseISO, setDate } from 'date-fns';
import { selectAllSubscriptionsActive, updateSubscriptionsLastGeneratedAt } from '../subscriptions/subscriptions.service';
import { Subscription } from '../subscriptions/subscriptions.types';
import { SubscriptionsSchema } from '../subscriptions/subscriptions.schema';
import { isSalaryCategory, resolveCategory } from '../categories/categories.service';
import { selectLastDayToGenerate } from '../financial_months/financial_months.service';



/* A subscription that started long ago gets its operations over several runs of the cron job,
   so that a single request can never insert an unlimited number of operations */
const MAX_OPERATIONS_GENERATED_AT_ONCE = 1000;

/* The users whose operations are being generated after a salary: two generations at once, for a salary
   sent twice, would both create the same operations */
const usersBeingGenerated = new Set<number>();



/*========*/
/* SELECT */
/*========*/
/**
 * Get the operations of a user, all of them or only those of a period.
 * @param userId The ID of the user.
 * @param period The period of the levy dates: both bounds are optional and included.
 * @returns An array of Operation objects.
 * @throws AppError if there is an issue retrieving the operations.
 */
export async function selectOperations(userId: number, period: OperationsPeriod): Promise<Operation[]> {
    try {
        const operations = await OperationsRepository.selectOperations(userId, period);
        return OperationsSchema.array().parse(operations);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse operations", 500) : error;
    }
}

/**
 * Get the levy date of the oldest operation of a user.
 * The clients that load the operations by periods know with it when nothing older is left.
 * @param userId The ID of the user.
 * @returns The levy date of the oldest operation, or null if the user has no operation.
 * @throws AppError if there is an issue retrieving the date.
 */
export async function selectOldestOperationDate(userId: number): Promise<OperationsOldestDate | null> {
    try {
        const oldestLevyDate = await OperationsRepository.selectOldestLevyDate(userId);
        if (!oldestLevyDate) return null;

        return OperationsOldestDateSchema.parse({ oldest_levy_date: oldestLevyDate });
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse the oldest operation date", 500) : error;
    }
}

/**
 * Get all invalid operations.
 * @returns An array of Operation objects.
 * @throws AppError if there is an issue retrieving the operations.
 */
export async function selectAllOperationsInvalidate(): Promise<Operation[]> {
    try {
        const operations = await OperationsRepository.selectAllOperationsInvalidate();
        return OperationsSchema.array().parse(operations);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse operations", 500) : error;
    }
}


/*========*/
/* INSERT */
/*========*/
/**
 * Insert a new operation for a user. A salary starts a financial month: it also generates the operations
 * of the subscriptions of this month, without waiting for the nightly job.
 * @param operationData The operation data to insert, with the category chosen by the client.
 * @returns The newly created Operation object.
 * @throws AppError if the category is missing or unknown, or if there is an issue inserting the operation.
 */
export async function insertOperations(operationData: OperationInsert): Promise<Operation> {
    try {
        const resolvedCategory = await resolveCategory(operationData);
        const operations = await OperationsRepository.insertOperations({ ...operationData, ...resolvedCategory });
        const insertedOperation = OperationsSchema.parse(operations);
        await generateOperationsAfterSalary(insertedOperation);

        return insertedOperation;
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse operation (operation inserted successfully)", 500) : error;
    }
}

/**
 * Insert multiple operations generated from subscriptions, in bulk.
 * @param operations The array of operation data to insert.
 * @throws AppError if there is an issue inserting the operations.
 */
export async function insertBulkOperations(operationsData: OperationGeneratedInsert[]): Promise<void> {
    if (operationsData.length === 0) return;

    try {
        const operations: OperationGeneratedInsert[] = OperationsGeneratedInsertSchema.array().parse(operationsData);

        const chunkSize = 500;
        if (operations.length > chunkSize) {
            const chunks: OperationGeneratedInsert[][] = [];
            for (let i = 0; i < operations.length; i += chunkSize) {
                chunks.push(operations.slice(i, i + chunkSize));
            }
            await Promise.all(chunks.map((chunk: OperationGeneratedInsert[]) => OperationsRepository.insertBulkOperations(chunk)));
            return;
        }

        await OperationsRepository.insertBulkOperations(operations);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse operations bulk", 500) : error;
    }
}

/**
 * Generate missing operations for a subscription up to the end of the current financial month of its user.
 * At most MAX_OPERATIONS_GENERATED_AT_ONCE operations are generated: the next runs generate the rest.
 * @param subscription The subscription object.
 * @throws AppError if there is an issue generating the operations.
 */
export async function insertMissingOperations(subscription: Subscription): Promise<void> {
    let parsedSubscription: Subscription;
    try {
        parsedSubscription = SubscriptionsSchema.parse(subscription);
    } catch (error) {
        throw new AppError("Failed to parse subscription", 500);
    }

    try {
        const now: Date = new Date();
        const lastLevyDate: Date = await selectLastLevyDateToGenerate(parsedSubscription, now);
        const levyDates: Date[] = getMissingLevyDates(parsedSubscription, lastLevyDate);
        if (levyDates.length === 0) return;

        const operationsToInsert = levyDates.map((levyDate) => buildSubscriptionOperation(parsedSubscription, levyDate, now));
        await insertBulkOperations(operationsToInsert);
        await updateSubscriptionsLastGeneratedAt(parsedSubscription.id, levyDates[levyDates.length - 1]);
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to generate missing operations", 500);
    }
}

/**
 * Generate missing operations for several subscriptions.
 * A subscription whose operations cannot be generated is logged and skipped: it must not deprive
 * the other subscriptions, of every user, of their operations.
 * @param subscriptions The subscriptions, the salaries first.
 */
export async function insertMissingOperationsOfSubscriptions(subscriptions: Subscription[]): Promise<void> {
    for (const subscription of subscriptions) {
        try {
            await insertMissingOperations(subscription);
        } catch (error) {
            logger.error(`Failed to generate the operations of the subscription ${subscription.id} :`, error);
        }
    }
}


/*========*/
/* UPDATE */
/*========*/
/**
 * Update an existing operation for a user.
 * @param operationData The operation data to update, with the category chosen by the client.
 * @returns The updated Operation object.
 * @throws AppError if the category is missing or unknown, or if there is an issue updating the operation.
 */
export async function updateOperations(operationData: OperationUpdate): Promise<Operation> {
    try {
        const resolvedCategory = await resolveCategory(operationData);
        const operations = await OperationsRepository.updateOperations({ ...operationData, ...resolvedCategory });
        return OperationsSchema.parse(operations);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse operation (operation updated successfully)", 500) : error;
    }
}

/**
 * Update multiple operations validate status in bulk.
 * @param operations The array of operation data to update.
 * @param isValidate The validate status to set.
 * @throws AppError if there is an issue updating the operations.
 */
export async function updateBulkOperationsValidate(operations: OperationUpdate[], isValidate: boolean): Promise<void> {
    try {
        const parsedOperations = OperationsUpdateSchema.array().parse(operations);

        const chunkSize = 500;
        if (parsedOperations.length > chunkSize) {
            const chunks: OperationUpdate[][] = [];
            for (let i = 0; i < parsedOperations.length; i += chunkSize) {
                chunks.push(parsedOperations.slice(i, i + chunkSize));
            }
            await Promise.all(chunks.map((chunk: OperationUpdate[]) => OperationsRepository.updateBulkOperationsValidate(chunk, isValidate)));
            return;
        }

        await OperationsRepository.updateBulkOperationsValidate(parsedOperations, isValidate);
    } catch (error) {
        throw (error instanceof AppError) ? error : new AppError("Failed to update operations validate status", 500);
    }
}


/*========*/
/* DELETE */
/*========*/
/**
 * Delete an operation for a user.
 * @param userId The ID of the user.
 * @param operationId The ID of the operation to delete.
 * @returns The deleted Operation object.
 * @throws AppError if there is an issue deleting the operation.
 */
export async function deleteOperations(userId: number, operationId: number): Promise<Operation> {
    try {
        const operations = await OperationsRepository.deleteOperations(userId, operationId);
        return OperationsSchema.parse(operations);
    } catch (error) {
        throw (error instanceof ZodError) ? new AppError("Failed to parse operation (operation deleted successfully)", 500) : error;
    }
}


/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Generate the operations of the subscriptions of a user who just noted a salary. Does nothing for another operation.
 * A failure is only logged: the salary is saved, and the nightly job generates the operations left.
 * @param operation The operation that the user just noted
 */
async function generateOperationsAfterSalary(operation: Operation): Promise<void> {
    try {
        if (!await isSalary(operation)) return;

        await generateOperationsOfUser(operation.user_id);
    } catch (error) {
        logger.error(`Failed to generate the operations of the user ${operation.user_id} after a salary :`, error);
    }
}

/**
 * Generate the operations of the subscriptions of a user, unless they are already being generated.
 * @param userId The ID of the user
 * @throws AppError if there is an issue retrieving the subscriptions
 */
async function generateOperationsOfUser(userId: number): Promise<void> {
    if (usersBeingGenerated.has(userId)) return;

    usersBeingGenerated.add(userId);
    try {
        const subscriptions = await selectAllSubscriptionsActive(userId);
        await insertMissingOperationsOfSubscriptions(subscriptions);
    } finally {
        usersBeingGenerated.delete(userId);
    }
}

/**
 * Tell whether an operation or a subscription is a salary: money received, in the category of the salaries.
 * @param income The operation or the subscription
 * @returns true if it is a salary
 * @throws AppError if there is an issue retrieving the category
 */
async function isSalary(income: Operation | Subscription): Promise<boolean> {
    return income.amount > 0 && await isSalaryCategory(income.category_id);
}

/**
 * Get the last levy date to generate for a subscription, according to the current financial month of its user.
 * @param subscription The subscription
 * @param now The current date
 * @returns The end of the last day to generate, in the time zone of the server, like the levy dates
 * @throws AppError if there is an issue retrieving the category or the financial month
 */
async function selectLastLevyDateToGenerate(subscription: Subscription, now: Date): Promise<Date> {
    const today = format(now, 'yyyy-MM-dd');
    const lastDay = await selectLastDayToGenerate(subscription.user_id, today, await isSalary(subscription));

    return endOfDay(parseISO(lastDay));
}

/**
 * List the levy dates of a subscription that have no operation yet, up to the last one to generate.
 * The first levy happens on the start date, the next ones follow the interval of the subscription.
 * @param subscription The subscription
 * @param lastLevyDate The last levy date to generate, included
 * @returns The missing levy dates, in chronological order, at most MAX_OPERATIONS_GENERATED_AT_ONCE
 * @throws AppError if the interval unit is unsupported
 */
function getMissingLevyDates(subscription: Subscription, lastLevyDate: Date): Date[] {
    const levyDates: Date[] = [];

    if (!subscription.last_generated_at) levyDates.push(subscription.start_date);
    let currentDate: Date = subscription.last_generated_at ?? subscription.start_date;

    while (levyDates.length < MAX_OPERATIONS_GENERATED_AT_ONCE) {
        const nextDate = getNextDate(currentDate, subscription);

        /* An invalid date is never after another one: without this check, the loop would never end */
        if (!isValid(nextDate)) break;
        if (subscription.end_date && isAfter(nextDate, subscription.end_date)) break;
        if (isAfter(nextDate, lastLevyDate)) break;

        levyDates.push(nextDate);
        currentDate = nextDate;
    }

    return levyDates;
}

/**
 * Build the operation of a subscription for one of its levy dates.
 * A levy that already happened is validated, a future one is not yet.
 * @param subscription The subscription
 * @param levyDate The levy date of the operation
 * @param now The current date
 * @returns The operation to insert
 */
function buildSubscriptionOperation(subscription: Subscription, levyDate: Date, now: Date): OperationGeneratedInsert {
    return {
        levy_date: levyDate,
        label: subscription.label,
        amount: subscription.amount,
        category_id: subscription.category_id,
        category: subscription.category,
        source: subscription.source,
        destination: subscription.destination,
        costs: subscription.costs,
        is_validate: levyDate <= now,
        subscription_id: subscription.id,
        user_id: subscription.user_id,
    };
}

/**
 * Get the levy date that follows the given one, according to the interval of the subscription.
 * @param current Current levy date
 * @param subscription The subscription
 * @returns The next levy date
 * @throws AppError if the interval unit is unsupported
 */
function getNextDate(current: Date, subscription: Subscription): Date {
    switch (subscription.interval_unit) {
        case 'days':
            return addDays(current, subscription.interval_value);
        case 'weeks':
            return addWeeks(current, subscription.interval_value);
        case 'months':
            return getNextMonthlyDate(current, subscription.interval_value, subscription.day_of_month);
        default:
            throw new AppError(`Unsupported interval unit : ${subscription.interval_unit}`, 400);
    }
}

/**
 * Get the next levy date of a monthly subscription, on its day of the month.
 * A shorter month uses its last day, without shifting the following levies:
 * a subscription of the 31st falls on February 28th, then on March 31st.
 * @param current Current levy date
 * @param monthsToAdd Number of months between two levies
 * @param dayOfMonth Day of the month of the levies, or null to keep the day of the current levy
 * @returns The next levy date
 */
function getNextMonthlyDate(current: Date, monthsToAdd: number, dayOfMonth: number | null): Date {
    const nextDate = addMonths(current, monthsToAdd);
    if (!dayOfMonth) return nextDate;

    return setDate(nextDate, Math.min(dayOfMonth, getDaysInMonth(nextDate)));
}