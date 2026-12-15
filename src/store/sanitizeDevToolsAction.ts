import type { Action } from "@reduxjs/toolkit";

const SENSITIVE_AUTH_FIELDS = /^(?:privatePin|temporaryPin|pin|otp|grant|registrationGrant|activationGrant)$/i;

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, field]) => [
      key,
      SENSITIVE_AUTH_FIELDS.test(key) ? "[REDACTED]" : redact(field),
    ]),
  );
}

export function sanitizeDevToolsAction<A extends Action>(action: A): A {
  if (!action || typeof action !== "object") return action;
  const record = action as Record<string, unknown>;
  const meta = record.meta;
  if (!meta || typeof meta !== "object") return action;
  const metaRecord = meta as Record<string, unknown>;
  const arg = metaRecord.arg;
  if (!arg || typeof arg !== "object") return action;
  const argRecord = arg as Record<string, unknown>;
  if (typeof argRecord.endpointName !== "string") return action;
  return {
    ...record,
    ...(record.payload !== undefined ? { payload: redact(record.payload) } : {}),
    meta: {
      ...metaRecord,
      arg: redact(argRecord),
    },
  } as unknown as A;
}

