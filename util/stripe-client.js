import Stripe from "stripe";

/** Shared Stripe client for controllers */
export const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
