// Characterization tests: pin validation behavior (carried over from the
// Joi -> Zod port). Assertions avoid exact error messages.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";
import {
    signupValidation,
    loginValidation,
    forgotPasswordValidation,
    resetPasswordValidation,
} from "../auth-validation.ts";

const validSignup = {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    password: "secret123",
};

describe("signupValidation", () => {
    test("accepts valid input and returns it", () => {
        assert.deepEqual(signupValidation(validSignup), validSignup);
    });

    test("rejects with a ZodError (mapped to 400 by server.ts)", () => {
        assert.throws(
            () => signupValidation({ ...validSignup, email: "nope" }),
            z.ZodError,
        );
    });

    test("accepts optional adminPassword", () => {
        const data = { ...validSignup, adminPassword: "admin-pass" };
        assert.deepEqual(signupValidation(data), data);
    });

    test("trims string fields", () => {
        const result = signupValidation({
            ...validSignup,
            firstName: "  Ada  ",
            lastName: " Lovelace ",
            password: "  secret123  ",
        });
        assert.equal(result.firstName, "Ada");
        assert.equal(result.lastName, "Lovelace");
        assert.equal(result.password, "secret123");
    });

    test("lowercases and trims email", () => {
        const result = signupValidation({
            ...validSignup,
            email: "  Ada@Example.COM ",
        });
        assert.equal(result.email, "ada@example.com");
    });

    for (const field of [
        "firstName",
        "lastName",
        "email",
        "password",
    ] as const) {
        test(`rejects missing ${field}`, () => {
            const { [field]: _omit, ...data } = validSignup;
            assert.throws(() => signupValidation(data));
        });

        test(`rejects empty ${field}`, () => {
            assert.throws(() =>
                signupValidation({ ...validSignup, [field]: "" }),
            );
        });

        test(`rejects whitespace-only ${field}`, () => {
            assert.throws(() =>
                signupValidation({ ...validSignup, [field]: "   " }),
            );
        });

        test(`rejects null ${field}`, () => {
            assert.throws(() =>
                signupValidation({ ...validSignup, [field]: null }),
            );
        });
    }

    test("rejects names over 50 chars", () => {
        assert.throws(() =>
            signupValidation({ ...validSignup, firstName: "a".repeat(51) }),
        );
        assert.throws(() =>
            signupValidation({ ...validSignup, lastName: "a".repeat(51) }),
        );
    });

    test("accepts names of exactly 50 chars", () => {
        signupValidation({ ...validSignup, firstName: "a".repeat(50) });
    });

    test("rejects malformed emails", () => {
        for (const email of ["not-an-email", "a@", "@b.com", "a b@c.com"]) {
            assert.throws(
                () => signupValidation({ ...validSignup, email }),
                z.ZodError,
                email,
            );
        }
    });

    test("rejects email over 100 chars", () => {
        const email = `${"a".repeat(89)}@example.com`; // 101 chars
        assert.throws(() => signupValidation({ ...validSignup, email }));
    });

    test("rejects password shorter than 6 after trim", () => {
        assert.throws(() =>
            signupValidation({ ...validSignup, password: "  12345  " }),
        );
    });

    test("accepts password of exactly 6 and 50 chars", () => {
        signupValidation({ ...validSignup, password: "123456" });
        signupValidation({ ...validSignup, password: "a".repeat(50) });
    });

    test("rejects password over 50 chars", () => {
        assert.throws(() =>
            signupValidation({ ...validSignup, password: "a".repeat(51) }),
        );
    });

    test("rejects non-string values", () => {
        assert.throws(() =>
            signupValidation({ ...validSignup, firstName: 123 }),
        );
        assert.throws(() =>
            signupValidation({ ...validSignup, password: 123456 }),
        );
    });

    test("rejects unknown keys", () => {
        assert.throws(() =>
            signupValidation({ ...validSignup, isAdmin: true }),
        );
    });

    test("rejects empty adminPassword", () => {
        assert.throws(() =>
            signupValidation({ ...validSignup, adminPassword: "" }),
        );
    });
});

describe("loginValidation", () => {
    const valid = { email: "ada@example.com", password: "secret123" };

    test("accepts valid input", () => {
        assert.deepEqual(loginValidation(valid), valid);
    });

    test("lowercases email", () => {
        const result = loginValidation({
            ...valid,
            email: "ADA@EXAMPLE.COM",
        });
        assert.equal(result.email, "ada@example.com");
    });

    test("rejects short password", () => {
        assert.throws(() => loginValidation({ ...valid, password: "12345" }));
    });

    test("rejects missing fields", () => {
        assert.throws(() => loginValidation({ email: valid.email }));
        assert.throws(() => loginValidation({ password: valid.password }));
        assert.throws(() => loginValidation({}));
    });

    test("rejects unknown keys", () => {
        assert.throws(() => loginValidation({ ...valid, firstName: "Ada" }));
    });
});

describe("forgotPasswordValidation", () => {
    test("accepts and normalizes email", () => {
        assert.deepEqual(
            forgotPasswordValidation({ email: " Ada@Example.com " }),
            { email: "ada@example.com" },
        );
    });

    test("rejects missing or invalid email", () => {
        assert.throws(() => forgotPasswordValidation({}));
        assert.throws(() => forgotPasswordValidation({ email: "nope" }));
    });

    test("rejects unknown keys", () => {
        assert.throws(() =>
            forgotPasswordValidation({
                email: "ada@example.com",
                password: "secret123",
            }),
        );
    });
});

describe("resetPasswordValidation", () => {
    const valid = {
        tempId: "6f1c2b8e-3a4d-4e5f-9a7b-1c2d3e4f5a6b",
        newPassword: "secret123",
    };

    test("accepts valid input", () => {
        assert.deepEqual(resetPasswordValidation(valid), valid);
    });

    test("trims newPassword", () => {
        const result = resetPasswordValidation({
            ...valid,
            newPassword: "  secret123 ",
        });
        assert.equal(result.newPassword, "secret123");
    });

    test("rejects missing or empty tempId", () => {
        assert.throws(() =>
            resetPasswordValidation({ newPassword: valid.newPassword }),
        );
        assert.throws(() => resetPasswordValidation({ ...valid, tempId: "" }));
    });

    // Current behavior: any non-empty string passes (non-UUIDs then 500 in
    // the DB query). Flip this test if tempId becomes z.uuid().
    test("accepts a non-UUID tempId (current behavior)", () => {
        resetPasswordValidation({ ...valid, tempId: "not-a-uuid" });
    });

    test("rejects short newPassword", () => {
        assert.throws(() =>
            resetPasswordValidation({ ...valid, newPassword: "123" }),
        );
    });

    test("rejects unknown keys", () => {
        assert.throws(() =>
            resetPasswordValidation({ ...valid, email: "ada@example.com" }),
        );
    });
});
