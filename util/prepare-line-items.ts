import type Stripe from "stripe";

import type { OrderItem } from "../types/order-item.ts";

type LineItem = NonNullable<
    Stripe.Checkout.SessionCreateParams["line_items"]
>[number];

export function prepareLineItems(
    itemsFromDbArr: Omit<OrderItem, "productId" | "productExtraInfoId">[],
): LineItem[] {
    return itemsFromDbArr.map((item): LineItem => ({
        price_data: {
            currency: "usd",
            product_data: {
                name: item.title,
                // Optional fields shown on the Stripe Checkout page
                ...(item.size != null && {
                    description: `${item.size} gallon`,
                }),
                ...(item.imageUrl && { images: [item.imageUrl] }),
            },
            unit_amount: item.unitAmount,
        },
        quantity: item.productQuantity,
    }));
}
