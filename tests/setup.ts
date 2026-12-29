/* Runs before each test file, to give the application the configuration it refuses to start without.
   The values are fixed, so that no test depends on the .env file of the developer (dotenv never
   replaces a variable already set) nor on the files of the private values. */
process.env.REQUEST_LIMIT_PER_SECOND = '1';
process.env.REQUEST_LIMIT_TIME = '1min';
process.env.AUTH_APP_URL = 'http://localhost:26001';
process.env.CORS_ALLOWED_ORIGINS = 'http://localhost:26003';
process.env.VAPID_SUBJECT = 'mailto:contact@example.com';

jest.mock('../src/config/AppSecrets', () => ({
    __esModule: true,
    default: {
        db_uri: 'postgresql://user:password@localhost:5432/database',
        vapid_private_key: '',
    },
}));


export {};
