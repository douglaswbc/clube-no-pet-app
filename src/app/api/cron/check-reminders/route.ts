import { NextRequest, NextResponse } from "next/server";
import { isAuthorizedCron } from "@/lib/cron-auth";
import { runReminders } from "@/lib/run-reminders";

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
