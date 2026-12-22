import { getDatabase } from '../database/opSqlite';
import { defaultApi, type AppServices } from './thunks';

/** The real database and API, used by the running app. */
export const services: AppServices = { getDatabase, api: defaultApi };
