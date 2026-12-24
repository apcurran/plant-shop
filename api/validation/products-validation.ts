import { z } from "zod";

const textRule = z.string().trim().min(1);
const idRule = z.number().int().positive();
const sizeRule = z.number().int().positive();
// Round to cents (as Joi's .precision(2) did), then re-check it is still > 0.
const priceRule = z
    .number()
    .positive()
    .transform((n) => Math.round(n * 100) / 100)
    .pipe(z.number().positive());

/**
 * A JSON string (multipart form field) parsed, then validated by `schema`.
 */
function jsonString<Type extends z.ZodType>(schema: Type) {
    return z
        .string()
        .transform((str, ctx) => {
            try {
                return JSON.parse(str);
            } catch {
                ctx.addIssue({ code: "custom", message: "Invalid JSON" });
                return z.NEVER;
            }
        })
        .pipe(schema);
}

export const postExtraInfoArraySchema = z
    .array(
        z.strictObject({
            size: sizeRule,
            price: priceRule,
        }),
    )
    .min(1);

export const patchExtraInfoArraySchema = z
    .array(
        z.strictObject({
            productExtraInfoId: idRule,
            size: sizeRule.optional(),
            price: priceRule.optional(),
        }),
    )
    .min(1);

export const createProductSchema = z.strictObject({
    title: textRule,
    description: textRule,
    category: textRule,
    productExtraInfo: jsonString(postExtraInfoArraySchema),
    imgAltText: textRule,
});

export type CreateProduct = z.infer<typeof createProductSchema>;

export const updateProductSchema = z.strictObject({
    title: textRule.optional(),
    description: textRule.optional(),
    category: textRule.optional(),
    productExtraInfo: jsonString(patchExtraInfoArraySchema).optional(),
    productImg: z.string().min(1).optional(), // Possible 'null' str val
    imgAltText: textRule.optional(),
});

export type UpdateProduct = z.infer<typeof updateProductSchema>;

export function postProductValidation(data: unknown): CreateProduct {
    return createProductSchema.parse(data);
}

export function patchProductValidation(data: unknown): UpdateProduct {
    return updateProductSchema.parse(data);
}
