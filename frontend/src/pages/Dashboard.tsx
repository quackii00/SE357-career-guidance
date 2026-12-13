import type { ReactNode } from "react";
import {
  ArrowUpRightIcon,
  GraduationCapIcon,
  BuildingsIcon,
  ChatCircleDotsIcon,
  LinkIcon,
  BooksIcon,
} from "@phosphor-icons/react";
import type { Row } from "../services/service";
import "../styles/dashboard.css";

type Props = {
  majors: number;
  schools: number;
  missing: Row[];
  period: Row[];
  dateFilter: ReactNode;
  version: number;
  reset: () => void;
  filtered: boolean;
};
const percent = (n: number, total: number) =>
  total
    ? new Intl.NumberFormat("vi-VN", {
        style: "percent",
        maximumFractionDigits: 1,
      }).format(n / total)
    : "—";
export function Dashboard({
  majors,
  schools,
  missing,
  period,
  dateFilter,
  version,
  reset,
  filtered,
}: Props) {
  const ready = majors - missing.length;
  const votes = period.length,
    good = period.filter((r) => r.rating === "Hữu ích").length;
  return (
    <div className="overview">
      <div className="overview-title">
        <h1>Tổng quan</h1>
        <span className="badge">Dữ liệu mẫu v{version}</span>
      </div>
      <section className="inventory" aria-labelledby="inventory-title">
        <div className="board-top">
          <h2 id="inventory-title">
            <BooksIcon size={23} />
            Danh mục đang hoạt động
          </h2>
          <a href="#admin/links">
            Xem ánh xạ <ArrowUpRightIcon size={16} />
          </a>
        </div>
        <div className="inventory-body">
          <a className="total" href="#admin/majors">
            <i>
              <GraduationCapIcon size={24} />
            </i>
            <span>
              Ngành học<b>{majors}</b>
            </span>
          </a>
          <a className="total" href="#admin/schools">
            <i>
              <BuildingsIcon size={24} />
            </i>
            <span>
              Trường<b>{schools}</b>
            </span>
          </a>
          <div className="coverage">
            <div className="between">
              <b className="inline-flex items-center gap-2">
                <LinkIcon size={16} />
                Đủ ánh xạ
              </b>
              <b>{percent(ready, majors)}</b>
            </div>
            <div className="coverage-track">
              <div
                style={{ width: (majors ? (ready / majors) * 100 : 0) + "%" }}
              />
            </div>
            <div className="between">
              <span>{ready} ngành đủ</span>
              <span>{missing.length} ngành thiếu</span>
            </div>
          </div>
        </div>
        {!!missing.length && (
          <details className="missing">
            <summary>{missing.length} ngành chưa thể xếp hạng</summary>
            <p>{missing.map((r) => r.name).join(", ")}</p>
          </details>
        )}
      </section>
      <section className="responses" aria-labelledby="responses-title">
        <div className="board-top">
          <h2 id="responses-title">
            <ChatCircleDotsIcon size={23} />
            Phản hồi
          </h2>
          <a href="#admin/feedback">
            Xem chi tiết <ArrowUpRightIcon size={16} />
          </a>
        </div>
        <div className="time-range">
          {dateFilter}
          <button className="light" disabled={!filtered} onClick={reset}>
            Đặt lại
          </button>
        </div>
        <div className="response-body" aria-live="polite">
          <div className="vote-total">
            Tổng phản hồi<b>{votes}</b>
          </div>
          <div className="vote-share">
            <div className="vote-ring">
              <svg aria-hidden="true" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  stroke={votes ? "var(--color-pink)" : "#e4e4e4"}
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  pathLength="100"
                  stroke="#2ec4b6"
                  strokeDasharray={(votes ? (100 * good) / votes : 0) + " 100"}
                  transform="rotate(-90 50 50)"
                />
              </svg>
              <b>{percent(good, votes)}</b>
            </div>
            <div>
              <b>Tỷ lệ hữu ích</b>
              <div>
                {votes ? good + " / " + votes + " phản hồi" : "Chưa có dữ liệu"}
              </div>
            </div>
          </div>
          <div className="vote-legend">
            <div>
              <span />
              Hữu ích<b>{good}</b>
            </div>
            <div>
              <span />
              Chưa hữu ích<b>{votes - good}</b>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
