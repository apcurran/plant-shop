/** Thrown when a Checkout Session isn't linked to one of our orders */
export class OrderNotLinkedError extends Error {
    constructor(sessionId: string) {
        super(`Checkout session ${sessionId} has no order id`);
        this.name = "OrderNotLinkedError";
    }
}

export type CheckoutSessionInfo = {
    client_reference_id: string | null;
    metadata: Record<string, string> | null;
    payment_status: string;
    payment_intent: string | { id: string } | null;
};

type FulfillDeps = {
    stripe: {
        checkout: {
            sessions: {
                retrieve: (id: string) => Promise<CheckoutSessionInfo>;
            };
        };
    };
    db: { none: (query: string, values?: object) => Promise<null> };
};

type FulfillResult = {
    status: "paid" | "pending";
    orderId: number;
    userId: number;
};

/**
 * Marks an order complete once Stripe confirms its Checkout Session is paid.
 * Asks Stripe directly, so it never trusts client input. Safe to call more
 * than once (webhook and success page may both call it): the update only
 * applies to an order that is not complete yet.
 *
 * @throws {OrderNotLinkedError} - If the session isn't linked to an order
 * @throws {Error} - Stripe errors pass through (e.g. code "resource_missing" for an unknown id)
 */
export async function fulfillCheckout(
    sessionId: string,
    { stripe, db }: FulfillDeps,
): Promise<FulfillResult> {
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
