import { z } from "zod";

const idRule = z.number().int().positive();

export const createCheckoutSessionSchema = z.strictObject({
    userData: z.strictObject({
        street: z.string().trim().min(1),
        city: z.string().trim().min(1),
        state: z.string().length(2),
        zip: z
            .string()
            .trim()
            .regex(/^\d{5}$/),
    }),
    items: z
        .array(
            z.strictObject({
                productId: idRule,
                productExtraInfoId: idRule,
                itemQuantity: z.number().int().min(1),
            }),
        )
        .min(1),
});

export type CreateCheckoutSession = z.infer<typeof createCheckoutSessionSchema>;

export const verifyCheckoutSchema = z.strictObject({
    sessionId: z.string().trim().startsWith("cs_").max(255),
});

export type VerifyCheckout = z.infer<typeof verifyCheckoutSchema>;

export function createCheckoutSessionValidation(
    data: unknown,
): CreateCheckoutSession {
    return createCheckoutSessionSchema.parse(data);
}

export function verifyCheckoutValidation(data: unknown): VerifyCheckout {
    return verifyCheckoutSchema.parse(data);
}
