import { buildMonthEndMessage, buildReminderMessage, buildTestMessage } from '../../../src/modules/notification_messages/notification_messages.service';
import { FinancialMonth } from '../../../src/modules/financial_months/financial_months.types';



/* The formatter of the euros separates the amount and the symbol with a no-break space */
const NO_BREAK_SPACE = ' ';

const FINANCIAL_MONTH: FinancialMonth = {
    start_date: '2026-11-27',
    next_start_date: '2026-12-27',
    possible_expenses: 312.4,
    has_income: true,
};



/**
 * Notification messages tests: the texts that the users read.
 */
describe('Notification messages tests', () => {
    it('Speaks of the weekend on Monday and of the week on Friday', () => {
        expect(buildReminderMessage('2026-12-07').title).toBe('Notez vos dépenses du week-end');
        expect(buildReminderMessage('2026-12-11').title).toBe('Notez vos dépenses de la semaine');
        expect(buildReminderMessage('2026-12-09')).toEqual({
            tag: 'reminder',
            title: 'Pensez à noter vos dépenses',
            body: 'Une minute suffit pour garder votre budget à jour.',
            url: '/',
        });
    });


    it('Gives the money available, in euros the French way', () => {
        expect(buildMonthEndMessage(FINANCIAL_MONTH, 7)).toEqual({
            tag: 'month-end',
            title: 'Fin du mois dans 7 jours',
            body: `Argent disponible : 312,40${NO_BREAK_SPACE}€. Votre paie arrive bientôt, gardez le cap !`,
            url: '/',
        });
    });


    it('Says "demain" on the last day', () => {
        expect(buildMonthEndMessage(FINANCIAL_MONTH, 1).title).toBe('Fin du mois demain');
    });


    it('Warns when the budget is exceeded or entirely spent', () => {
        expect(buildMonthEndMessage({ ...FINANCIAL_MONTH, possible_expenses: -85.2 }, 7).body)
            .toBe(`Votre budget est dépassé de 85,20${NO_BREAK_SPACE}€. Votre paie arrive bientôt : essayez de limiter les dépenses d'ici là.`);

        expect(buildMonthEndMessage({ ...FINANCIAL_MONTH, possible_expenses: 0 }, 7).body)
            .toBe("Votre budget est entièrement dépensé. Votre paie arrive bientôt : essayez de limiter les dépenses d'ici là.");
    });


    it('Gives no amount without any income noted', () => {
        expect(buildMonthEndMessage({ ...FINANCIAL_MONTH, possible_expenses: -400, has_income: false }, 7).body)
            .toBe("Votre paie arrive bientôt. Ouvrez l'application pour faire le point sur votre budget.");
    });


    it('Builds the test notification', () => {
        expect(buildTestMessage().title).toBe('Les notifications fonctionnent');
    });
});
