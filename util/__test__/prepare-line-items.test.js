import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { prepareLineItems } from "../prepare-line-items.js";

describe("prepareLineItems", () => {
    test("maps db items to Stripe line items in cents", () => {
        const items = [
            { title: "Fern", unitAmount: 1299, productQuantity: 2 },
            { title: "Cactus", unitAmount: 500, productQuantity: 1 },
        ];

        assert.deepEqual(prepareLineItems(items), [
            {
                price_data: {
                    currency: "usd",
                    product_data: { name: "Fern" },
                    unit_amount: 1299,
                },
                quantity: 2,
            },
            {
                price_data: {
                    currency: "usd",
                    product_data: { name: "Cactus" },
                    unit_amount: 500,
                },
                quantity: 1,
            },
        ]);
    });
});
