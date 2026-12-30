import type { Request, Response, NextFunction } from "express";
import type { Stripe } from "stripe";

import { db } from "../../db/index.ts";
import { stripe } from "../../util/stripe-client.ts";
import {
    fulfillCheckout,
    OrderNotLinkedError,
} from "../../util/fulfill-checkout.ts";

/**
 * Receives Stripe events. Needs the raw request body (Buffer) for signature
 * verification, so it's mounted before express.json() in server.js.
 *
 * Responds 2xx once handled so Stripe stops retrying; errors respond 500 so
 * Stripe retries later.
 */
export async function postStripeWebhook(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(
            req.body,
            req.header("stripe-signature") ?? "",
            process.env.STRIPE_WEBHOOK_SECRET ?? "",
        );
    } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        console.error(`Stripe webhook signature failed: ${msg}`);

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
