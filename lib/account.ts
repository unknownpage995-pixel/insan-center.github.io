import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z][a-z0-9._-]{2,29}$/);

export const newPasswordSchema = z
  .string()
  .min(10)
  .max(128)
  .regex(/\p{L}/u)
  .regex(/\p{N}/u);

export function passwordIsUsername(password: string, username: string) {
  return password.toLocaleLowerCase() === username.toLocaleLowerCase();
}

export function internalEmail(username: string) {
  return `${username}@idrak.internal`;
}
