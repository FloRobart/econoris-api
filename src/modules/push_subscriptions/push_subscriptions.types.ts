import { z } from "zod";
import { PushSubscriptionsDeleteSchema, PushSubscriptionsInsertSchema, PushSubscriptionsPublicSchema, PushSubscriptionsSchema, PushSubscriptionsTestSchema } from "./push_subscriptions.schema";


/* SELECT */
export type PushSubscription = z.infer<typeof PushSubscriptionsSchema>;
export type PushSubscriptionPublic = z.infer<typeof PushSubscriptionsPublicSchema>;

/* INSERT */
export type PushSubscriptionInsert = z.infer<typeof PushSubscriptionsInsertSchema>;

/* DELETE */
export type PushSubscriptionDelete = z.infer<typeof PushSubscriptionsDeleteSchema>;

/* TEST */
export type PushSubscriptionTest = z.infer<typeof PushSubscriptionsTestSchema>;
