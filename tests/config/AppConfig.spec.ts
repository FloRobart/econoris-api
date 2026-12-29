/**
 * AppConfig tests: the default values, and the values that the application cannot do without.
 */
describe('AppConfig tests', () => {
    const originalEnvironment = process.env;


    beforeEach(() => {
        process.env = { ...originalEnvironment };

        /* Without this mock, dotenv would read the variables from the .env file of the developer */
        jest.doMock('dotenv', () => ({ config: jest.fn() }));
    });


    afterEach(() => {
        process.env = originalEnvironment;
        jest.dontMock('dotenv');
    });


    it('Uses the production behaviours when APP_ENV is not set', () => {
        delete process.env.APP_ENV;

        expect(loadAppConfig().app_env).toBe('prod');
    });


    it('Keeps the environment given by APP_ENV, in lower case', () => {
        process.env.APP_ENV = 'DEV';

        expect(loadAppConfig().app_env).toBe('dev');
    });


    it('Listens on port 80 when APP_PORT is missing or empty', () => {
        delete process.env.APP_PORT;
        expect(loadAppConfig().app_port).toBe(80);

        process.env.APP_PORT = '';
        expect(loadAppConfig().app_port).toBe(80);
    });


    it('Listens on the port given by APP_PORT', () => {
        process.env.APP_PORT = '26002';

        expect(loadAppConfig().app_port).toBe(26002);
    });


    it.each(['http', '0', '80.5', '65536'])('Stops when APP_PORT is not a port number (%s)', (invalidPort) => {
        process.env.APP_PORT = invalidPort;

        expect(() => loadAppConfig()).toThrow('APP_PORT must be a port number');
    });


    it.each([
        'REQUEST_LIMIT_PER_SECOND',
        'REQUEST_LIMIT_TIME',
        'AUTH_APP_URL',
        'CORS_ALLOWED_ORIGINS',
        'VAPID_SUBJECT',
    ])('Stops when %s is missing or empty', (variableName) => {
        delete process.env[variableName];
        expect(() => loadAppConfig()).toThrow(`${variableName} must be set`);

        process.env[variableName] = ' ';
        expect(() => loadAppConfig()).toThrow(`${variableName} must be set`);
    });


    it('Reads the limit of requests, with its period in milliseconds', () => {
        process.env.REQUEST_LIMIT_PER_SECOND = '3';
        process.env.REQUEST_LIMIT_TIME = '1h';

        const appConfig = loadAppConfig();

        expect(appConfig.request_limit_per_second).toBe(3);
        expect(appConfig.request_limit_time).toBe(60 * 60 * 1000);
    });


    it.each([
        ['REQUEST_LIMIT_PER_SECOND', 'ten'],
        ['REQUEST_LIMIT_PER_SECOND', '0'],
        ['REQUEST_LIMIT_PER_SECOND', '2.5'],
        ['REQUEST_LIMIT_TIME', 'soon'],
        ['REQUEST_LIMIT_TIME', '0min'],
        ['REQUEST_LIMIT_TIME', '-1h'],
    ])('Stops when %s is invalid (%s)', (variableName, invalidValue) => {
        process.env[variableName] = invalidValue;

        expect(() => loadAppConfig()).toThrow(`${variableName} must be a`);
    });


    it('Allows every origin of CORS_ALLOWED_ORIGINS, separated by commas', () => {
        process.env.CORS_ALLOWED_ORIGINS = 'https://app.example.com, http://localhost:26003';

        expect(loadAppConfig().corsOptions.origin).toEqual(['https://app.example.com', 'http://localhost:26003']);
    });
});



/*=========*/
/* HELPERS */
/*=========*/
/**
 * Loads a fresh copy of AppConfig, because it reads the environment when it is imported.
 */
function loadAppConfig() {
    let appConfig;

    jest.isolateModules(() => {
        appConfig = require('../../src/config/AppConfig').default;
    });

    return appConfig as any;
}
