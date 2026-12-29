import dotenv from 'dotenv';
import fs from 'node:fs';


/* Quiet, because AppConfig already logs the loading of .env */
dotenv.config({ quiet: true });



/**
 * Private values of the application: never log them, never send them to a client.
 * Each one is alone in its own file. The environment only holds the path of that file, in a variable
 * ending with _FILE: the value itself appears neither in .env nor in "docker inspect".
 */
interface AppSecretsInterface {
    /* Database */
    /* Address of the database: postgresql://user:password@host:5432/database */
    readonly db_uri: string;

    /* Web push notifications */
    /* Private VAPID key, in base64url: the browsers only show the notifications signed with it.
       Empty: the API sends no web push notification */
    readonly vapid_private_key: string;
}


const DATABASE_URI_PATTERN = /^postgres(ql)?:\/\//;


/**
 * Reads the private value held by a file.
 * @param pathVariable The name of the variable giving the path of the file
 * @returns The value without its line break, or an empty string if the variable is not set
 * @throws Error if the file cannot be read, which stops the application at startup
 */
function readOptionalSecret(pathVariable: string): string {
    const secretFile = process.env[pathVariable]?.trim();
    if (!secretFile) return '';

    try {
        return fs.readFileSync(secretFile, 'utf8').trim();
    } catch (error) {
        throw new Error(`${pathVariable}: cannot read the file "${secretFile}" (${(error as NodeJS.ErrnoException).code})`);
    }
}


/**
 * Reads a private value that the application cannot do without.
 * The error messages of this function and of the next one never show the value: they end up in the logs.
 * @param pathVariable The name of the variable giving the path of the file
 * @returns The value without its line break
 * @throws Error if the variable is not set, or if its file is missing or empty
 */
function readRequiredSecret(pathVariable: string): string {
    if (!process.env[pathVariable]?.trim()) {
        throw new Error(`${pathVariable} must be set to the path of the file holding the value (see .env.example)`);
    }

    const secret = readOptionalSecret(pathVariable);
    if (!secret) throw new Error(`${pathVariable}: the file is empty`);

    return secret;
}


/**
 * Reads the address of the database.
 * It is checked here because the database driver would only answer that the connection failed.
 * @param pathVariable The name of the variable giving the path of the file
 * @returns The address of the database
 * @throws Error if the address is missing or malformed
 */
function readDatabaseUri(pathVariable: string): string {
    const databaseUri = readRequiredSecret(pathVariable);

    if (!DATABASE_URI_PATTERN.test(databaseUri) || !URL.canParse(databaseUri)) {
        throw new Error(`${pathVariable}: the file must hold postgresql://user:password@host:5432/database, with the special characters of the password percent-encoded`);
    }

    return databaseUri;
}


const secrets: AppSecretsInterface = {
    /* Database */
    db_uri: readDatabaseUri('DB_URI_FILE'),

    /* Web push notifications */
    vapid_private_key: readOptionalSecret('VAPID_PRIVATE_KEY_FILE'),
};


export default secrets;
