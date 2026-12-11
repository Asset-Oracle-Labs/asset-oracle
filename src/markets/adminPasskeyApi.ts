import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { API_BASE_URL } from "../config/env";
import { isPasskeyRequiredResponse, notifyPasskeyRequired, passkeyPromptError, type AdminPasskeyStatus } from "../utils/adminPasskeys";

/** The owner's signed-in wallet session, from AdminDashboard's authenticate(). */
export type AdminSession = { address: string; token: string };

/** An error from our server with its own plain message, or a 404 when the backend has no passkey routes yet. */
export class PasskeyApiError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "PasskeyApiError";
    this.status = status;
  }
}

async function post<T>(path: string, session: AdminSession, body: Record<string, unknown> = {}): Promise<T> {
  const response = await fetch(`${API_BASE_URL}/api/admin/passkeys${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${session.token}` },
    body: JSON.stringify({ address: session.address, ...body }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (isPasskeyRequiredResponse(data)) notifyPasskeyRequired();
    const message = typeof data?.error === "string" && data.error.trim() ? data.error.trim().slice(0, 240) : `Request failed (${response.status}).`;
    throw new PasskeyApiError(message, response.status);
  }
  return data as T;
}

export function getAdminPasskeyStatus(session: AdminSession): Promise<AdminPasskeyStatus> {
  return post<AdminPasskeyStatus>("/status", session);
}

/** Asks the device for a new passkey (the fingerprint or face prompt) and saves it on the server. */
export async function addAdminPasskey(session: AdminSession, label: string): Promise<AdminPasskeyStatus> {
  const { options } = await post<{ options: Parameters<typeof startRegistration>[0]["optionsJSON"] }>("/register/options", session, { label });
  let response: Awaited<ReturnType<typeof startRegistration>>;
  try {
    response = await startRegistration({ optionsJSON: options });
  } catch (error) {
    throw new PasskeyApiError(passkeyPromptError(error, true), 0);
  }
  return (await post<{ status: AdminPasskeyStatus }>("/register", session, { response })).status;
}

/** The fingerprint or face check for this sign-in. */
export async function confirmAdminPasskey(session: AdminSession): Promise<AdminPasskeyStatus> {
  const { options } = await post<{ options: Parameters<typeof startAuthentication>[0]["optionsJSON"] }>("/check/options", session);
  let response: Awaited<ReturnType<typeof startAuthentication>>;
  try {
    response = await startAuthentication({ optionsJSON: options });
  } catch (error) {
    throw new PasskeyApiError(passkeyPromptError(error, false), 0);
  }
  return (await post<{ status: AdminPasskeyStatus }>("/check", session, { response })).status;
}

export async function removeAdminPasskey(session: AdminSession, credentialId: string): Promise<AdminPasskeyStatus> {
  return (await post<{ status: AdminPasskeyStatus }>("/remove", session, { credentialId })).status;
}
