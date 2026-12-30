import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import crypto from "node:crypto";
import type { Request, Response, NextFunction } from "express";

import { db } from "../../db/index.ts";
import {
    signupValidation,
    loginValidation,
    forgotPasswordValidation,
    resetPasswordValidation,
} from "../validation/auth-validation.ts";
import { sendResetLink } from "../../util/send-email.ts";
import { requireEnv } from "../../util/require-env.ts";

const tokenSecret = requireEnv("TOKEN_SECRET");

export async function postSignup(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { firstName, lastName, email, password } = signupValidation(
            req.body,
        );

        // Reject if there is already an existing user with the same email
        const emailExists = await db.oneOrNone(
            `
                SELECT app_user.user_id
                FROM app_user
                WHERE app_user.email = $<email>
            `,
            { email },
        );

        if (emailExists) {
            return res.status(400).json({ error: "Email already exists." });
        }

        // utilize pg-promise task to re-use db connection
        await db.task(async (currTask) => {
            // Hash password
            const saltRounds = 12;
            const hashedPassword = await bcrypt.hash(password, saltRounds);
            const isAdmin = false;

            // Add new user to db
            await currTask.none(
                `
                INSERT INTO app_user
                    (first_name, last_name, email, password, is_admin)
                VALUES
                    ($<firstName>, $<lastName>, $<email>, $<hashedPassword>, $<isAdmin>)
            `,
                { firstName, lastName, email, hashedPassword, isAdmin },
            );

            res.status(201).json({ message: "New user created." });
        });
    } catch (err) {
        // race condition check
        if (err instanceof Error && "code" in err && err.code === "23505") {
            return res.status(400).json({ error: "Email already exists." });
        }

        next(err);
    }
}

type LoginRow = {
    userId: number;
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    isAdmin: boolean;
};

export async function postLogin(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        const { email, password } = loginValidation(req.body);
        const user = await db.oneOrNone<LoginRow>(
            `
            SELECT
                user_id AS "userId",
                first_name AS "firstName",
                last_name AS "lastName",
                email,
                password,
                is_admin AS "isAdmin"
            FROM app_user
            WHERE app_user.email = $<email>
        `,
            { email },
        );

        if (!user) {
            return res.status(400).json({ error: "Email is not found." });
        }

        const validPassword = await bcrypt.compare(password, user.password);

        if (!validPassword) {
            return res.status(400).json({
                error: "Invalid credentials provided. Check your email or password again.",
            });
        }

        const token = jwt.sign(
            {
                _id: user.userId,
                firstName: user.firstName,
                isAdmin: user.isAdmin,
            },
            tokenSecret,
            {
                expiresIn: "1h",
            },
        );

        const baseUserInfo = {
            userId: user.userId,
            firstName: user.firstName,
            lastName: user.lastName,
            email: user.email,
            isAdmin: user.isAdmin,
        };

        res.status(200).json({ accessToken: token, userInfo: baseUserInfo });
    } catch (err) {
        next(err);
    }
}

export async function postForgot(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        // Validate incoming data first
        const { email } = forgotPasswordValidation(req.body);

        await db.task(async (currTask) => {
            // Get user from db
            const user = await currTask.oneOrNone<{ firstName: string }>(
                `
                SELECT first_name AS "firstName"
                FROM app_user
                WHERE app_user.email = $<email>
            `,
                { email },
            );

            if (user) {
                // Generate uuid
                const id = crypto.randomUUID();
                // Save in db table for forgotten passwords.
                // Store reset token with a 15-minute lifetime.
                // Postgres calculates the expiration timestamp.
                await currTask.none(
                    `
                    INSERT INTO app_user_password_requests
                        (temp_id, email, expires_at)
                    VALUES
                        ($<id>, $<email>, NOW() + INTERVAL '15 minutes')
                `,
                    { id, email },
                );

                // Send reset link to user's email
                await sendResetLink(id, email);
            }

            // Return the same response message whether the user exists or not
            // this generic behavior helps to deter account enumeration
            res.status(200).json({
                message:
                    "If an account exists for that email, a password reset link has been sent.",
            });
        });
    } catch (err) {
        next(err);
    }
}

export async function patchResetPassword(
    req: Request,
    res: Response,
    next: NextFunction,
) {
    try {
        // Get tempId from client req
        const { tempId, newPassword } = resetPasswordValidation(req.body);
        const saltRounds = 12;
        const newHashedPassword = await bcrypt.hash(newPassword, saltRounds);

        const resetSuccess = await db.tx(async (currTransaction) => {
            // Consume the reset token. If no row is returned, the token is
            // invalid, expired, or has already been used.
            const userRequest = await currTransaction.oneOrNone<{
                email: string;
            }>(
                `
                DELETE FROM app_user_password_requests
                WHERE temp_id = $<tempId> AND
                      expires_at > NOW()
                RETURNING email
            `,
                { tempId },
            );

            if (!userRequest) {
                return false;
            }

            const userEmail = userRequest.email;

            // Update the user's password in the db table
            const result = await currTransaction.result(
                `
                UPDATE app_user
                SET password = $<newHashedPassword>
                WHERE email = $<userEmail>
            `,
                { newHashedPassword, userEmail },
            );

            // This should never happen unless the user was deleted after
            // requesting the password reset.
            if (result.rowCount !== 1) {
                throw new Error(
                    `Password reset failed: expected to update 1 user, updated ${result.rowCount}.`,
                );
            }

            return true;
        });

        if (!resetSuccess) {
            return res
                .status(400)
                .json({ error: "Invalid or expired reset link." });
        }

        res.status(200).json({
            message: "User password has been updated.",
        });
    } catch (err) {
        next(err);
    }
}
