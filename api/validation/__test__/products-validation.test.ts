// Characterization tests: pin validation behavior (carried over from the
// Joi -> Zod port). Assertions avoid exact error messages.
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { z } from "zod";

import {
    postProductValidation,
    patchProductValidation,
} from "../products-validation.ts";

const validExtraInfo = [{ size: 4, price: 15 }];

const validProduct = {
    title: "Pothos",
    description: "Easy trailing plant",
    category: "indoor",
    productExtraInfo: JSON.stringify(validExtraInfo),
    imgAltText: "A pothos in a pot",
};

/**
 * Run items through postProductValidation the way the form sends them
 * (a JSON string field) and return the parsed productExtraInfo.
 */
const postExtraInfo = (items: unknown) =>
    postProductValidation({
        ...validProduct,
        productExtraInfo: JSON.stringify(items),
    }).productExtraInfo;

/**
 * Same as postExtraInfo, via patchProductValidation.
 */
const patchExtraInfo = (items: unknown) =>
    patchProductValidation({ productExtraInfo: JSON.stringify(items) })
        .productExtraInfo;

/**
 * Assert `fn` throws a ZodError whose first issue is on `path`.
 */
function assertIssueAt(fn: () => unknown, path: (string | number)[]) {
    assert.throws(fn, (err) => {
        assert.ok(err instanceof z.ZodError);
        assert.deepEqual(err.issues[0].path, path);
        return true;
    });
}

describe("postProductValidation", () => {
    test("accepts valid input and parses productExtraInfo", () => {
        assert.deepEqual(postProductValidation(validProduct), {
            ...validProduct,
            productExtraInfo: validExtraInfo,
        });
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

    for (const field of [
        "title",
        "description",
        "category",
        "productExtraInfo",
        "imgAltText",
    ] as const) {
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
                z.ZodError,
                field,
            );
        }
    });

    test("rejects invalid productExtraInfo JSON on that field", () => {
        assertIssueAt(
            () =>
                postProductValidation({
                    ...validProduct,
                    productExtraInfo: "not json",
                }),
            ["productExtraInfo"],
        );
    });

    test("reports bad items with their index path", () => {
        assertIssueAt(
            () => postExtraInfo([{ size: 4, price: 15 }, { size: 6 }]),
            ["productExtraInfo", 1, "price"],
        );
    });

    test("rejects unknown keys", () => {
        assert.throws(() =>
            postProductValidation({ ...validProduct, price: "10" }),
        );
    });
});

describe("postProductValidation: productExtraInfo items", () => {
    test("accepts a valid array and returns it", () => {
        const data = [
            { size: 4, price: 15 },
            { size: 6, price: 22.5 },
        ];
        assert.deepEqual(postExtraInfo(data), data);
    });

    test("rejects empty array and non-arrays", () => {
        assert.throws(() => postExtraInfo([]));
        assert.throws(() => postExtraInfo({ size: 4, price: 15 }));
        assert.throws(() => postExtraInfo(null));
    });

    test("rejects missing size or price", () => {
        assert.throws(() => postExtraInfo([{ size: 4 }]));
        assert.throws(() => postExtraInfo([{ price: 15 }]));
    });

    test("rejects non-positive or fractional size", () => {
        for (const size of [0, -4, 4.5]) {
            assert.throws(
                () => postExtraInfo([{ size, price: 15 }]),
                z.ZodError,
                `size=${size}`,
            );
        }
    });

    test("rejects non-positive price", () => {
        for (const price of [0, -1]) {
            assert.throws(
                () => postExtraInfo([{ size: 4, price }]),
                z.ZodError,
                `price=${price}`,
            );
        }
    });

    test("accepts prices with up to 2 decimals unchanged", () => {
        const result = postExtraInfo([
            { size: 4, price: 19.99 },
            { size: 6, price: 0.1 },
        ]);
        assert.equal(result[0].price, 19.99);
        assert.equal(result[1].price, 0.1);
    });

    // Prices round to cents (kept from Joi's .precision(2)) rather than being
    // rejected; .multipleOf(0.01) would reject and misfire on float error.
    test("rounds prices with more than 2 decimals", () => {
        const result = postExtraInfo([
            { size: 4, price: 19.999 },
            { size: 6, price: 12.344 },
        ]);
        assert.equal(result[0].price, 20);
        assert.equal(result[1].price, 12.34);
    });

    test("rejects unknown keys in items", () => {
        assert.throws(() => postExtraInfo([{ size: 4, price: 15, stock: 2 }]));
    });

    // Joi used to coerce numeric strings; the Zod port is strict on purpose
    // (the product forms send Number(...) values).
    test("rejects numeric strings", () => {
        assert.throws(() => postExtraInfo([{ size: "4", price: 15 }]));
        assert.throws(() => postExtraInfo([{ size: 4, price: "15" }]));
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
                z.ZodError,
                field,
            );
        }
    });

    test("rejects invalid productExtraInfo JSON on that field", () => {
        assertIssueAt(
            () => patchProductValidation({ productExtraInfo: "{oops" }),
            ["productExtraInfo"],
        );
    });

    test("rejects unknown keys", () => {
        assert.throws(() => patchProductValidation({ price: 10 }));
    });
});

describe("patchProductValidation: productExtraInfo items", () => {
    test("accepts items with only an id", () => {
        const data = [{ productExtraInfoId: 3 }];
        assert.deepEqual(patchExtraInfo(data), data);
    });

    test("accepts items with size and price", () => {
        const data = [{ productExtraInfoId: 3, size: 6, price: 24.5 }];
        assert.deepEqual(patchExtraInfo(data), data);
    });

    test("rejects missing productExtraInfoId", () => {
        assert.throws(() => patchExtraInfo([{ size: 6, price: 24.5 }]));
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
                () => patchExtraInfo([item]),
                z.ZodError,
                JSON.stringify(item),
            );
        }
    });

    test("rejects empty array", () => {
        assert.throws(() => patchExtraInfo([]));
    });

    test("rejects unknown keys in items", () => {
        assert.throws(() =>
            patchExtraInfo([{ productExtraInfoId: 3, productId: 1 }]),
        );
    });
});
