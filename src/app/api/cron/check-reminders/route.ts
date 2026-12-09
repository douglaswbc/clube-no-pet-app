import { NextRequest, NextResponse } from "next/server";
import { runReminders } from "@/lib/run-reminders";

function isAuthorizedCron(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;

  const authHeader = request.headers.get("authorization");
  if (authHeader === `Bearer ${secret}`) return true;

  const headerSecret = request.headers.get("x-cron-secret");
  return headerSecret === secret;
}

async function handleCheckReminders(request: NextRequest) {
  if (!isAuthorizedCron(request)) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const result = await runReminders("cron");
  if (!result.ok) {
    return NextResponse.json(result, { status: result.error?.includes("VAPID") ? 500 : 502 });
  }
  return NextResponse.json(result);
}

export async function GET(request: NextRequest) {
  return handleCheckReminders(request);
}

export async function POST(request: NextRequest) {
  return handleCheckReminders(request);
}
