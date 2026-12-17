// Characterization tests: pin current validation behavior so the Joi -> Zod
// port can be checked against it. Assertions avoid exact error messages.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { createCheckoutSessionValidation } from "../orders-validation.js";

const validUserData = {
    street: "123 Fern St",
    city: "Austin",
    state: "TX",
    zip: "78701",
};

const validItem = { productId: 1, productExtraInfoId: 2, itemQuantity: 3 };

const valid = { userData: validUserData, items: [validItem] };

/** @param {object} userData */
const withUserData = (userData) => ({
    ...valid,
    userData: { ...validUserData, ...userData },
});

/** @param {object} item */
const withItem = (item) => ({ ...valid, items: [{ ...validItem, ...item }] });

describe("createCheckoutSessionValidation", () => {
    test("accepts valid input and returns it", async () => {
        assert.deepEqual(await createCheckoutSessionValidation(valid), valid);
    });

    test("accepts multiple items", async () => {
        const data = {
            ...valid,
            items: [validItem, { ...validItem, productId: 5 }],
        };
        assert.deepEqual(await createCheckoutSessionValidation(data), data);
    });

    test("trims street, city and zip", async () => {
        const result = await createCheckoutSessionValidation(
            withUserData({
                street: " 123 Fern St ",
                city: " Austin ",
                zip: " 78701 ",
            }),
        );
        assert.deepEqual(result.userData, validUserData);
    });

    test("rejects missing userData or items", async () => {
        await assert.rejects(
            createCheckoutSessionValidation({ items: valid.items }),
        );
        await assert.rejects(
            createCheckoutSessionValidation({ userData: validUserData }),
        );
    });

    for (const field of ["street", "city", "state", "zip"]) {
        test(`rejects missing ${field}`, async () => {
            const { [field]: _omit, ...userData } = validUserData;
            await assert.rejects(
                createCheckoutSessionValidation({ ...valid, userData }),
            );
        });

        test(`rejects empty ${field}`, async () => {
            await assert.rejects(
                createCheckoutSessionValidation(withUserData({ [field]: "" })),
            );
        });
    }

    test("rejects whitespace-only street and city", async () => {
        await assert.rejects(
            createCheckoutSessionValidation(withUserData({ street: "   " })),
        );
        await assert.rejects(
            createCheckoutSessionValidation(withUserData({ city: "   " })),
        );
    });

    test("rejects state that is not exactly 2 chars", async () => {
        for (const state of ["T", "TEX"]) {
            await assert.rejects(
                createCheckoutSessionValidation(withUserData({ state })),
            );
        }
    });

    test("does not trim state", async () => {
        await assert.rejects(
            createCheckoutSessionValidation(withUserData({ state: " TX" })),
        );
    });

    test("accepts only 5-digit zips", async () => {
        for (const zip of ["7870", "787011", "78701-1234", "abcde"]) {
            await assert.rejects(
                createCheckoutSessionValidation(withUserData({ zip })),
                undefined,
                zip,
            );
        }
    });

    test("rejects empty items array", async () => {
        await assert.rejects(
            createCheckoutSessionValidation({ ...valid, items: [] }),
        );
    });

    for (const field of ["productId", "productExtraInfoId", "itemQuantity"]) {
        test(`rejects missing ${field}`, async () => {
            const { [field]: _omit, ...item } = validItem;
            await assert.rejects(
                createCheckoutSessionValidation({ ...valid, items: [item] }),
            );
        });

        test(`rejects zero, negative and fractional ${field}`, async () => {
            for (const value of [0, -1, 1.5]) {
                await assert.rejects(
                    createCheckoutSessionValidation(
                        withItem({ [field]: value }),
                    ),
                    undefined,
                    `${field}=${value}`,
                );
            }
        });
    }

    // Joi converts numeric strings by default. The client sends numbers, so
    // the Zod port may reject these instead: update deliberately if so.
    test("converts numeric strings to numbers (current Joi behavior)", async () => {
        const result = await createCheckoutSessionValidation(
            withItem({ productId: "1", itemQuantity: "3" }),
        );
        assert.equal(result.items[0].productId, 1);
        assert.equal(result.items[0].itemQuantity, 3);
    });

    test("rejects non-numeric strings for ids", async () => {
        await assert.rejects(
            createCheckoutSessionValidation(withItem({ productId: "abc" })),
        );
    });

    test("rejects unknown keys at every level", async () => {
        await assert.rejects(
            createCheckoutSessionValidation({ ...valid, total: 100 }),
        );
        await assert.rejects(
            createCheckoutSessionValidation(withUserData({ country: "US" })),
        );
        await assert.rejects(
            createCheckoutSessionValidation(withItem({ price: 1 })),
        );
    });
});
