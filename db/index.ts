import pgPromise from "pg-promise";
import { requireEnv } from "../util/require-env.ts";

const pgp = pgPromise({ capSQL: true });

export const db = pgp({
    connectionString: requireEnv("DATABASE_URL"),
    ssl: {
        rejectUnauthorized: false,
    },
});
