import type { ReactNode } from "react";
import type { Row } from "./service";
import msg from "./messages.json";
import "./feedback.css";
export function sampleFeedback(): Row[] {
  const data: [number, boolean, string][] = [
    [
      1,
      true,
      "Phần giải thích môn khớp giúp mình hiểu vì sao ngành này được gợi ý.",
    ],
    [2, false, "Mình muốn xem thêm thông tin về học phí từng năm."],
    [4, true, "Bộ lọc khu vực dễ sử dụng."],
    [7, true, ""],
    [12, false, "Một số chương trình chưa có thông tin tổ hợp xét tuyển."],
    [20, true, "Mình có thể sửa sở thích và xem lại kết quả rất nhanh."],
    [36, false, ""],
    [70, true, "Danh sách ngắn giúp mình dễ so sánh các lựa chọn."],
  ];
  return data.map(([days, helpful, example], i) => {
    const date = new Date();
    date.setDate(date.getDate() - days);
    date.setHours(9 + i, 15, 0, 0);
    const day = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
    return {
      time: String(date.getTime()),
      day,
      rating: helpful ? "Hữu ích" : "Chưa hữu ích",
      example,
    };
  });
}
export function FeedbackList({
  list,
  dates,
  rating,
  rate,
  reset,
  samples,
}: {
  list: Row[];
  dates: ReactNode;
  rating: string;
  rate: (r: string) => void;
  reset: () => void;
  samples: Row[];
}) {
  return (
    <section className="feedback-list">
      <h1>Phản hồi</h1>
      <div className="feedback-filters">
        {dates}
        <label>
          Đánh giá
          <select value={rating} onChange={(e) => rate(e.target.value)}>
            <option value="">Mọi đánh giá</option>
            <option>Hữu ích</option>
            <option>Chưa hữu ích</option>
          </select>
        </label>
        <button className="light" onClick={reset}>
          Đặt lại
        </button>
      </div>
      <h2 aria-live="polite">{list.length} phản hồi</h2>
      {list.length ? (
        <ul>
          {list.map((r) => {
            const demo = samples.includes(r);
            return (
              <li key={r.time}>
                <div>
                  <b data-helpful={r.rating === "Hữu ích"}>{r.rating}</b>
                  {demo && <span className="badge">Mẫu</span>}
                  <time>
                    {new Date(+r.time).toLocaleString("vi-VN", {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
                <p>
                  {(demo
                    ? r.example
                    : r.note
                      ? "Đã ẩn góp ý để bảo vệ thông tin cá nhân"
                      : "") || "Không có góp ý"}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{msg[13]}</p>
      )}
    </section>
  );
}
