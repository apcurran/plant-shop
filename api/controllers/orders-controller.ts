import type { Request, Response, NextFunction } from "express";
import Stripe from "stripe";

import type { OrderItem } from "../../types/order-item.ts";

import { db } from "../../db/index.ts";
import { stripe } from "../../util/stripe-client.ts";
import { cloudinary } from "../../util/cloudinary.ts";
import { prepareLineItems } from "../../util/prepare-line-items.ts";
import { saveOrderInfoToDb } from "../../util/save-order-info-to-db.ts";
import { calcOrderTotal } from "../../util/calc-order-total.ts";
import {
    fulfillCheckout,
    OrderNotLinkedError,
} from "../../util/fulfill-checkout.ts";
import {
    createCheckoutSessionValidation,
    verifyCheckoutValidation,
} from "../validation/orders-validation.ts";

type OrderRow = {
    orderId: number;
    totalCost: string;
    createdAt: Date;
    stripePaymentId: string | null;
};

type OrderItemRow = {
    orderId: number;
    title: string;
    category: string;
    productId: number;
    size: number;
    price: string;
    productQty: number;
    productExtraInfoId: number;
    publicId: string;
    altText: string;
    width: number;
    height: number;
};

export async function getOrderHistory(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    if (!req.user) {
        return res.status(401).json({ error: "Access denied." });
    }

    const userId = req.user._id;

    try {
        const formattedOrders = await db.task(async (currTask) => {
            // Only paid orders; abandoned checkouts stay hidden
            const ordersArr = await currTask.manyOrNone<OrderRow>(
                `
                SELECT
                    app_user_order.order_id AS "orderId",
                    app_user_order.total_cost AS "totalCost",
                    app_user_order.created_at AS "createdAt",
                    app_user_order.stripe_payment_id AS "stripePaymentId"
                FROM app_user_order
                WHERE
                    app_user_order.user_id = $<userId>
                    AND
                    app_user_order.is_complete = TRUE
                ORDER BY app_user_order.created_at DESC
            `,
                { userId },
            );

            if (ordersArr.length === 0) return [];

            // One query for every order's items (a task holds one
            // connection, so queries must not run in parallel on it)
            const orderItemsArr = await currTask.manyOrNone<OrderItemRow>(
                `
                    SELECT
                        app_user_order_item.order_id AS "orderId",
                        product.title,
                        product.category,
                        product.product_id AS "productId",
                        product_extra_info.size,
                        product_extra_info.price,
                        app_user_order_item.product_qty AS "productQty",
                        app_user_order_item.product_extra_info_id AS "productExtraInfoId",
                        product_img.public_id AS "publicId",
                        product_img.alt_text AS "altText",
                        product_img.width,
                        product_img.height
                    FROM app_user_order_item
                    INNER JOIN
                        product ON app_user_order_item.product_id = product.product_id
                    INNER JOIN
                        product_extra_info ON product.product_id = product_extra_info.product_id
                    INNER JOIN
                        product_img ON product.product_id = product_img.product_id
                    WHERE
                        app_user_order_item.order_id IN ($<orderIds:csv>)
                        AND
                        product_extra_info.product_extra_info_id = app_user_order_item.product_extra_info_id
                    ORDER BY app_user_order_item.order_item_id
                `,
                { orderIds: ordersArr.map((order) => order.orderId) },
            );

            const itemsByOrderId = Map.groupBy(
                orderItemsArr,
                (item) => item.orderId,
            );

            return ordersArr.map((order) => ({
                ...order,
                // Drop the grouping key so item objects keep their old shape
                orderItems: (itemsByOrderId.get(order.orderId) ?? []).map(
                    ({ orderId: _orderId, ...item }) => item,
                ),
            }));
        });

        res.json(formattedOrders);
    } catch (err) {
        next(err);
    }
}

type CheckoutItemRow = {
    title: string;
    size: number | null;
    unitAmount: number;
    publicId: string | null;
};

export async function postCreateCheckoutSession(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: "Access denied." });
        }

        const { userData, items } = createCheckoutSessionValidation(req.body);
        const userId = req.user._id;

        // DB work only: the connection is released before calling Stripe
        const savedOrder = await db.task(async (currTask) => {
            let itemsInfoFromDb: OrderItem[] = [];

            for (let item of items) {
                const { productId, productExtraInfoId, itemQuantity } = item;
                const itemInfo = await currTask.oneOrNone<CheckoutItemRow>(
                    `
                    SELECT
                        product.title,
                        product_extra_info.size,
                        ROUND(product_extra_info.price * 100)::int AS "unitAmount",
                        product_img.public_id AS "publicId"
                    FROM product
                    INNER JOIN
                        product_extra_info ON product.product_id = product_extra_info.product_id
                    LEFT JOIN
                        product_img ON product.product_id = product_img.product_id
                    WHERE
                        product.product_id = $<productId>
                        AND
                        product_extra_info.product_extra_info_id = $<productExtraInfoId>
                `,
                    { productId, productExtraInfoId },
                );

                // Unknown product/variant ids: nothing saved, caller sends 400
                if (!itemInfo) return null;

                const { publicId, ...restItemInfo } = itemInfo;
                const revisedItemInfo = {
                    productId,
                    productExtraInfoId,
                    productQuantity: itemQuantity,
                    ...restItemInfo,
                    // Public HTTPS URL for the Stripe Checkout thumbnail
                    imageUrl: publicId
                        ? cloudinary.url(publicId, {
                              width: 500,
                              height: 500,
                              crop: "fill",
                              format: "jpg",
                          })
                        : null,
                };
                itemsInfoFromDb.push(revisedItemInfo);
            }

            // Payment total in cents (integer math avoids float rounding)
            const orderTotalCents = calcOrderTotal(itemsInfoFromDb);

            // Save order to db
            const shippingAddress = {
                street: userData.street,
                city: userData.city,
                state: userData.state,
                zip: userData.zip,
            };
            const now = new Date();

            // Save payment order and order items to db
            const orderId = await saveOrderInfoToDb(
                itemsInfoFromDb,
                userId,
                orderTotalCents / 100, // total_cost column is DECIMAL dollars
                shippingAddress,
                now,
                currTask,
            );

            // Prefill the email on the Stripe page (the JWT doesn't carry it)
            const user = await currTask.oneOrNone<{ email: string }>(
                "SELECT email FROM app_user WHERE user_id = $<userId>",
                { userId },
            );

            return { orderId, itemsInfoFromDb, email: user?.email };
        });

        if (!savedOrder) {
            return res
                .status(400)
                .json({ error: "One or more cart items are invalid." });
        }

        const { orderId, itemsInfoFromDb, email } = savedOrder;

        // Convert to Stripe API format
        const preparedLineItems = prepareLineItems(itemsInfoFromDb);
        // No payment_method_types: Stripe offers the methods enabled in
        // the Dashboard (wallets, Link, etc.) based on the customer
        const session = await stripe.checkout.sessions.create({
            mode: "payment",
            line_items: preparedLineItems,
            ...(email && { customer_email: email }),
            // Links the session back to our order for verification
            client_reference_id: String(orderId),
            metadata: { orderId: String(orderId), userId: String(userId) },
            success_url: `${process.env.CLIENT_URL}/success?sessionId={CHECKOUT_SESSION_ID}`,
            cancel_url: `${process.env.CLIENT_URL}/cart`,
        });

        // return checkout URL
        res.json({ url: session.url });
    } catch (err) {
        next(err);
    }
}

export async function postVerifyCheckout(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        if (!req.user) {
            return res.status(401).json({ error: "Access denied." });
        }

        const { sessionId } = verifyCheckoutValidation(req.body);

        let result;
        try {
            // Stripe is the source of truth for payment, not the client
            result = await fulfillCheckout(sessionId, { stripe, db });
        } catch (err) {
            // Unknown session id, or a session not created by our checkout
            if (
                err instanceof OrderNotLinkedError ||
                (err instanceof Stripe.errors.StripeInvalidRequestError &&
                    err.code === "resource_missing")
            ) {
                return res.status(404).json({ error: "Order not found." });
            }
            throw err;
        }

        // Don't reveal another user's order
        if (result.userId !== Number(req.user._id)) {
            return res.status(404).json({ error: "Order not found." });
        }

        res.json({ status: result.status, orderId: result.orderId });
    } catch (err) {
        next(err);
    }
}
