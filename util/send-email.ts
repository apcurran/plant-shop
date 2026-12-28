import nodemailer from "nodemailer";
import { requireEnv } from "./require-env.ts";

export async function sendResetLink(
    id: string,
    userEmail: string,
): Promise<void> {
    try {
        const clientUrl = requireEnv("CLIENT_URL");
        const transporter = nodemailer.createTransport({
            host: "smtp.ethereal.email",
            port: 587,
            auth: {
                user: process.env.ETHEREAL_USERNAME,
                pass: process.env.ETHEREAL_PW,
            },
        });

        const message = await transporter.sendMail({
            from: `Evergreen Plant Shop ${process.env.ETHEREAL_USERNAME}`,
            to: userEmail,
            subject: "Password Reset",
            text: "Password Reset Link",
            html: `
                <p>To reset your password, please click on this link: <a href="${clientUrl}/auth/reset-password/${id}">Reset Password</a></p>
            `,
        });

        console.log("Message sent: %s", message.messageId);
        // Preview only available when sending through an Ethereal account
        console.log("Preview URL: %s", nodemailer.getTestMessageUrl(message));
    } catch (err) {
        console.error(err);
    }
}
