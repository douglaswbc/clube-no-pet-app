import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";

export async function GET() {
  const user = await getSessionUser({ allowRestricted: true });
  if (!user) {
    return NextResponse.json({ user: null }, { status: 401 });
  }
  const { id, email, nome, createdAt, membership } = user;
  return NextResponse.json({ user: { id, email, nome, createdAt, membership } });
}
