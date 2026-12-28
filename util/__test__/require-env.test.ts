import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { requireEnv } from "../require-env.ts";

// Made-up name, so the tests never touch a real variable
const NAME = "REQUIRE_ENV_TEST_VAR";

describe("requireEnv", () => {
    afterEach(() => {
        delete process.env[NAME];
    });

    test("returns the value when the variable is set", () => {
        process.env[NAME] = "some-value";

        assert.equal(requireEnv(NAME), "some-value");
    });

    test("throws an error naming the variable when it is not set", () => {
        assert.throws(() => requireEnv(NAME), {
            message: `Missing environment variable: ${NAME}.`,
        });
    });

    test("throws when the variable is set but empty", () => {
        process.env[NAME] = "";

        assert.throws(() => requireEnv(NAME), {
            message: `Missing environment variable: ${NAME}.`,
        });
    });
});
