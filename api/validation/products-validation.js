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

export const createProductSchema = z.strictObject({
    title: textRule,
    description: textRule,
    category: textRule,
    productExtraInfo: z.string().min(1), // Stringified array of data
    imgAltText: textRule,
});

export const postExtraInfoArraySchema = z
    .array(
        z.strictObject({
            size: sizeRule,
            price: priceRule,
        }),
    )
    .min(1);

export const updateProductSchema = z.strictObject({
    title: textRule.optional(),
    description: textRule.optional(),
    category: textRule.optional(),
    productExtraInfo: z.string().min(1).optional(), // Stringified array of data
    productImg: z.string().min(1).optional(), // Possible 'null' str val
    imgAltText: textRule.optional(),
});

export const patchExtraInfoArraySchema = z
    .array(
        z.strictObject({
            productExtraInfoId: idRule,
            size: sizeRule.optional(),
            price: priceRule.optional(),
        }),
    )
    .min(1);

/** @param {unknown} data */
export function postProductValidation(data) {
    return createProductSchema.parse(data);
}

/** @param {unknown} data */
export function postProductExtraInfoValidation(data) {
    return postExtraInfoArraySchema.parse(data);
}

/** @param {unknown} data */
export function patchProductValidation(data) {
    return updateProductSchema.parse(data);
}

/** @param {unknown} data */
export function patchProductExtraInfoValidation(data) {
    return patchExtraInfoArraySchema.parse(data);
}
