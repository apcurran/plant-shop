// Characterization tests: pin validation behavior (carried over from the
// Joi -> Zod port). Assertions avoid exact error messages.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import {
    postProductValidation,
    postProductExtraInfoValidation,
    patchProductValidation,
    patchProductExtraInfoValidation,
} from "../products-validation.js";

const validProduct = {
    title: "Pothos",
    description: "Easy trailing plant",
    category: "indoor",
    productExtraInfo: JSON.stringify([{ size: 4, price: 15 }]),
    imgAltText: "A pothos in a pot",
};

describe("postProductValidation", () => {
    test("accepts valid input and returns it", () => {
        assert.deepEqual(postProductValidation(validProduct), validProduct);
    });

    test("trims text fields", () => {
        const result = postProductValidation({
            ...validProduct,
            title: "  Pothos ",
            description: " Easy trailing plant ",
            category: " indoor ",
            imgAltText: " A pothos in a pot ",
        });
        assert.equal(result.title, "Pothos");
        assert.equal(result.description, "Easy trailing plant");
        assert.equal(result.category, "indoor");
        assert.equal(result.imgAltText, "A pothos in a pot");
    });

    for (const field of Object.keys(validProduct)) {
        test(`rejects missing ${field}`, () => {
            const { [field]: _omit, ...data } = validProduct;
            assert.throws(() => postProductValidation(data));
        });

        test(`rejects empty ${field}`, () => {
            assert.throws(() =>
                postProductValidation({ ...validProduct, [field]: "" }),
            );
        });
    }

    test("rejects whitespace-only trimmed fields", () => {
        for (const field of [
            "title",
            "description",
            "category",
            "imgAltText",
        ]) {
            assert.throws(
                () =>
                    postProductValidation({ ...validProduct, [field]: "   " }),
                undefined,
                field,
            );
        }
    });

    // productExtraInfo is only checked as a string here; the controller
    // JSON.parses it and validates the array separately.
    test("does not parse productExtraInfo", () => {
        const result = postProductValidation({
            ...validProduct,
            productExtraInfo: "not json",
        });
        assert.equal(result.productExtraInfo, "not json");
    });

    test("rejects unknown keys", () => {
        assert.throws(() =>
            postProductValidation({ ...validProduct, price: "10" }),
        );
    });
});

describe("postProductExtraInfoValidation", () => {
    test("accepts valid array and returns it", () => {
        const data = [
            { size: 4, price: 15 },
            { size: 6, price: 22.5 },
        ];
        assert.deepEqual(postProductExtraInfoValidation(data), data);
    });

    test("rejects empty array and non-arrays", () => {
        assert.throws(() => postProductExtraInfoValidation([]));
        assert.throws(() =>
            postProductExtraInfoValidation({ size: 4, price: 15 }),
        );
        assert.throws(() => postProductExtraInfoValidation(undefined));
    });

    test("rejects missing size or price", () => {
        assert.throws(() => postProductExtraInfoValidation([{ size: 4 }]));
        assert.throws(() => postProductExtraInfoValidation([{ price: 15 }]));
    });

    test("rejects non-positive or fractional size", () => {
        for (const size of [0, -4, 4.5]) {
            assert.throws(
                () => postProductExtraInfoValidation([{ size, price: 15 }]),
                undefined,
                `size=${size}`,
            );
        }
    });

    test("rejects non-positive price", () => {
        for (const price of [0, -1]) {
            assert.throws(
                () => postProductExtraInfoValidation([{ size: 4, price }]),
                undefined,
                `price=${price}`,
            );
        }
    });

    test("accepts prices with up to 2 decimals unchanged", () => {
        const result = postProductExtraInfoValidation([
            { size: 4, price: 19.99 },
            { size: 6, price: 0.1 },
        ]);
        assert.equal(result[0].price, 19.99);
        assert.equal(result[1].price, 0.1);
    });

    // Prices round to cents (kept from Joi's .precision(2)) rather than being
    // rejected; .multipleOf(0.01) would reject and misfire on float error.
    test("rounds prices with more than 2 decimals", () => {
        const result = postProductExtraInfoValidation([
            { size: 4, price: 19.999 },
            { size: 6, price: 12.344 },
        ]);
        assert.equal(result[0].price, 20);
        assert.equal(result[1].price, 12.34);
    });

    test("rejects unknown keys in items", () => {
        assert.throws(() =>
            postProductExtraInfoValidation([{ size: 4, price: 15, stock: 2 }]),
        );
    });

    // Joi used to coerce numeric strings; the Zod port is strict on purpose
    // (the product forms send Number(...) values).
    test("rejects numeric strings", () => {
        assert.throws(() =>
            postProductExtraInfoValidation([{ size: "4", price: 15 }]),
        );
        assert.throws(() =>
            postProductExtraInfoValidation([{ size: 4, price: "15" }]),
        );
    });
});

describe("patchProductValidation", () => {
    test("accepts an empty body", () => {
        assert.deepEqual(patchProductValidation({}), {});
    });

    test("accepts any subset of fields", () => {
        const data = { title: "New title", productImg: "null" };
        assert.deepEqual(patchProductValidation(data), data);
    });

    test("trims text fields", () => {
        const result = patchProductValidation({ title: "  Pothos " });
        assert.equal(result.title, "Pothos");
    });

    test("rejects empty strings for provided fields", () => {
        for (const field of [
            "title",
            "description",
            "category",
            "productExtraInfo",
            "productImg",
            "imgAltText",
        ]) {
            assert.throws(
                () => patchProductValidation({ [field]: "" }),
                undefined,
                field,
            );
        }
    });

    test("rejects unknown keys", () => {
        assert.throws(() => patchProductValidation({ price: 10 }));
    });
});

describe("patchProductExtraInfoValidation", () => {
    test("accepts items with only an id", () => {
        const data = [{ productExtraInfoId: 3 }];
        assert.deepEqual(patchProductExtraInfoValidation(data), data);
    });

    test("accepts items with size and price", () => {
        const data = [{ productExtraInfoId: 3, size: 6, price: 24.5 }];
        assert.deepEqual(patchProductExtraInfoValidation(data), data);
    });

    test("rejects missing productExtraInfoId", () => {
        assert.throws(() =>
            patchProductExtraInfoValidation([{ size: 6, price: 24.5 }]),
        );
    });

    test("rejects invalid ids, sizes and prices", () => {
        const bad = [
            { productExtraInfoId: 0 },
            { productExtraInfoId: 1.5 },
            { productExtraInfoId: 3, size: 0 },
            { productExtraInfoId: 3, size: 2.5 },
            { productExtraInfoId: 3, price: 0 },
        ];
        for (const item of bad) {
            assert.throws(
                () => patchProductExtraInfoValidation([item]),
                undefined,
                JSON.stringify(item),
            );
        }
    });

    test("rejects empty array", () => {
        assert.throws(() => patchProductExtraInfoValidation([]));
    });

    test("rejects unknown keys in items", () => {
        assert.throws(() =>
            patchProductExtraInfoValidation([
                { productExtraInfoId: 3, productId: 1 },
            ]),
        );
    });
});
