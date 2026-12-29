import crypto from 'node:crypto';
import webpush, { WebPushError } from 'web-push';
import AppConfig from '../../config/AppConfig';
import AppSecrets from '../../config/AppSecrets';
import { AppError } from '../models/AppError.model';
import * as logger from '../utils/logger';



/**
 * A notification, as the service worker of the web application shows it.
 */
export type PushMessage = {
    title: string;
    body: string;

    /* A notification replaces the previous one with the same tag, instead of piling up with it.
       It is also the topic of the push service, which only keeps the last notification of a topic
       for a browser that is offline: at most 32 characters among letters, digits, "-" and "_" */
    tag: string;

    /* Page of the application opened by a click on the notification */
    url: string;
};

/**
 * The browser that receives a notification: the address given by the push service of its vendor,
 * and the keys that encrypt the notifications for it.
 */
export type PushTarget = {
    endpoint: string;
    p256dh_key: string;
    auth_secret: string;
};

/**
 * What became of a notification: delivered to the push service, or refused because the browser
 * no longer accepts notifications. An expired subscription must be forgotten.
 */
export type PushDeliveryResult = 'delivered' | 'expired';



/* The push services of the browsers (Chrome, Edge, Firefox, Safari). Any other address is refused:
   the API must not send requests to an address chosen by a client, such as a service of its own network */
const PUSH_SERVICE_HOSTS = [
    'fcm.googleapis.com',
    'android.googleapis.com',
    'updates.push.services.mozilla.com',
    'push.services.mozilla.com',
];
const PUSH_SERVICE_HOST_SUFFIXES = [
    '.notify.windows.com',
    '.push.apple.com',
];
const HTTPS_PORT = '443';

/* A reminder not delivered within 12 hours (phone switched off) is useless: the push service drops it */
const TIME_TO_LIVE_SECONDS = 12 * 60 * 60;
const PUSH_SERVICE_TIMEOUT_MILLISECONDS = 10 * 1000;

/* RFC 8030: the push service answers 404 or 410 for a subscription that no longer exists */
const EXPIRED_SUBSCRIPTION_STATUSES = [404, 410];

/* 32 bytes in base64url without padding, the format that web-push expects */
const VAPID_PRIVATE_KEY_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/* The browsers check the signature of the notifications with this key, given to them when they subscribe */
const VAPID_PUBLIC_KEY = deriveVapidPublicKey(AppSecrets.vapid_private_key);



/*===============*/
/* CONFIGURATION */
/*===============*/
/**
 * Tells whether the API can send web push notifications: it needs its private VAPID key.
 * @returns true if the private VAPID key is set and valid
 */
export function isWebPushEnabled(): boolean {
    return VAPID_PUBLIC_KEY !== null;
}

/**
 * Gives the public VAPID key, which a browser needs to subscribe to the notifications.
 * @returns The public key, in base64url, or null if web push is disabled
 */
export function getVapidPublicKey(): string | null {
    return VAPID_PUBLIC_KEY;
}

/**
 * Checks that an address is the one of a push service of a browser.
 * @param endpoint The address given by the browser when it subscribed
 * @returns true if the address is an HTTPS address of a known push service
 */
export function isPushServiceEndpoint(endpoint: string): boolean {
    try {
        const url = new URL(endpoint);
        if (url.protocol !== 'https:') return false;
        if (url.port !== '' && url.port !== HTTPS_PORT) return false;

        return PUSH_SERVICE_HOSTS.includes(url.hostname)
            || PUSH_SERVICE_HOST_SUFFIXES.some(suffix => url.hostname.endsWith(suffix));
    } catch {
        return false;
    }
}



/*=========*/
/* SENDING */
/*=========*/
/**
 * Sends a notification to a browser, through the push service of its vendor.
 * @param target The browser that receives the notification
 * @param message The notification
 * @returns "delivered", or "expired" if the browser no longer accepts notifications
 * @throws AppError 503 if web push is disabled, 502 if the push service failed
 */
export async function sendWebPushMessage(target: PushTarget, message: PushMessage): Promise<PushDeliveryResult> {
    if (VAPID_PUBLIC_KEY === null) throw new AppError("Web push notifications are not configured", 503);

    /* Already checked when the browser subscribed: an address no longer trusted is forgotten like an expired one */
    if (!isPushServiceEndpoint(target.endpoint)) return 'expired';

    try {
        await webpush.sendNotification(
            { endpoint: target.endpoint, keys: { p256dh: target.p256dh_key, auth: target.auth_secret } },
            JSON.stringify(message),
            {
                vapidDetails: { subject: AppConfig.vapid_subject, publicKey: VAPID_PUBLIC_KEY, privateKey: AppSecrets.vapid_private_key },
                TTL: TIME_TO_LIVE_SECONDS,
                urgency: 'normal',
                topic: message.tag,
                timeout: PUSH_SERVICE_TIMEOUT_MILLISECONDS,
            },
        );

        return 'delivered';
    } catch (error) {
        if (error instanceof WebPushError && EXPIRED_SUBSCRIPTION_STATUSES.includes(error.statusCode)) return 'expired';

        throw new AppError("Failed to send a web push notification", 502);
    }
}



/*===========*/
/* UTILITIES */
/*===========*/
/**
 * Derives the public VAPID key from the private one: a P-256 key pair, whose public key is
 * the point of the curve that matches the private key.
 * Only the private key is a secret: the public key is derived from it, so that both always match.
 * @param privateKey The private key, 32 bytes in base64url
 * @returns The public key, 65 bytes in base64url, or null if the private key is missing or invalid
 */
function deriveVapidPublicKey(privateKey: string): string | null {
    if (!privateKey) return null;

    if (!VAPID_PRIVATE_KEY_PATTERN.test(privateKey)) {
        logger.error("Invalid VAPID private key (32 bytes in base64url expected): web push notifications are disabled");
        return null;
    }

    try {
        const keyPair = crypto.createECDH('prime256v1');
        keyPair.setPrivateKey(Buffer.from(privateKey, 'base64url'));

        return keyPair.getPublicKey('base64url');
    } catch {
        logger.error("Invalid VAPID private key: web push notifications are disabled");
        return null;
    }
}
