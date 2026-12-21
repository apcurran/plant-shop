import express from "express";

import * as webhooksController from "../controllers/webhooks-controller.js";

const router = express.Router();

// No verifyAuth: Stripe authenticates with the stripe-signature header
router.post(
    "/stripe",
    express.raw({ type: "application/json" }),
    webhooksController.postStripeWebhook,
);

export default router;
