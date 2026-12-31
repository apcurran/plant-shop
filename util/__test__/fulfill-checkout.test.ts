import { describe, test } from "node:test";
import assert from "node:assert/strict";

import { fulfillCheckout, OrderNotLinkedError } from "../fulfill-checkout.ts";
import type { CheckoutSessionInfo } from "../fulfill-checkout.ts";

/** Fake Stripe client that returns the given session from retrieve() */
function fakeStripe(session: CheckoutSessionInfo) {
    return {
        checkout: {
            sessions: {
                retrieve: async (id: string) => ({ id, ...session }),
            },
        },
    };
}

type DbCall = {
    query: string;
    values?: object;
};

/** Fake db that records each none() call */
function fakeDb() {
    const calls: DbCall[] = [];
    return {
        calls,
        none: async (query: string, values?: object) => {
            calls.push({ query, values });
            return null;
        },
    };
}

const paidSession = {
    client_reference_id: "41",
    metadata: { orderId: "41", userId: "7" },
    payment_status: "paid",
    payment_intent: "pi_123",
};

describe("fulfillCheckout", () => {
    test("marks a paid order complete with the PaymentIntent id", async () => {
        const db = fakeDb();
        const result = await fulfillCheckout("cs_test_1", {
            stripe: fakeStripe(paidSession),
            db,
        });

        assert.deepEqual(result, { status: "paid", orderId: 41, userId: 7 });
        assert.equal(db.calls.length, 1);
        assert.deepEqual(db.calls[0].values, {
            paymentIntentId: "pi_123",
            orderId: 41,
        });
        assert.match(db.calls[0].query, /is_complete = FALSE/);
    });

    test("reads the id from an expanded payment_intent object", async () => {
        const db = fakeDb();
        await fulfillCheckout("cs_test_1", {
            stripe: fakeStripe({
                ...paidSession,
                payment_intent: { id: "pi_456" },
            }),
            db,
        });

        assert.deepEqual(db.calls[0].values, {
            paymentIntentId: "pi_456",
            orderId: 41,
        });
    });

    test("leaves an unpaid order untouched", async () => {
        const db = fakeDb();
        const result = await fulfillCheckout("cs_test_1", {
            stripe: fakeStripe({ ...paidSession, payment_status: "unpaid" }),
            db,
        });

        assert.deepEqual(result, {
            status: "pending",
            orderId: 41,
            userId: 7,
        });
        assert.equal(db.calls.length, 0);
    });

    test("throws when the session isn't linked to an order", async () => {
        const db = fakeDb();
        await assert.rejects(
            fulfillCheckout("cs_test_1", {
                stripe: fakeStripe({
                    ...paidSession,
                    client_reference_id: null,
                }),
                db,
            }),
            OrderNotLinkedError,
        );
        assert.equal(db.calls.length, 0);
    });

    test("passes Stripe errors through", async () => {
        const stripe = {
            checkout: {
                sessions: {
                    retrieve: async () => {
                        throw new Error("No such checkout.session");
                    },
                },
            },
        };

        await assert.rejects(
            fulfillCheckout("cs_bogus", { stripe, db: fakeDb() }),
            /No such checkout.session/,
        );
    });
});
