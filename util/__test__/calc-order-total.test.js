import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { calcOrderTotal } from "../calc-order-total.js";

describe("calcOrderTotal", () => {
    test("calculates order total in cents from items array", () => {
        const sampleItemsArr = [
            { title: "The Pothos Plant", unitAmount: 1500, productQuantity: 1 },
            {
                title: "The Succulent Medley",
                unitAmount: 2500,
                productQuantity: 2,
            },
        ];

        assert.equal(calcOrderTotal(sampleItemsArr), 6500);
    });

    test("keeps cents exact for non-whole-dollar prices", () => {
        const sampleItemsArr = [
            { title: "Fern", unitAmount: 1299, productQuantity: 3 },
            { title: "Cactus", unitAmount: 10, productQuantity: 7 },
        ];

        assert.equal(calcOrderTotal(sampleItemsArr), 3967);
    });

    test("throws on an empty items array", () => {
        assert.throws(() => calcOrderTotal([]), /Invalid items array/);
    });

    test("throws on a non-integer unit amount", () => {
        assert.throws(
            () => calcOrderTotal([{ unitAmount: 12.99, productQuantity: 1 }]),
            /Invalid unit amount/,
        );
    });

    test("throws on a non-positive quantity", () => {
        assert.throws(
            () => calcOrderTotal([{ unitAmount: 1299, productQuantity: 0 }]),
            /Invalid quantity/,
        );
    });
});
