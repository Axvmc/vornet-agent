import crypto from "crypto";

const ENC_PREFIX = "enc:v1:";

function getKey(): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret) {
    throw new Error(
      "AUTH_SECRET is not set — cannot encrypt/decrypt ssh_password. " +
      "Set AUTH_SECRET yang sama di frontend & backend .env."
    );
  }
  return crypto.createHash("sha256").update(secret).digest();
}

/** Encrypt password → format "enc:v1:<base64(iv|ct|tag)>". */
export function encryptPassword(plain: string): string {
  if (!plain) return "";
  const key = getKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const ct = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  const raw = Buffer.concat([iv, ct, tag]);
  return ENC_PREFIX + raw.toString("base64");
}

/** Decrypt; plaintext lama (tanpa prefix) dikembalikan apa adanya. */
export function decryptPassword(value: string): string {
  if (!value) return "";
  if (!value.startsWith(ENC_PREFIX)) return value;
  const key = getKey();
  const raw = Buffer.from(value.slice(ENC_PREFIX.length), "base64");
  const iv = raw.subarray(0, 12);
  const ct = raw.subarray(12, raw.length - 16);
  const tag = raw.subarray(raw.length - 16);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ct), decipher.final()]);
  return plain.toString("utf8");
}