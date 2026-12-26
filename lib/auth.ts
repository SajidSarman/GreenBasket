import { betterAuth } from "better-auth";
import { jwt } from "better-auth/plugins";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";

const mongoUri = process.env.MONGODB_URI;
if (!mongoUri) {
    throw new Error("Missing required MONGODB_URI environment variable.");
}

const client = new MongoClient(mongoUri);
const db = client.db("GreenBasket-DB");

function escapeHtml(value: string) {
    return value
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#39;");
}

async function sendPasswordResetEmail({
    user,
    url,
}: {
    user: { name: string; email: string };
    url: string;
}) {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from = process.env.AUTH_EMAIL_FROM?.trim();

    if (!apiKey || !from) {
        throw new Error("Password reset email delivery is not configured.");
    }

    const name = user.name?.trim() || "there";
    const safeName = escapeHtml(name);
    const safeUrl = escapeHtml(url);
    const text = [
        `Hi ${name},`,
        "",
        "Reset your GreenBasket password using the link below:",
        url,
        "",
        "This link expires in one hour. If you did not request a password reset, you can ignore this email.",
    ].join("\n");

    const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f7f8f4;font-family:Arial,sans-serif;color:#1c2b20;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e8df;border-radius:16px;padding:32px;">
      <h1 style="font-size:22px;margin:0 0 16px;">Reset your GreenBasket password</h1>
      <p style="font-size:15px;line-height:1.6;margin:0 0 16px;">Hi ${safeName},</p>
      <p style="font-size:15px;line-height:1.6;margin:0 0 24px;">We received a request to reset the password for your GreenBasket account. Use the button below to choose a new password.</p>
      <p style="margin:0 0 24px;">
        <a href="${safeUrl}" style="display:inline-block;background:#1f7a45;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:999px;font-weight:600;">Reset password</a>
      </p>
      <p style="font-size:13px;line-height:1.6;color:#5b6b60;margin:0 0 12px;">This link expires in one hour. If you did not request a password reset, you can ignore this email.</p>
      <p style="font-size:12px;line-height:1.6;color:#5b6b60;margin:0;word-break:break-all;">If the button does not work, copy and paste this link into your browser:<br />${safeUrl}</p>
    </div>
  </body>
</html>`;

    const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
            Authorization: `Bearer ${apiKey}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify({
            from,
            to: [user.email],
            subject: "Reset your GreenBasket password",
            html,
            text,
        }),
    });

    if (!response.ok) {
        throw new Error("Could not send the password reset email.");
    }
}

export const auth = betterAuth({
    baseURL: process.env.BETTER_AUTH_URL,
    emailAndPassword: {
        enabled: true,
        minPasswordLength: 6,
        revokeSessionsOnPasswordReset: true,
        sendResetPassword: sendPasswordResetEmail,
    },
    socialProviders: {
        google: {
            clientId: process.env.GOOGLE_CLIENT_ID as string,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET as string,
        },
    },
    database: mongodbAdapter(db, {
        client,
    }),
    plugins: [jwt()],
});
