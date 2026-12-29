import dotenv from 'dotenv';
import ms, { type StringValue } from 'ms';


dotenv.config();



/**
 * Public configuration of the application: nothing here is secret.
 * The private values are read by AppSecrets.
 */
interface AppConfigInterface {
    /* Application configuration */
    readonly app_name: string;
    readonly app_port: number;
    readonly host_name: string;
    readonly app_env: string;
    readonly log_format: string;

    /* Rate Limiting */
    /* Number of requests allowed per second and per IP address, on average over the period below */
    readonly request_limit_per_second: number;
    /* Period over which the requests are counted, in milliseconds */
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
    /* Contact given to the push services of the browsers, in case the notifications cause them a problem */
    readonly vapid_subject: string;
}


/* The port exposed by the Docker image */
const DEFAULT_APP_PORT = 80;
const HIGHEST_PORT = 65535;


/**
 * Reads a variable that the application cannot do without.
 * It has no default value: the right one depends on the installation, and a wrong one would be hard to notice.
 * @param name The name of the variable
 * @returns The value of the variable
 * @throws Error if the variable is missing or empty, which stops the application at startup
 */
function readRequiredVariable(name: string): string {
    const value = process.env[name]?.trim();
    if (!value) throw new Error(`${name} must be set (see .env.example)`);

    return value;
}


/**
 * Reads the port on which the API listens.
 * @returns The value of APP_PORT, or the default port if it is not set
 * @throws Error if APP_PORT is not a port number, which stops the application at startup
 */
function readAppPort(): number {
    const portText = process.env.APP_PORT?.trim();
    if (!portText) return DEFAULT_APP_PORT;

    const port = Number(portText);
    if (!Number.isInteger(port) || port < 1 || port > HIGHEST_PORT) {
        throw new Error(`APP_PORT must be a port number between 1 and ${HIGHEST_PORT}`);
    }

    return port;
}


/**
 * Reads a whole number.
 * @param name The name of the variable
 * @returns The number
 * @throws Error if the variable is missing, or is not a whole number greater than 0
 */
function readPositiveInteger(name: string): number {
    const value = Number(readRequiredVariable(name));

    if (!Number.isInteger(value) || value < 1) {
        throw new Error(`${name} must be a whole number greater than 0`);
    }

    return value;
}


/**
 * Reads a duration.
 * @param name The name of the variable
 * @returns The duration, in milliseconds
 * @throws Error if the variable is missing, or is not written like "15min" or "1h"
 */
function readDuration(name: string): number {
    const duration = ms(readRequiredVariable(name) as StringValue);

    if (!duration || duration < 0) {
        throw new Error(`${name} must be a duration, such as 15min or 1h`);
    }

    return duration;
}


const config: AppConfigInterface = {
    /* Application configuration */
    app_name: "Econoris",
    app_port: readAppPort(),
    /* Every network interface: on "localhost", the API could not be reached from outside its container */
    host_name: '0.0.0.0',
    /* Production when not set: a forgotten variable must not expose Swagger nor disable the Content-Security-Policy */
    app_env: process.env.APP_ENV?.toLowerCase() || 'prod',
    log_format: process.env.LOG_FORMAT || 'combined',

    /* Rate Limiting */
    request_limit_per_second: readPositiveInteger('REQUEST_LIMIT_PER_SECOND'),
    request_limit_time: readDuration('REQUEST_LIMIT_TIME'),

    /* Authentication */
    auth_app_url: readRequiredVariable('AUTH_APP_URL'),
    /* Without a limit, a slow authentication server would keep every request of the API waiting */
    auth_request_timeout: 5000,

    /* CORS */
    corsOptions: {
        origin: readRequiredVariable('CORS_ALLOWED_ORIGINS').split(',').map(origin => origin.trim()),
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        credentials: true,
        allowedHeaders: ['Content-Type', 'Authorization'],
    },

    /* Web push notifications */
    vapid_subject: readRequiredVariable('VAPID_SUBJECT'),
};


export default config;
