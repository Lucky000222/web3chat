import { NextResponse } from "next/server";
import { appendMessage, getMessagesPage } from "../../../lib/messageStore";

export const runtime = "edge";
export const dynamic = "force-dynamic";

function parseIntParam(value, fallback) {
  const n = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(n) ? n : fallback;
}

function parseRoom(value) {
  const raw = typeof value === "string" ? value : "";
  const room = raw.trim();
  return room || "web3chat";
}

export async function GET(request) {
  const url = new URL(request.url);
  const page = Math.max(1, parseIntParam(url.searchParams.get("page"), 1));
  const limitRaw = parseIntParam(url.searchParams.get("limit"), 10);
  const limit = Math.min(50, Math.max(1, limitRaw));
  const room = parseRoom(url.searchParams.get("room"));

  const data = await getMessagesPage({ page, limit, room });
  return NextResponse.json({ ...data, room });
}

export async function POST(request) {
  let body;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const text = typeof body?.text === "string" ? body.text.trim() : "";
  const sender = typeof body?.sender === "string" ? body.sender.trim() : "";
  const room = parseRoom(body?.room);

  if (!text) {
    return NextResponse.json({ error: "Message is empty" }, { status: 400 });
  }
  if (text.length > 280) {
    return NextResponse.json({ error: "Message too long" }, { status: 400 });
  }
  if (sender.length > 32) {
    return NextResponse.json({ error: "Sender too long" }, { status: 400 });
  }

  const message = await appendMessage({ text, sender, room });
  return NextResponse.json({ message, room });
}
