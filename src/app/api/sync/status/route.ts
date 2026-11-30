import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabaseServer";

export async function GET() {
  return NextResponse.json({
    configured: isSupabaseConfigured(),
  });
}
