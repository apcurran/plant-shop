/** Thrown when a Checkout Session isn't linked to one of our orders */
export class OrderNotLinkedError extends Error {
    /** @param {string} sessionId */
    constructor(sessionId) {
        super(`Checkout session ${sessionId} has no order id`);
        this.name = "OrderNotLinkedError";
    }
}

/**
 * @typedef {object} FulfillResult
 * @property {"paid" | "pending"} status - Whether Stripe reports the session as paid
 * @property {number} orderId - Our order id, from the session's client_reference_id
 * @property {number} userId - The order owner's id, from the session's metadata
 */

/**
 * Marks an order complete once Stripe confirms its Checkout Session is paid.
 * Asks Stripe directly, so it never trusts client input. Safe to call more
 * than once (webhook and success page may both call it): the update only
 * applies to an order that is not complete yet.
 *
 * @param {string} sessionId - Stripe Checkout Session id (cs_...)
 * @param {object} deps
 * @param {import("stripe").Stripe} deps.stripe - Stripe client
 * @param {{ none: (query: string, values?: object) => Promise<null> }} deps.db - pg-promise database or task
 * @returns {Promise<FulfillResult>}
 * @throws {OrderNotLinkedError} - If the session isn't linked to an order
 * @throws {Error} - Stripe errors pass through (e.g. code "resource_missing" for an unknown id)
 */
export async function fulfillCheckout(sessionId, { stripe, db }) {
    const session = await stripe.checkout.sessions.retrieve(sessionId);

    const orderId = Number(session.client_reference_id);
    const userId = Number(session.metadata?.userId);

    if (!Number.isInteger(orderId) || orderId <= 0) {
        throw new OrderNotLinkedError(sessionId);
    }

    if (session.payment_status !== "paid") {
        return { status: "pending", orderId, userId };
    }

    // payment_intent is an id string unless the retrieve expanded it
    const paymentIntentId =
        typeof session.payment_intent === "string"
            ? session.payment_intent
            : session.payment_intent?.id;

    await db.none(
        `
        UPDATE app_user_order
        SET
            stripe_payment_id = $<paymentIntentId>,
            is_complete = TRUE
        WHERE order_id = $<orderId> AND is_complete = FALSE
    `,
        { paymentIntentId, orderId },
    );

    return { status: "paid", orderId, userId };
}
