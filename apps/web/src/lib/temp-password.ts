import "server-only";
import { randomInt } from "node:crypto";

/** A readable one-time password, e.g. "hKq3-8RtM-x2Pd-47". The user must change it at first sign-in. */
export function tempPassword(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const block = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join("");
  return `${block()}-${block()}-${block()}-${randomInt(10, 99)}`;
}
