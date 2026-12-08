import { NextResponse } from "next/server";
import crypto from "crypto";
import { StreamClient } from "@stream-io/node-sdk";
import nodemailer from "nodemailer";

const apiKey = process.env.NEXT_PUBLIC_STREAM_API_KEY || "";
const apiSecret = process.env.STREAM_API_SECRET || "";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

function generateBase32Secret(bytesLength = 20): string {
  const bytes = crypto.randomBytes(bytesLength);
  let bits = 0;
  let value = 0;
  let output = "";
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32ToBuffer(base32: string): Buffer {
  const cleaned = base32.toUpperCase().replace(/[^A-Z2-7]/g, "");
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function generateTotpAt(secret: string, counter: number): string {
  const key = base32ToBuffer(secret);
  const buf = Buffer.alloc(8);
  buf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  buf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac("sha1", key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1_000_000).padStart(6, "0");
}

function verifyTotpCode(secret: string, code: string): boolean {
  const normalized = String(code || "").replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized) || !secret) return false;
  const currentStep = Math.floor(Date.now() / 1000 / 30);
  for (let offset = -1; offset <= 1; offset++) {
    if (generateTotpAt(secret, currentStep + offset) === normalized) {
      return true;
    }
  }
  return false;
}

function generateBackupCodes(): string[] {
  return Array.from({ length: 6 }, () =>
    `${crypto.randomBytes(2).toString("hex").toUpperCase()}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`
  );
}

function generateEmailOtp(): string {
  return String(crypto.randomInt(100000, 999999));
}

async function sendVerificationEmail(toEmail: string, code: string) {
  const host = (process.env.SMTP_HOST || "https://gmail.com").trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const user = (process.env.SMTP_USER || "").trim();
  const pass = (process.env.SMTP_PASS || "").replace(/\s+/g, "").trim();
  const fromEmail =
    process.env.LEAFSTY_FROM_EMAIL || `Leafsty Security <${user}>`;

  if (!user || !pass) {
    throw new Error(
      "Missing SMTP_USER or SMTP_PASS in Vercel environment variables."
    );
  }

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: fromEmail,
    to: toEmail,
    subject: `Your Leafsty Verification Code: ${code}`,
    html: `
      <div style="font-family:system-ui,sans-serif;background:#071410;color:#ecfdf5;padding:24px;border-radius:16px;max-width:420px;">
        <h2 style="margin:0 0 8px;color:#34d399;">Leafsty Two-Factor Verification</h2>
        <p style="margin:0 0 16px;font-size:14px;color:#a7f3d0;">Enter this 6-digit code to verify your Leafsty account (expires in 10 minutes):</p>
        <div style="font-size:28px;font-weight:900;letter-spacing:6px;background:#0d261e;border:1px solid #10b981;padding:12px 16px;border-radius:12px;text-align:center;color:#ffffff;">
          ${code}
        </div>
        <p style="margin:16px 0 0;font-size:12px;color:#6ee7b7;">If you didn't request this code, someone may be trying to sign in to your account.</p>
      </div>
    `,
  });

  return { sent: true, fallbackLogged: false };
}

export async function POST(req: Request) {
  try {
    if (action === "check-status") {
      if (!serverClient) {
        return NextResponse.json({ twoFactorEnabled: false });
      }
      const queryRes = await serverClient.queryUsers({
        payload: { filter_conditions: { id: userId } },
      });
      const existingUser: any = queryRes?.users?.[0];
      const custom: any = existingUser?.custom || existingUser || {};
      return NextResponse.json({
        ok: true,
        twoFactorEnabled: Boolean(custom.twoFactorEnabled),
        twoFactorMethod: custom.twoFactorMethod === "email" ? "email" : "totp",
      });
    }
    const body = await req.json();
    const action = String(body?.action || "");
    const userId = String(body?.userId || "").trim().toLowerCase();

    if (!userId) {
      return NextResponse.json({ error: "Missing userId" }, { status: 400 });
    }

    const serverClient =
      apiKey && apiSecret ? new StreamClient(apiKey, apiSecret) : null;

    if (action === "setup-totp") {
      const secret = generateBase32Secret(20);
      const issuer = encodeURIComponent("Leafsty");
      const label = encodeURIComponent(`Leafsty:${userId}`);
      const otpauthUrl = `otpauth://totp/${label}?secret=${secret}&issuer=${issuer}&algorithm=SHA1&digits=6&period=30`;
      const backupCodes = generateBackupCodes();

      return NextResponse.json({
        ok: true,
        method: "totp",
        secret,
        otpauthUrl,
        backupCodes,
      });
    }
    if (action === "send-email-code") {
        if (!serverClient) {
          return NextResponse.json(
            { error: "Server auth client unavailable" },
            { status: 500 }
          );
        }
  
        const queryRes = await serverClient.queryUsers({
            payload: { filter_conditions: { id: userId } },
          });    
        const existingUser: any = queryRes?.users?.[0];
        const custom: any = existingUser?.custom || existingUser || {};
  
        const targetEmail = String(
          body?.email || custom.twoFactorEmail || existingUser?.email || ""
        ).trim();
  
        if (!targetEmail || !targetEmail.includes("@")) {
          return NextResponse.json(
            { error: "Please enter a valid email address" },
            { status: 400 }
          );
        }
  
        const code = generateEmailOtp();
        const expiresAt = Date.now() + 10 * 60 * 1000;
  
        await serverClient.upsertUsers([
          {
            id: userId,
            custom: {
              ...custom,
              pendingEmailOtp: code,
              pendingEmailOtpExpires: expiresAt,
              pendingEmailTarget: targetEmail,
            },
          },
        ]);
  
        const mailRes = await sendVerificationEmail(targetEmail, code);
  
        return NextResponse.json({
          ok: true,
          sent: mailRes.sent,
          maskedEmail: targetEmail.replace(/(^.).+(@.*$)/, "$1***$2"),
        });
      }
  
      if (action === "enable") {
        const method = body?.method === "email" ? "email" : "totp";
        const code = String(body?.code || "").trim();
  
        if (!serverClient) {
          return NextResponse.json(
            { error: "Server auth client unavailable" },
            { status: 500 }
          );
        }
  
        const queryRes = await serverClient.queryUsers({
            payload: { filter_conditions: { id: userId } },
          });    
        const existingUser: any = queryRes?.users?.[0];
        const custom: any = existingUser?.custom || existingUser || {};
  
        if (method === "totp") {
          const secret = String(body?.secret || "").trim();
          const backupCodes = Array.isArray(body?.backupCodes)
            ? body.backupCodes.map(String)
            : [];
  
          if (!verifyTotpCode(secret, code)) {
            return NextResponse.json(
              { error: "Invalid 6-digit authenticator code. Try again." },
              { status: 400 }
            );
          }
  
          await serverClient.upsertUsers([
            {
              id: userId,
              custom: {
                ...custom,
                twoFactorEnabled: true,
                twoFactorMethod: "totp",
                twoFactorSecret: secret,
                twoFactorBackupCodes: backupCodes,
              },
            },
          ]);
  
          return NextResponse.json({
            ok: true,
            twoFactorEnabled: true,
            method: "totp",
          });
        }
  
        const expectedOtp = String(custom.pendingEmailOtp || "");
        const expiresAt = Number(custom.pendingEmailOtpExpires || 0);
        const targetEmail = String(
          body?.email || custom.pendingEmailTarget || ""
        ).trim();
  
        if (!expectedOtp || Date.now() > expiresAt) {
          return NextResponse.json(
            { error: "Email code expired. Request a new code." },
            { status: 400 }
          );
        }
        if (code !== expectedOtp) {
          return NextResponse.json(
            { error: "Incorrect email verification code." },
            { status: 400 }
          );
        }
  
        const backupCodes = generateBackupCodes();
        await serverClient.upsertUsers([
          {
            id: userId,
            custom: {
              ...custom,
              twoFactorEnabled: true,
              twoFactorMethod: "email",
              twoFactorEmail: targetEmail,
              twoFactorBackupCodes: backupCodes,
              pendingEmailOtp: "",
              pendingEmailOtpExpires: 0,
            },
          },
        ]);
  
        return NextResponse.json({
          ok: true,
          twoFactorEnabled: true,
          method: "email",
          backupCodes,
        });
      }
  
      if (action === "verify" || action === "disable") {
        const code = String(body?.code || "").trim().toUpperCase();
        if (!code) {
          return NextResponse.json(
            { error: "Enter your 6-digit code or backup code" },
            { status: 400 }
          );
        }
  
        if (!serverClient) {
          return NextResponse.json(
            { error: "Server auth client unavailable" },
            { status: 500 }
          );
        }
  
        const queryRes = await serverClient.queryUsers({
            payload: { filter_conditions: { id: userId } },
          });    
        const existingUser: any = queryRes?.users?.[0];
        const custom: any = existingUser?.custom || existingUser || {};
        const method = custom.twoFactorMethod === "email" ? "email" : "totp";
        const secret = String(custom.twoFactorSecret || "");
        const expectedEmailOtp = String(custom.pendingEmailOtp || "");
        const emailExpires = Number(custom.pendingEmailOtpExpires || 0);
        const backupCodes: string[] = Array.isArray(custom.twoFactorBackupCodes)
          ? custom.twoFactorBackupCodes
          : [];
  
        const validTotp = method === "totp" && verifyTotpCode(secret, code);
        const validEmailOtp =
          method === "email" &&
          Boolean(expectedEmailOtp) &&
          Date.now() <= emailExpires &&
          code === expectedEmailOtp;
        const backupIdx = backupCodes.findIndex(
          (b) => String(b).toUpperCase() === code
        );
        const validBackup = backupIdx !== -1;
  
        if (!validTotp && !validEmailOtp && !validBackup) {
          return NextResponse.json(
            { error: "Invalid or expired verification code" },
            { status: 401 }
          );
        }
  
        const remainingBackups = validBackup
          ? backupCodes.filter((_, idx) => idx !== backupIdx)
          : backupCodes;
  
        if (action === "disable") {
          await serverClient.upsertUsers([
            {
              id: userId,
              custom: {
                ...custom,
                twoFactorEnabled: false,
                twoFactorMethod: "",
                twoFactorSecret: "",
                twoFactorBackupCodes: [],
                pendingEmailOtp: "",
              },
            },
          ]);
          return NextResponse.json({ ok: true, twoFactorEnabled: false });
        }
  
        await serverClient.upsertUsers([
          {
            id: userId,
            custom: {
              ...custom,
              twoFactorBackupCodes: remainingBackups,
              pendingEmailOtp: "",
              pendingEmailOtpExpires: 0,
            },
          },
        ]);
  
        return NextResponse.json({
          ok: true,
          verified: true,
          usedBackupCode: validBackup,
        });
      }
  
      return NextResponse.json({ error: "Invalid 2FA action" }, { status: 400 });
    } catch (err: any) {
      return NextResponse.json(
        { error: err?.message || "2FA request failed" },
        { status: 500 }
      );
    }
  }
  