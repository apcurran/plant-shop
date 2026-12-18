import Stripe from "stripe";

import { db } from "../../db/index.js";
import { prepareLineItems } from "../../util/prepare-line-items.js";
import { saveOrderInfoToDb } from "../../util/save-order-info-to-db.js";
import { calcOrderTotal } from "../../util/calc-order-total.js";
import {
    fulfillCheckout,
    OrderNotLinkedError,
} from "../../util/fulfill-checkout.js";
import {
    createCheckoutSessionValidation,
    verifyCheckoutValidation,
} from "../validation/orders-validation.js";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

/**
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function getOrderHistory(req, res, next) {
    const userId = req.user._id;

    try {
        await db.task(async (currTask) => {
            const ordersArr = await currTask.manyOrNone(
                `
                SELECT
                    app_user_order.order_id AS "orderId",
                    app_user_order.total_cost AS "totalCost",
                    app_user_order.created_at AS "createdAt",
                    app_user_order.stripe_payment_id AS "stripePaymentId"
                FROM app_user_order
                WHERE app_user_order.user_id = $<userId>
                ORDER BY app_user_order.created_at DESC
            `,
                { userId },
            );

            const formattedOrders = await Promise.all(
                ordersArr.map(async (order) => {
                    const orderItemsArr = await currTask.manyOrNone(
                        `
                    SELECT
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
                        app_user_order_item.order_id = $<order>
                        AND
                        product_extra_info.product_extra_info_id = app_user_order_item.product_extra_info_id
                `,
                        { order: order.orderId },
                    );

                    return {
                        ...order,
                        orderItems: orderItemsArr,
                    };
                }),
            );

            res.json(formattedOrders);
        });
    } catch (err) {
        next(err);
    }
}

/**
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function postCreateCheckoutSession(req, res, next) {
    try {
        const { userData, items } = createCheckoutSessionValidation(req.body);

        await db.task(async (currTask) => {
            let itemsInfoFromDb = [];

            for (let item of items) {
                const { productId, productExtraInfoId, itemQuantity } = item;
                const itemInfo = await currTask.oneOrNone(
                    `
                    SELECT
                        product.title,
                        product_extra_info.size,
                        ROUND(product_extra_info.price * 100)::int AS "unitAmount"
                    FROM product
                    INNER JOIN
                        product_extra_info ON product.product_id = product_extra_info.product_id
                    WHERE
                        product.product_id = $<productId>
                        AND
                        product_extra_info.product_extra_info_id = $<productExtraInfoId>
                `,
                    { productId, productExtraInfoId },
                );

                // Unknown product/variant ids are a client error, not a 500
                if (!itemInfo) {
                    return res
                        .status(400)
                        .json({ error: "One or more cart items are invalid." });
                }

                const revisedItemInfo = {
                    productId,
                    productExtraInfoId,
                    productQuantity: itemQuantity,
                    ...itemInfo,
                };
                itemsInfoFromDb.push(revisedItemInfo);
            }

            // Payment total in cents (integer math avoids float rounding)
            const orderTotalCents = calcOrderTotal(itemsInfoFromDb);

            // Save order to db
            const userId = req.user._id;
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

            // Convert to Stripe API format
            const preparedLineItems = prepareLineItems(itemsInfoFromDb);
            // No payment_method_types: Stripe offers the methods enabled in
            // the Dashboard (wallets, Link, etc.) based on the customer
            const session = await stripe.checkout.sessions.create({
                mode: "payment",
                line_items: preparedLineItems,
                // Links the session back to our order for verification
                client_reference_id: String(orderId),
                metadata: { orderId: String(orderId), userId: String(userId) },
                success_url: `${process.env.CLIENT_URL}/success?sessionId={CHECKOUT_SESSION_ID}`,
                cancel_url: `${process.env.CLIENT_URL}/cart`,
            });
            const redirectUrl = session.url;

            // return checkout URL
            res.json({ url: redirectUrl });
        });
    } catch (err) {
        next(err);
    }
}

/**
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function postVerifyCheckout(req, res, next) {
    try {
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
