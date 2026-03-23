import { getRequestContext } from "@cloudflare/next-on-pages";

function safeRoomId(room) {
  const raw = typeof room === "string" ? room : "";
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return cleaned || "web3chat";
}

function getDb() {
  try {
    const db = getRequestContext()?.env?.DB;
    if (db) {
      return db;
    }
  } catch {
    // Ignore and throw a clearer error below.
  }

  throw new Error(
    'D1 binding "DB" not found. In Cloudflare Pages: Settings -> Functions -> D1 bindings, add binding name "DB".',
  );
}

export async function appendMessage({ text, sender, room }) {
  const db = getDb();
  const roomId = safeRoomId(room);
  const ts = Date.now();
  const nextSender = sender || "anon";

  const result = await db
    .prepare(
      "INSERT INTO messages (room, sender, text, ts) VALUES (?1, ?2, ?3, ?4)",
    )
    .bind(roomId, nextSender, text, ts)
    .run();

  const insertedId = Number(result?.meta?.last_row_id ?? 0);

  return {
    id: Number.isFinite(insertedId) ? insertedId : 0,
    ts,
    sender: nextSender,
    text,
  };
}

export async function getMessagesPage({ page, limit, room }) {
  const db = getDb();
  const roomId = safeRoomId(room);

  const totalRow = await db
    .prepare("SELECT COUNT(*) AS total FROM messages WHERE room = ?1")
    .bind(roomId)
    .first();

  const total = Number(totalRow?.total ?? 0);
  const pageCount = Math.max(1, Math.ceil(total / limit));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const offset = (safePage - 1) * limit;

  const rows = await db
    .prepare(
      "SELECT id, ts, sender, text FROM messages WHERE room = ?1 ORDER BY id DESC LIMIT ?2 OFFSET ?3",
    )
    .bind(roomId, limit, offset)
    .all();

  const descMessages = Array.isArray(rows?.results) ? rows.results : [];
  const messages = descMessages
    .map((item) => ({
      id: Number(item.id),
      ts: Number(item.ts),
      sender: String(item.sender ?? "anon"),
      text: String(item.text ?? ""),
    }))
    .reverse();

  return { messages, total, page: safePage, pageCount };
}
