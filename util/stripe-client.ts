import Stripe from "stripe";
import { requireEnv } from "./require-env.ts";

/** Shared Stripe client for controllers */
export const stripe = new Stripe(requireEnv("STRIPE_SECRET_KEY"));
