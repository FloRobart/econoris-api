import dotenv from 'dotenv';
import fs from 'node:fs';
import ms, { type StringValue } from 'ms';


dotenv.config();



interface AppConfigInterface {
    /* Application configuration */
    readonly app_name: string;
    readonly app_port: number;
    readonly host_name: string;
    readonly base_url: string;
    readonly app_env: string;
    readonly log_format: string;

    /* Database */
    readonly db_uri: string;

    /* Rate Limiting */
    readonly request_limit_per_second: number;
    readonly request_limit_time: number;

    /* Authentication */
    readonly auth_app_url: string;
    /* Maximum wait for an answer of the authentication server, in milliseconds */
    readonly auth_request_timeout: number;

    /* CORS */
    readonly corsOptions: {
        origin: string[];
        methods: string[];
        credentials: boolean;
        allowedHeaders: string[];
    };

    /* Web push notifications */
    /* Private VAPID key, in base64url: the browsers only show the notifications signed with it.
       Empty: the API sends no web push notification */
    readonly vapid_private_key: string;
    /* Contact given to the push services of the browsers, in case the notifications cause them a problem */
    readonly vapid_subject: string;
}


/**
 * Reads a secret from the file named by the variable <name>_FILE, otherwise from the variable <name>.
 * Production uses a file, so that the secret does not appear in "docker inspect".
 * A file that cannot be read stops the application: it must not start without its secrets.
 * @param name The name of the variable holding the secret in development
 * @returns The value of the secret, or an empty string if it is not set
 */
function readSecret(name: string): string {
    const secretFile = process.env[`${name}_FILE`];

    if (secretFile) {
        return fs.readFileSync(secretFile, 'utf8').trim();
    }

    return process.env[name] || '';
}


const config: AppConfigInterface = {
    /* Application configuration */
    app_name: "Econoris",
    app_port: 80,
    host_name: process.env.HOST_NAME || 'localhost',
    base_url: process.env.BASE_URL || 'http://localhost:80',
    /* Production when not set: a forgotten variable must not expose Swagger nor disable the Content-Security-Policy */
    app_env: process.env.APP_ENV?.toLowerCase() || 'prod',
    log_format: process.env.LOG_FORMAT || 'combined',

    /* Database */
    db_uri: `${process.env.DB_SCHEME}://${process.env.DB_USER}:${readSecret('DB_PASSWORD')}@${process.env.DB_HOST}:5432/${process.env.DB_NAME}`,

    /* Rate Limiting */
    request_limit_per_second: Math.round(Number(process.env.REQUEST_LIMIT_PER_SECOND)) || 10,
    request_limit_time: (ms((process.env.REQUEST_LIMIT_TIME as StringValue) || "30min") || (30 * 60 * 1000)),

    /* Authentication */
    auth_app_url: process.env.AUTH_APP_URL || 'http://localhost:26001',
    /* Without a limit, a slow authentication server would keep every request of the API waiting */
    auth_request_timeout: 5000,

    /* CORS */
    corsOptions: {
        origin: (process.env.CORS_ALLOWED_ORIGINS || '').split(',').map(origin => origin.trim()),
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
    },

    /* Web push notifications */
    vapid_private_key: readSecret('VAPID_PRIVATE_KEY'),
    vapid_subject: process.env.VAPID_SUBJECT || 'mailto:contact@econoris.fr',
};


export default config;
