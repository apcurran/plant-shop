// Characterization tests: pin validation behavior (carried over from the
// Joi -> Zod port). Assertions avoid exact error messages.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

import {
    createCheckoutSessionValidation,
    verifyCheckoutValidation,
} from "../orders-validation.ts";

const validUserData = {
    street: "123 Fern St",
    city: "Austin",
    state: "TX",
    zip: "78701",
};

const validItem = { productId: 1, productExtraInfoId: 2, itemQuantity: 3 };

const valid = { userData: validUserData, items: [validItem] };

const withUserData = (userData: object) => ({
    ...valid,
    userData: { ...validUserData, ...userData },
});

const withItem = (item: object) => ({
    ...valid,
    items: [{ ...validItem, ...item }],
});

describe("createCheckoutSessionValidation", () => {
    test("accepts valid input and returns it", () => {
        assert.deepEqual(createCheckoutSessionValidation(valid), valid);
    });

    test("accepts multiple items", () => {
        const data = {
            ...valid,
            items: [validItem, { ...validItem, productId: 5 }],
        };
        assert.deepEqual(createCheckoutSessionValidation(data), data);
    });

    test("trims street, city and zip", () => {
        const result = createCheckoutSessionValidation(
            withUserData({
                street: " 123 Fern St ",
                city: " Austin ",
                zip: " 78701 ",
            }),
        );
        assert.deepEqual(result.userData, validUserData);
    });

    test("rejects missing userData or items", () => {
        assert.throws(() =>
            createCheckoutSessionValidation({ items: valid.items }),
        );
        assert.throws(() =>
            createCheckoutSessionValidation({ userData: validUserData }),
        );
    });

    for (const field of ["street", "city", "state", "zip"] as const) {
        test(`rejects missing ${field}`, () => {
            const { [field]: _omit, ...userData } = validUserData;
            assert.throws(() =>
                createCheckoutSessionValidation({ ...valid, userData }),
            );
        });

        test(`rejects empty ${field}`, () => {
            assert.throws(() =>
                createCheckoutSessionValidation(withUserData({ [field]: "" })),
            );
        });
    }

    test("rejects whitespace-only street and city", () => {
        assert.throws(() =>
            createCheckoutSessionValidation(withUserData({ street: "   " })),
        );
        assert.throws(() =>
            createCheckoutSessionValidation(withUserData({ city: "   " })),
        );
    });

    test("rejects state that is not exactly 2 chars", () => {
        for (const state of ["T", "TEX"]) {
            assert.throws(() =>
                createCheckoutSessionValidation(withUserData({ state })),
            );
        }
    });

    test("does not trim state", () => {
        assert.throws(() =>
            createCheckoutSessionValidation(withUserData({ state: " TX" })),
        );
    });

    test("accepts only 5-digit zips", () => {
        for (const zip of ["7870", "787011", "78701-1234", "abcde"]) {
            assert.throws(
                () => createCheckoutSessionValidation(withUserData({ zip })),
                z.ZodError,
                zip,
            );
        }
    });

    test("rejects empty items array", () => {
        assert.throws(() =>
            createCheckoutSessionValidation({ ...valid, items: [] }),
        );
    });

    for (const field of [
        "productId",
        "productExtraInfoId",
        "itemQuantity",
    ] as const) {
        test(`rejects missing ${field}`, () => {
            const { [field]: _omit, ...item } = validItem;
            assert.throws(() =>
                createCheckoutSessionValidation({ ...valid, items: [item] }),
            );
        });

        test(`rejects zero, negative and fractional ${field}`, () => {
            for (const value of [0, -1, 1.5]) {
                assert.throws(
                    () =>
                        createCheckoutSessionValidation(
                            withItem({ [field]: value }),
                        ),
                    z.ZodError,
                    `${field}=${value}`,
                );
            }
        });
    }

    // Joi used to coerce numeric strings; the Zod port is strict on purpose
    // (the client sends real numbers).
    test("rejects numeric strings for ids and quantity", () => {
        assert.throws(() =>
            createCheckoutSessionValidation(withItem({ productId: "1" })),
        );
        assert.throws(() =>
            createCheckoutSessionValidation(withItem({ itemQuantity: "3" })),
        );
    });

    test("rejects non-numeric strings for ids", () => {
        assert.throws(() =>
            createCheckoutSessionValidation(withItem({ productId: "abc" })),
        );
    });

    test("rejects unknown keys at every level", () => {
        assert.throws(() =>
            createCheckoutSessionValidation({ ...valid, total: 100 }),
        );
        assert.throws(() =>
            createCheckoutSessionValidation(withUserData({ country: "US" })),
        );
        assert.throws(() =>
            createCheckoutSessionValidation(withItem({ price: 1 })),
        );
    });
});

describe("verifyCheckoutValidation", () => {
    test("accepts a Checkout Session id", () => {
        assert.deepEqual(
            verifyCheckoutValidation({ sessionId: "cs_test_a1" }),
            {
                sessionId: "cs_test_a1",
            },
        );
    });

    test("rejects a missing or non-session id", () => {
        assert.throws(() => verifyCheckoutValidation({}));
        assert.throws(() => verifyCheckoutValidation({ sessionId: "pi_123" }));
        assert.throws(() => verifyCheckoutValidation({ sessionId: 123 }));
    });

    test("rejects unknown keys like the old orderId", () => {
        assert.throws(() =>
            verifyCheckoutValidation({ sessionId: "cs_test_a1", orderId: 1 }),
        );
    });
});
