import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

const ROOM_TABLE = "wat_weight_rooms";

export function isSupabaseConfigured(): boolean {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  return Boolean(url && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function normalizeRoomKey(raw: string): string {
  return raw.trim().toLowerCase();
}

export function hashRoomKey(rawKey: string): string {
  const normalized = normalizeRoomKey(rawKey);
  const secret =
    process.env.WAT_WEIGHT_SYNC_SECRET?.trim() || "wat-weight-room-salt-v1";
  return crypto
    .createHmac("sha256", secret)
    .update(normalized)
    .digest("hex");
}

export function hashPin(pin: string, roomHash: string): string {
  return crypto
    .scryptSync(pin.trim(), `wat-pin:${roomHash}`, 32)
    .toString("hex");
}

export function verifyPin(
  pin: string,
  roomHash: string,
  storedHash: string
): boolean {
  const computed = hashPin(pin, roomHash);
  const a = Buffer.from(computed, "hex");
  const b = Buffer.from(storedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function createChannelSessionToken(
  roomHash: string,
  pinHash: string | null
): string {
  const secret =
    process.env.WAT_WEIGHT_SYNC_SECRET?.trim() || "wat-weight-room-salt-v1";
  return crypto
    .createHmac("sha256", secret)
    .update(`session:${roomHash}:${pinHash || "open"}`)
    .digest("hex");
}

export function verifyChannelSessionToken(
  token: string,
  roomHash: string,
  pinHash: string | null
): boolean {
  const expected = createChannelSessionToken(roomHash, pinHash);
  const a = Buffer.from(token.trim(), "hex");
  const b = Buffer.from(expected, "hex");
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

export { ROOM_TABLE };
