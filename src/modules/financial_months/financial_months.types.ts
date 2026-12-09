import { z } from "zod";
import { FinancialMonthOperationSchema, FinancialMonthSchema } from "./financial_months.schema";


/* SELECT */
export type FinancialMonthOperation = z.infer<typeof FinancialMonthOperationSchema>;
export type FinancialMonth = z.infer<typeof FinancialMonthSchema>;
