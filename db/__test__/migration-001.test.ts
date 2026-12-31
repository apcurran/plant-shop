import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import pgPromise from "pg-promise";

import { requireEnv } from "../../util/require-env.ts";

// Runs against a throwaway database, e.g.:
//   createdb evergreen_migration_test
//   TEST_DATABASE_URL=postgres://localhost/evergreen_migration_test \
//       npm run test:db
const url = process.env.TEST_DATABASE_URL;
const skip = url ? false : "TEST_DATABASE_URL not set";

// Never run against a real database: these tests drop app_user.
if (url) {
    const dbName = (connStr: string) => new URL(connStr).pathname.slice(1);

    if (!dbName(url).endsWith("_test")) {
        throw new Error("TEST_DATABASE_URL must point to a *_test database.");
    }
    if (
        process.env.DATABASE_URL &&
        dbName(url) === dbName(process.env.DATABASE_URL)
    ) {
        throw new Error(
            "TEST_DATABASE_URL must not be the app's DATABASE_URL database.",
        );
    }
}

const migrationFile = path.join(
    import.meta.dirname,
    "../migrations/001-unique-user-email.sql",
);

const pgp = pgPromise();
const testDb = url ? pgp(url) : null;

/** The test database. Throws if TEST_DATABASE_URL isn't set. */
function getDb() {
    if (!testDb) {
        throw new Error("TEST_DATABASE_URL not set");
    }

    return testDb;
}

/**
 * Run the migration through psql, the same way it runs on Dokku.
 * Throws if psql exits non-zero (ON_ERROR_STOP is set in the file).
 */
function runMigration() {
    execFileSync(
        "psql",
        [requireEnv("TEST_DATABASE_URL"), "-X", "-q", "-f", migrationFile],
        { stdio: "pipe" },
    );
}

/**
 * Assert that running the migration fails with stderr matching `pattern`.
 */
function assertMigrationFails(pattern: RegExp) {
    assert.throws(runMigration, (err) => {
        assert.ok(err instanceof Error && "stderr" in err);
        assert.match(String(err.stderr), pattern);
        return true;
    });
}

/** Emails in insertion order */
function getEmails(): Promise<(string | null)[]> {
    return getDb().map(
        "SELECT email FROM app_user ORDER BY user_id",
        [],
        (row) => row.email,
    );
}

beforeEach(async () => {
    if (!testDb) return;

    // app_user as it was before the migration. Written out here so the test
    // keeps working now that db-schema.sql has the constraint.
    await testDb.none(`
        DROP TABLE IF EXISTS app_user CASCADE;
        CREATE TABLE app_user(
            user_id SERIAL PRIMARY KEY,
            first_name VARCHAR(50),
            last_name VARCHAR(50),
            email VARCHAR(100),
            password VARCHAR,
            is_admin BOOLEAN
        );
    `);
});

after(() => pgp.end());

test(
    "normalizes emails and leaves clean ones unchanged",
    { skip },
    async () => {
        await getDb().none(`
        INSERT INTO app_user (email)
        VALUES (' Foo@X.com '), ('bar@y.com')
    `);

        runMigration();

        assert.deepEqual(await getEmails(), ["foo@x.com", "bar@y.com"]);
    },
);

test("keeps user ids unchanged", { skip }, async () => {
    await getDb().none(`
        INSERT INTO app_user (email)
        VALUES ('A@x.com'), ('b@x.com'), ('C@x.com')
    `);
    const idsBefore = await getDb().map(
        "SELECT user_id FROM app_user ORDER BY user_id",
        [],
        (row) => row.user_id,
    );

    runMigration();

    const idsAfter = await getDb().map(
        "SELECT user_id FROM app_user ORDER BY user_id",
        [],
        (row) => row.user_id,
    );
    assert.deepEqual(idsAfter, idsBefore);
});

test("adds a UNIQUE constraint that rejects duplicates", { skip }, async () => {
    await getDb().none(`INSERT INTO app_user (email) VALUES ('foo@x.com')`);

    runMigration();

    const constraint = await getDb().oneOrNone(`
        SELECT contype
        FROM pg_constraint
        WHERE conname = 'app_user_email_key'
    `);
    assert.equal(constraint?.contype, "u");

    await assert.rejects(
        getDb().none(`INSERT INTO app_user (email) VALUES ('foo@x.com')`),
        { code: "23505" },
    );
});

test("makes email NOT NULL", { skip }, async () => {
    runMigration();

    await assert.rejects(
        getDb().none(`INSERT INTO app_user (email) VALUES (NULL)`),
        { code: "23502" },
    );
});

test(
    "fails and changes nothing when emails differ only by case",
    { skip },
    async () => {
        await getDb().none(`
            INSERT INTO app_user (email)
            VALUES ('Foo@x.com'), ('foo@x.com')
        `);

        assertMigrationFails(/could not create unique index/);

        // the lowercase UPDATE ran before the failure; it must be rolled back
        assert.deepEqual(await getEmails(), ["Foo@x.com", "foo@x.com"]);
    },
);

test("fails and changes nothing when an email is NULL", { skip }, async () => {
    await getDb().none(`
            INSERT INTO app_user (email)
            VALUES (NULL), ('Foo@x.com')
        `);

    assertMigrationFails(/contains null values/);

    assert.deepEqual(await getEmails(), [null, "Foo@x.com"]);
});

test("fails cleanly when run twice", { skip }, async () => {
    await getDb().none(`INSERT INTO app_user (email) VALUES ('foo@x.com')`);
    runMigration();

    assertMigrationFails(/already exists/);

    assert.deepEqual(await getEmails(), ["foo@x.com"]);
});
