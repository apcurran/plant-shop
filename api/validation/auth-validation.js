import { z } from "zod";

// reusable base rules
// lowercased to match the case-sensitive UNIQUE constraint on app_user.email
const emailRule = z.string().trim().toLowerCase().pipe(z.email().max(100));
const passwordRule = z.string().trim().min(6).max(50);
const nameRule = z.string().trim().min(1).max(50);

export const signupSchema = z.strictObject({
    firstName: nameRule,
    lastName: nameRule,
    email: emailRule,
    password: passwordRule,
    adminPassword: z.string().trim().min(1).optional(),
});

export const loginSchema = z.strictObject({
    email: emailRule,
    password: passwordRule,
});

export const forgotPasswordSchema = z.strictObject({
    email: emailRule,
});

export const resetPasswordSchema = z.strictObject({
    tempId: z.string().min(1),
    newPassword: passwordRule,
});

/** @param {unknown} data */
export function signupValidation(data) {
    return signupSchema.parse(data);
}

/** @param {unknown} data */
export function loginValidation(data) {
    return loginSchema.parse(data);
}

/** @param {unknown} data */
export function forgotPasswordValidation(data) {
    return forgotPasswordSchema.parse(data);
}

/** @param {unknown} data */
export function resetPasswordValidation(data) {
    return resetPasswordSchema.parse(data);
}
