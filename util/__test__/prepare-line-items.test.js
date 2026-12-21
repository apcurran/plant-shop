import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { prepareLineItems } from "../prepare-line-items.js";

describe("prepareLineItems", () => {
    test("maps db items to Stripe line items with size and image", () => {
        const items = [
            {
                title: "Fern",
                size: 2,
                imageUrl: "https://res.cloudinary.com/demo/fern.jpg",
                unitAmount: 1299,
                productQuantity: 2,
            },
        ];

        assert.deepEqual(prepareLineItems(items), [
            {
                price_data: {
                    currency: "usd",
                    product_data: {
                        name: "Fern",
                        description: "2 gallon",
                        images: ["https://res.cloudinary.com/demo/fern.jpg"],
                    },
                    unit_amount: 1299,
                },
                quantity: 2,
            },
        ]);
    });

    test("omits description and images when size or image is missing", () => {
        const items = [
            {
                title: "Cactus",
                size: null,
                imageUrl: null,
                unitAmount: 500,
                productQuantity: 1,
            },
        ];

        assert.deepEqual(prepareLineItems(items), [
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
