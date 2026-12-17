// Characterization tests: pin current validation behavior so the Joi -> Zod
// port can be checked against it. Assertions avoid exact error messages.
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
    test("accepts valid input and returns it", async () => {
        assert.deepEqual(
            await postProductValidation(validProduct),
            validProduct,
        );
    });

    test("trims text fields", async () => {
        const result = await postProductValidation({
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
        test(`rejects missing ${field}`, async () => {
            const { [field]: _omit, ...data } = validProduct;
            await assert.rejects(postProductValidation(data));
        });

        test(`rejects empty ${field}`, async () => {
            await assert.rejects(
                postProductValidation({ ...validProduct, [field]: "" }),
            );
        });
    }

    test("rejects whitespace-only trimmed fields", async () => {
        for (const field of [
            "title",
            "description",
            "category",
            "imgAltText",
        ]) {
            await assert.rejects(
                postProductValidation({ ...validProduct, [field]: "   " }),
                undefined,
                field,
            );
        }
    });

    // productExtraInfo is only checked as a string here; the controller
    // JSON.parses it and validates the array separately.
    test("does not parse productExtraInfo", async () => {
        const result = await postProductValidation({
            ...validProduct,
            productExtraInfo: "not json",
        });
        assert.equal(result.productExtraInfo, "not json");
    });

    test("rejects unknown keys", async () => {
        await assert.rejects(
            postProductValidation({ ...validProduct, price: "10" }),
        );
    });
});

describe("postProductExtraInfoValidation", () => {
    test("accepts valid array and returns it", async () => {
        const data = [
            { size: 4, price: 15 },
            { size: 6, price: 22.5 },
        ];
        assert.deepEqual(await postProductExtraInfoValidation(data), data);
    });

    test("rejects empty array and non-arrays", async () => {
        await assert.rejects(postProductExtraInfoValidation([]));
        await assert.rejects(
            postProductExtraInfoValidation({ size: 4, price: 15 }),
        );
        await assert.rejects(postProductExtraInfoValidation(undefined));
    });

    test("rejects missing size or price", async () => {
        await assert.rejects(postProductExtraInfoValidation([{ size: 4 }]));
        await assert.rejects(postProductExtraInfoValidation([{ price: 15 }]));
    });

    test("rejects non-positive or fractional size", async () => {
        for (const size of [0, -4, 4.5]) {
            await assert.rejects(
                postProductExtraInfoValidation([{ size, price: 15 }]),
                undefined,
                `size=${size}`,
            );
        }
    });

    test("rejects non-positive price", async () => {
        for (const price of [0, -1]) {
            await assert.rejects(
                postProductExtraInfoValidation([{ size: 4, price }]),
                undefined,
                `price=${price}`,
            );
        }
    });

    test("accepts prices with up to 2 decimals unchanged", async () => {
        const result = await postProductExtraInfoValidation([
            { size: 4, price: 19.99 },
            { size: 6, price: 0.1 },
        ]);
        assert.equal(result[0].price, 19.99);
        assert.equal(result[1].price, 0.1);
    });

    // Joi's .precision(2) rounds rather than rejects. Zod's .multipleOf(0.01)
    // would reject (and misfire on float error), so port with a rounding step.
    test("rounds prices with more than 2 decimals", async () => {
        const result = await postProductExtraInfoValidation([
            { size: 4, price: 19.999 },
            { size: 6, price: 12.344 },
        ]);
        assert.equal(result[0].price, 20);
        assert.equal(result[1].price, 12.34);
    });

    test("rejects unknown keys in items", async () => {
        await assert.rejects(
            postProductExtraInfoValidation([{ size: 4, price: 15, stock: 2 }]),
        );
    });

    // Joi converts numeric strings by default. The client sends numbers, so
    // the Zod port may reject these instead: update deliberately if so.
    test("converts numeric strings (current Joi behavior)", async () => {
        const result = await postProductExtraInfoValidation([
            { size: "4", price: "15" },
        ]);
        assert.deepEqual(result, [{ size: 4, price: 15 }]);
    });
});

describe("patchProductValidation", () => {
    test("accepts an empty body", async () => {
        assert.deepEqual(await patchProductValidation({}), {});
    });

    test("accepts any subset of fields", async () => {
        const data = { title: "New title", productImg: "null" };
        assert.deepEqual(await patchProductValidation(data), data);
    });

    test("trims text fields", async () => {
        const result = await patchProductValidation({ title: "  Pothos " });
        assert.equal(result.title, "Pothos");
    });

    test("rejects empty strings for provided fields", async () => {
        for (const field of [
            "title",
            "description",
            "category",
            "productExtraInfo",
            "productImg",
            "imgAltText",
        ]) {
            await assert.rejects(
                patchProductValidation({ [field]: "" }),
                undefined,
                field,
            );
        }
    });

    test("rejects unknown keys", async () => {
        await assert.rejects(patchProductValidation({ price: 10 }));
    });
});

describe("patchProductExtraInfoValidation", () => {
    test("accepts items with only an id", async () => {
        const data = [{ productExtraInfoId: 3 }];
        assert.deepEqual(await patchProductExtraInfoValidation(data), data);
    });

    test("accepts items with size and price", async () => {
        const data = [{ productExtraInfoId: 3, size: 6, price: 24.5 }];
        assert.deepEqual(await patchProductExtraInfoValidation(data), data);
    });

    test("rejects missing productExtraInfoId", async () => {
        await assert.rejects(
            patchProductExtraInfoValidation([{ size: 6, price: 24.5 }]),
        );
    });

    test("rejects invalid ids, sizes and prices", async () => {
        const bad = [
            { productExtraInfoId: 0 },
            { productExtraInfoId: 1.5 },
            { productExtraInfoId: 3, size: 0 },
            { productExtraInfoId: 3, size: 2.5 },
            { productExtraInfoId: 3, price: 0 },
        ];
        for (const item of bad) {
            await assert.rejects(
                patchProductExtraInfoValidation([item]),
                undefined,
                JSON.stringify(item),
            );
        }
    });

    test("rejects empty array", async () => {
        await assert.rejects(patchProductExtraInfoValidation([]));
    });

    test("rejects unknown keys in items", async () => {
        await assert.rejects(
            patchProductExtraInfoValidation([
                { productExtraInfoId: 3, productId: 1 },
            ]),
        );
    });
});
