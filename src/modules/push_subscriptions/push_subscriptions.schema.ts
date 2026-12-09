import { z } from "zod";
import { isPushServiceEndpoint } from "../../core/push/web_push";



/* A key of a browser, in base64url (with or without its padding) */
const PushKeySchema = z.string().min(1).max(255).regex(/^[A-Za-z0-9_-]+={0,2}$/);

/* The address of the push service of a browser: only the known push services are accepted (see isPushServiceEndpoint) */
const PushEndpointSchema = z.string().min(1).max(2048);



/*========*/
/* SELECT */
/*========*/
export const PushSubscriptionsSchema = z.object({
    id: z.int().min(1),
    user_id: z.int().min(1),

    endpoint: PushEndpointSchema,
    p256dh_key: PushKeySchema,
    auth_secret: PushKeySchema,
});

/**
 * What the API answers about a subscription: the keys of the browser are not sent back.
 */
export const PushSubscriptionsPublicSchema = PushSubscriptionsSchema.pick({
    id: true,
    endpoint: true,
});



/*========*/
/* INSERT */
/*========*/
/**
 * The subscription of a browser, as PushSubscription.toJSON() gives it in the browser.
 */
export const PushSubscriptionsInsertSchema = z.object({
    endpoint: PushEndpointSchema.refine(isPushServiceEndpoint),
    keys: z.object({
        p256dh: PushKeySchema,
        auth: PushKeySchema,
    }),
});



/*========*/
/* DELETE */
/*========*/
export const PushSubscriptionsDeleteSchema = z.object({
    endpoint: PushEndpointSchema,
});



/*======*/
/* TEST */
/*======*/
export const PushSubscriptionsTestSchema = PushSubscriptionsDeleteSchema;
