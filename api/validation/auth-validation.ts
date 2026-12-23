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

export type Signup = z.infer<typeof signupSchema>;

export const loginSchema = z.strictObject({
    email: emailRule,
    password: passwordRule,
});

export type Login = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.strictObject({
    email: emailRule,
});

export type ForgotPassword = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z.strictObject({
    tempId: z.string().min(1),
    newPassword: passwordRule,
});

export type ResetPassword = z.infer<typeof resetPasswordSchema>;

export function signupValidation(data: unknown): Signup {
    return signupSchema.parse(data);
}

export function loginValidation(data: unknown): Login {
    return loginSchema.parse(data);
}

export function forgotPasswordValidation(data: unknown): ForgotPassword {
    return forgotPasswordSchema.parse(data);
}

export function resetPasswordValidation(data: unknown): ResetPassword {
    return resetPasswordSchema.parse(data);
}
