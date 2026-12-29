import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';



const DATABASE_URI = 'postgresql://econoris_api:p%40ssword@econoris-database:5432/econoris';
const VAPID_PRIVATE_KEY = 'q1w2e3r4t5y6u7i8o9p0a1s2d3f4g5h6j7k8l9z0x1c';



/**
 * AppSecrets tests: the private values come from files only, and the application
 * does not start without the ones it needs.
 */
describe('AppSecrets tests', () => {
    const originalEnvironment = process.env;
    let temporaryDirectory: string;


    /**
     * Writes a private value in its file, and gives the path of this file to the application.
     * @param pathVariable The name of the variable giving the path of the file
     * @param content The content of the file
     */
    function setSecretFile(pathVariable: string, content: string): void {
        const secretFile = path.join(temporaryDirectory, pathVariable);
        fs.writeFileSync(secretFile, content);

        process.env[pathVariable] = secretFile;
    }


    beforeEach(() => {
        process.env = { ...originalEnvironment };
        temporaryDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'econoris-secrets-'));

        /* Without this mock, dotenv would read the variables from the .env file of the developer */
        jest.doMock('dotenv', () => ({ config: jest.fn() }));

        setSecretFile('DB_URI_FILE', DATABASE_URI);
        setSecretFile('VAPID_PRIVATE_KEY_FILE', VAPID_PRIVATE_KEY);
    });


    afterEach(() => {
        process.env = originalEnvironment;
        fs.rmSync(temporaryDirectory, { recursive: true, force: true });
        jest.dontMock('dotenv');
    });


    it('Reads each private value in its file, without its line break', () => {
        setSecretFile('DB_URI_FILE', `${DATABASE_URI}\n`);

        expect(loadAppSecrets()).toEqual({
            db_uri: DATABASE_URI,
            vapid_private_key: VAPID_PRIVATE_KEY,
        });
    });


    it('Stops when DB_URI_FILE is missing or empty', () => {
        delete process.env.DB_URI_FILE;
        expect(() => loadAppSecrets()).toThrow('DB_URI_FILE must be set');

        process.env.DB_URI_FILE = '';
        expect(() => loadAppSecrets()).toThrow('DB_URI_FILE must be set');
    });


    it('Stops when the file of DB_URI_FILE does not exist or is empty', () => {
        process.env.DB_URI_FILE = path.join(temporaryDirectory, 'missing');
        expect(() => loadAppSecrets()).toThrow('DB_URI_FILE: cannot read the file');

        setSecretFile('DB_URI_FILE', '\n');
        expect(() => loadAppSecrets()).toThrow('DB_URI_FILE: the file is empty');
    });


    it('Ignores a private value written directly in a variable', () => {
        delete process.env.DB_URI_FILE;
        process.env.DB_URI = DATABASE_URI;

        expect(() => loadAppSecrets()).toThrow('DB_URI_FILE must be set');
    });


    it.each([
        'mysql://user:hidden@host:3306/database',
        'postgresql://user:hidden/password@host:5432/database',
    ])('Refuses an invalid address of the database, without showing it (%s)', (invalidAddress) => {
        setSecretFile('DB_URI_FILE', invalidAddress);

        const errorMessage = getLoadingError().message;

        expect(errorMessage).toContain('DB_URI_FILE: the file must hold');
        expect(errorMessage).not.toContain('hidden');
    });


    it('Starts without VAPID key: only the web push notifications are disabled', () => {
        delete process.env.VAPID_PRIVATE_KEY_FILE;
        expect(loadAppSecrets().vapid_private_key).toBe('');

        setSecretFile('VAPID_PRIVATE_KEY_FILE', '');
        expect(loadAppSecrets().vapid_private_key).toBe('');
    });


    it('Stops when the file of the VAPID key does not exist, instead of silently disabling the notifications', () => {
        process.env.VAPID_PRIVATE_KEY_FILE = path.join(temporaryDirectory, 'missing');

        expect(() => loadAppSecrets()).toThrow('VAPID_PRIVATE_KEY_FILE: cannot read the file');
    });
});



/*=========*/
/* HELPERS */
/*=========*/
/**
 * Loads a fresh copy of AppSecrets, because it reads the files when it is imported.
 * The real one: tests/setup.ts replaces it for the other tests.
 */
function loadAppSecrets() {
    let appSecrets;

    jest.isolateModules(() => {
        appSecrets = jest.requireActual('../../src/config/AppSecrets').default;
    });

    return appSecrets as any;
}

/**
 * Loads AppSecrets with invalid values.
 * @returns The error that stops the application
 */
function getLoadingError(): Error {
    try {
        loadAppSecrets();
    } catch (error) {
        return error as Error;
    }

    throw new Error('AppSecrets accepted the invalid value');
}
