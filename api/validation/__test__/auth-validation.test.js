// Characterization tests: pin current validation behavior so the Joi -> Zod
// port can be checked against it. Assertions avoid exact error messages.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
    signupValidation,
    loginValidation,
    forgotPasswordValidation,
    resetPasswordValidation,
} from "../auth-validation.js";

const validSignup = {
    firstName: "Ada",
    lastName: "Lovelace",
    email: "ada@example.com",
    password: "secret123",
};

describe("signupValidation", () => {
    test("accepts valid input and returns it", async () => {
        assert.deepEqual(await signupValidation(validSignup), validSignup);
    });

    test("accepts optional adminPassword", async () => {
        const data = { ...validSignup, adminPassword: "admin-pass" };
        assert.deepEqual(await signupValidation(data), data);
    });

    test("trims string fields", async () => {
        const result = await signupValidation({
            ...validSignup,
            firstName: "  Ada  ",
            lastName: " Lovelace ",
            password: "  secret123  ",
        });
        assert.equal(result.firstName, "Ada");
        assert.equal(result.lastName, "Lovelace");
        assert.equal(result.password, "secret123");
    });

    test("lowercases and trims email", async () => {
        const result = await signupValidation({
            ...validSignup,
            email: "  Ada@Example.COM ",
        });
        assert.equal(result.email, "ada@example.com");
    });

    for (const field of ["firstName", "lastName", "email", "password"]) {
        test(`rejects missing ${field}`, async () => {
            const { [field]: _omit, ...data } = validSignup;
            await assert.rejects(signupValidation(data));
        });

        test(`rejects empty ${field}`, async () => {
            await assert.rejects(
                signupValidation({ ...validSignup, [field]: "" }),
            );
        });

        test(`rejects whitespace-only ${field}`, async () => {
            await assert.rejects(
                signupValidation({ ...validSignup, [field]: "   " }),
            );
        });

        test(`rejects null ${field}`, async () => {
            await assert.rejects(
                signupValidation({ ...validSignup, [field]: null }),
            );
        });
    }

    test("rejects names over 50 chars", async () => {
        await assert.rejects(
            signupValidation({ ...validSignup, firstName: "a".repeat(51) }),
        );
        await assert.rejects(
            signupValidation({ ...validSignup, lastName: "a".repeat(51) }),
        );
    });

    test("accepts names of exactly 50 chars", async () => {
        await signupValidation({ ...validSignup, firstName: "a".repeat(50) });
    });

    test("rejects malformed emails", async () => {
        for (const email of ["not-an-email", "a@", "@b.com", "a b@c.com"]) {
            await assert.rejects(
                signupValidation({ ...validSignup, email }),
                undefined,
                email,
            );
        }
    });

    test("rejects email over 100 chars", async () => {
        const email = `${"a".repeat(89)}@example.com`; // 101 chars
        await assert.rejects(signupValidation({ ...validSignup, email }));
    });

    test("rejects password shorter than 6 after trim", async () => {
        await assert.rejects(
            signupValidation({ ...validSignup, password: "  12345  " }),
        );
    });

    test("accepts password of exactly 6 and 50 chars", async () => {
        await signupValidation({ ...validSignup, password: "123456" });
        await signupValidation({ ...validSignup, password: "a".repeat(50) });
    });

    test("rejects password over 50 chars", async () => {
        await assert.rejects(
            signupValidation({ ...validSignup, password: "a".repeat(51) }),
        );
    });

    test("rejects non-string values", async () => {
        await assert.rejects(
            signupValidation({ ...validSignup, firstName: 123 }),
        );
        await assert.rejects(
            signupValidation({ ...validSignup, password: 123456 }),
        );
    });

    test("rejects unknown keys", async () => {
        await assert.rejects(
            signupValidation({ ...validSignup, isAdmin: true }),
        );
    });

    test("rejects empty adminPassword", async () => {
        await assert.rejects(
            signupValidation({ ...validSignup, adminPassword: "" }),
        );
    });
});

describe("loginValidation", () => {
    const valid = { email: "ada@example.com", password: "secret123" };

    test("accepts valid input", async () => {
        assert.deepEqual(await loginValidation(valid), valid);
    });

    test("lowercases email", async () => {
        const result = await loginValidation({
            ...valid,
            email: "ADA@EXAMPLE.COM",
        });
        assert.equal(result.email, "ada@example.com");
    });

    test("rejects short password", async () => {
        await assert.rejects(loginValidation({ ...valid, password: "12345" }));
    });

    test("rejects missing fields", async () => {
        await assert.rejects(loginValidation({ email: valid.email }));
        await assert.rejects(loginValidation({ password: valid.password }));
        await assert.rejects(loginValidation({}));
    });

    test("rejects unknown keys", async () => {
        await assert.rejects(loginValidation({ ...valid, firstName: "Ada" }));
    });
});

describe("forgotPasswordValidation", () => {
    test("accepts and normalizes email", async () => {
        assert.deepEqual(
            await forgotPasswordValidation({ email: " Ada@Example.com " }),
            { email: "ada@example.com" },
        );
    });

    test("rejects missing or invalid email", async () => {
        await assert.rejects(forgotPasswordValidation({}));
        await assert.rejects(forgotPasswordValidation({ email: "nope" }));
    });

    test("rejects unknown keys", async () => {
        await assert.rejects(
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

    test("accepts valid input", async () => {
        assert.deepEqual(await resetPasswordValidation(valid), valid);
    });

    test("trims newPassword", async () => {
        const result = await resetPasswordValidation({
            ...valid,
            newPassword: "  secret123 ",
        });
        assert.equal(result.newPassword, "secret123");
    });

    test("rejects missing or empty tempId", async () => {
        await assert.rejects(
            resetPasswordValidation({ newPassword: valid.newPassword }),
        );
        await assert.rejects(resetPasswordValidation({ ...valid, tempId: "" }));
    });

    // Current behavior: any non-empty string passes (non-UUIDs then 500 in
    // the DB query). Flip this test if tempId becomes z.uuid().
    test("accepts a non-UUID tempId (current behavior)", async () => {
        await resetPasswordValidation({ ...valid, tempId: "not-a-uuid" });
    });

    test("rejects short newPassword", async () => {
        await assert.rejects(
            resetPasswordValidation({ ...valid, newPassword: "123" }),
        );
    });

    test("rejects unknown keys", async () => {
        await assert.rejects(
            resetPasswordValidation({ ...valid, email: "ada@example.com" }),
        );
    });
});
