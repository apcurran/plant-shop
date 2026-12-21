import { db } from "../../db/index.js";
import { stripe } from "../../util/stripe-client.js";
import {
    fulfillCheckout,
    OrderNotLinkedError,
} from "../../util/fulfill-checkout.js";

/**
 * Receives Stripe events. Needs the raw request body (Buffer) for signature
 * verification, so it's mounted before express.json() in server.js.
 *
 * Responds 2xx once handled so Stripe stops retrying; errors respond 500 so
 * Stripe retries later.
 *
 * @param {import("express").Request} req
 * @param {import("express").Response} res
 * @param {import("express").NextFunction} next
 */
export async function postStripeWebhook(req, res, next) {
    /** @type {import("stripe").Stripe.Event} */
    let event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            req.header("stripe-signature") ?? "",
            process.env.STRIPE_WEBHOOK_SECRET ?? "",
        );
    } catch (err) {
        console.error(`Stripe webhook signature failed: ${err.message}`);
        return res.status(400).json({ error: "Invalid signature." });
    }

    try {
        switch (event.type) {
            // Paid now (cards, wallets), or a delayed method settled later
            case "checkout.session.completed":
            case "checkout.session.async_payment_succeeded":
                await fulfillCheckout(event.data.object.id, { stripe, db });
                break;
            default:
                // Other event types aren't used yet
                break;
        }

        res.json({ received: true });
    } catch (err) {
        // A session not created by our checkout (e.g. a Dashboard payment
        // link): acknowledge so Stripe doesn't retry something we can't use
        if (err instanceof OrderNotLinkedError) {
            console.warn(err.message);
            return res.json({ received: true });
        }

        next(err);
    }
}
