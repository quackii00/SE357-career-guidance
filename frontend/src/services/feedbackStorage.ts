import { today, type Row } from "./service";

// Only sanitized text belongs in the demo store. The API must enforce its own rules.
export function maskNote(value: string) {
  return value
    .normalize("NFC")
    .trim()
    .replace(/https?:\/\/\S+|www\.\S+|[^\s@]+@[^\s@]+/giu, "[đã ẩn]")
    .replace(/(?:\+?\d[\s.()\-]*){7,}\d/g, "[đã ẩn]")
    .replace(
      /(?:họ (?:và )?tên|tên (?:em|tôi|mình) là|địa chỉ|liên hệ|facebook|zalo|cccd)\s*[:：-]?\s*[^\n]+/giu,
      "[đã ẩn]",
    );
}

export function readFeedback(): Row[] {
  const rows: Row[] = JSON.parse(sessionStorage.getItem("comments") ?? "[]");
  // Whitelist fields to remove session IDs from older demo records.
  const safe = rows
    .filter((row) => Date.now() - Number(row.time) < 90 * 86400000)
    .map(({ day, time, rating, note, comment }) => ({
      day,
      time,
      rating,
      comment: comment ? maskNote(comment) : note ? "Đã ẩn góp ý cũ" : "",
    }));
  if (rows.length) sessionStorage.setItem("comments", JSON.stringify(safe));
  return safe;
}

export function recordFeedback(rating: string, note: string) {
  if (!["Hữu ích", "Chưa hữu ích"].includes(rating) || note.length > 500)
    throw Error("Invalid feedback");
  const rows = readFeedback();
  const next = [
    { day: today(), time: String(Date.now()), rating, comment: maskNote(note) },
    ...rows,
  ];
  sessionStorage.setItem("comments", JSON.stringify(next));
  return next;
}
