import { PushMessage } from '../../core/push/web_push';
import { CalendarDay, isoDayOfWeek } from '../../core/utils/calendar_day';
import { FinancialMonth } from '../financial_months/financial_months.types';



/* The Android application writes the same texts in its own notifications (NotificationMessages):
   a change here must be made there too */

const MONDAY = 1;
const FRIDAY = 5;

/* A notification replaces the previous one of the same kind. The tag also serves as the topic of the push service,
   so it holds at most 32 characters among letters, digits, "-" and "_" */
const REMINDER_TAG = 'reminder';
const MONTH_END_TAG = 'month-end';
const TEST_TAG = 'test';

/* A click on a notification opens the home page of the application, where the expenses are noted */
const HOME_PAGE_URL = '/';

const euroFormatter = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });



/*===========*/
/* REMINDERS */
/*===========*/
/**
 * Build the reminder to note the expenses. On Monday it speaks of the weekend, on Friday of the week.
 * @param day The day of the reminder.
 * @returns The notification.
 */
export function buildReminderMessage(day: CalendarDay): PushMessage {
    const dayOfWeek = isoDayOfWeek(day);

    if (dayOfWeek === MONDAY) {
        return buildMessage(REMINDER_TAG, "Notez vos dépenses du week-end", "Courses, sorties, restaurants… Une minute suffit pour garder votre budget à jour.");
    }

    if (dayOfWeek === FRIDAY) {
        return buildMessage(REMINDER_TAG, "Notez vos dépenses de la semaine", "Avant le week-end, une minute suffit pour garder votre budget à jour.");
    }

    return buildMessage(REMINDER_TAG, "Pensez à noter vos dépenses", "Une minute suffit pour garder votre budget à jour.");
}


/*===========*/
/* MONTH END */
/*===========*/
/**
 * Build the notification of the end of the financial month, with the money left to spend.
 * @param financialMonth The financial month that ends soon.
 * @param daysLeft The number of days before the next salary.
 * @returns The notification.
 */
export function buildMonthEndMessage(financialMonth: FinancialMonth, daysLeft: number): PushMessage {
    return buildMessage(MONTH_END_TAG, buildMonthEndTitle(daysLeft), buildMonthEndBody(financialMonth));
}

/**
 * Build the title of the notification of the end of the financial month.
 * @param daysLeft The number of days before the next salary.
 * @returns "Fin du mois dans 7 jours", or "Fin du mois demain".
 */
function buildMonthEndTitle(daysLeft: number): string {
    if (daysLeft === 1) return "Fin du mois demain";

    return `Fin du mois dans ${daysLeft} jours`;
}

/**
 * Build the text of the notification of the end of the financial month: the money still available,
 * or by how much the budget is exceeded.
 * @param financialMonth The financial month that ends soon.
 * @returns The text.
 */
function buildMonthEndBody(financialMonth: FinancialMonth): string {
    const possibleExpenses = financialMonth.possible_expenses;

    /* Without any income noted, the money available means nothing */
    if (!financialMonth.has_income) return "Votre paie arrive bientôt. Ouvrez l'application pour faire le point sur votre budget.";

    if (possibleExpenses > 0) return `Argent disponible : ${formatEuros(possibleExpenses)}. Votre paie arrive bientôt, gardez le cap !`;

    if (possibleExpenses < 0) return `Votre budget est dépassé de ${formatEuros(-possibleExpenses)}. Votre paie arrive bientôt : essayez de limiter les dépenses d'ici là.`;

    return "Votre budget est entièrement dépensé. Votre paie arrive bientôt : essayez de limiter les dépenses d'ici là.";
}


/*======*/
/* TEST */
/*======*/
/**
 * Build the notification that a user sends to check that a browser receives the notifications.
 * @returns The notification.
 */
export function buildTestMessage(): PushMessage {
    return buildMessage(TEST_TAG, "Les notifications fonctionnent", "Vous recevrez ici vos rappels pour noter vos dépenses.");
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Build a notification that opens the home page of the application.
 * @param tag The kind of the notification.
 * @param title The title.
 * @param body The text.
 * @returns The notification.
 */
function buildMessage(tag: string, title: string, body: string): PushMessage {
    return { tag, title, body, url: HOME_PAGE_URL };
}

/**
 * Format an amount in euros, the French way: 1 312,40 €.
 * @param amount The amount.
 * @returns The formatted amount.
 */
function formatEuros(amount: number): string {
    return euroFormatter.format(amount);
}
