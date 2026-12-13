import { useState } from "react";
import { type Row, type Catalog, active, today, programKey } from "../services/service";
import schema from "../data/schema.json";
import msg from "../data/messages.json";
const groups: Record<string, string[]> = schema.groups,
  fields: Row = schema.fields;
const unknown = "Chưa có thông tin";
const zones = ["Bắc", "Trung", "Nam"];
const options = (r: Row) => (
  <option key={r.id} value={r.id}>
    {r.name} ({r.id})
  </option>
);
export function CatalogEditor({
  db,
  tab,
  say,
  onSave,
}: {
  db: Catalog;
  tab: string;
  say: (v: string) => void;
  onSave: (next: Catalog) => void;
}) {
  const [edit, open] = useState<Row | null>(null),
    [q, search] = useState(""),
    [status, filter] = useState("");
  const [title, keys] = groups[tab],
    cols = keys.split(" "),
    rows = db[tab];
  const rowKey = (row: Row) => (tab === "programs" ? programKey(row) : row.id);
  const refs: Record<string, Row[]> = {
    major: db.majors,
    school: db.schools,
    criterion: [...db.subjects, ...db.hobbies],
    region: zones.map((id) => ({ id, name: id })),
    status: ["Hoạt động", "Tạm ngừng"].map((id) => ({ id, name: id })),
  };
  const display = (r: Row, k: string) =>
    refs[k]?.find((x) => x.id === r[k])?.name || r[k] || unknown;
  const shown = rows.filter(
    (r) =>
      (!status || r.status === status) &&
      cols.some((k) =>
        [r[k], display(r, k)]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
      ),
  );
  if (edit)
    return (
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          const r: Row = Object.fromEntries(
            cols.map((k) => [k, (edit[k] || "").trim()]),
          );
          const same = (other: Row, k: string) =>
            other[k].toLowerCase() === r[k].toLowerCase();
          if (
            cols.some(
              (k) =>
                (!r[k] && !["fee", "combo", "method"].includes(k)) ||
                (active(r) &&
                  refs[k] &&
                  !refs[k].some(
                    (x) => x.id === r[k] && (!x.status || active(x)),
                  )),
            ) ||
            rows.some(
              (other) =>
                rowKey(other) !== edit.original &&
                ((tab === "programs"
                  ? programKey(other) === programKey(r)
                  : same(other, "id")) ||
                  (tab === "links" &&
                    same(other, "major") &&
                    same(other, "criterion")) ||
                  (["subjects", "hobbies"].includes(tab) &&
                    same(other, "name"))),
            ) ||
            (["subjects", "hobbies"].includes(tab) &&
              db[tab === "subjects" ? "hobbies" : "subjects"].some((x) =>
                same(x, "id"),
              ))
          )
            return say(msg[11]);
          if (!confirm("Lưu thay đổi vào danh mục mẫu?")) return;
          const next = {
            ...db,
            [tab]: edit.original
              ? rows.map((x) => (rowKey(x) === edit.original ? r : x))
              : [r, ...rows],
          };
          onSave(next);
          open(null);
          search("");
          filter("");
          say(msg[15]);
        }}
      >
        <h2>
          {edit.original ? "Chỉnh sửa" : "Thêm mới"} / {title}
        </h2>
        <div className="grid">
          {cols.map((k) => (
            <label key={k}>
              {fields[k]}
              {refs[k] ? (
                <select
                  required
                  value={edit[k] || ""}
                  onChange={(e) => open({ ...edit, [k]: e.target.value })}
                >
                  <option value="">Chọn…</option>
                  {refs[k].map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                      {x.status ? " / " + x.id : ""}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  required={!["fee", "combo", "method"].includes(k)}
                  readOnly={k === "id" && tab !== "programs" && !!edit.original}
                  type={
                    k === "date"
                      ? "date"
                      : k === "web"
                        ? "url"
                        : ["fee", "year"].includes(k)
                          ? "number"
                          : "text"
                  }
                  min={k === "year" ? 1900 : k === "fee" ? 0 : undefined}
                  max={k === "date" ? today() : k === "year" ? 2100 : undefined}
                  step={k === "fee" ? "any" : undefined}
                  value={edit[k] || ""}
                  onChange={(e) => open({ ...edit, [k]: e.target.value })}
                />
              )}
            </label>
          ))}
        </div>
        <button>Lưu</button>{" "}
        <button
          type="button"
          className="light"
          onClick={() => {
            open(null);
            say("");
          }}
        >
          Hủy
        </button>
      </form>
    );
  return (
    <>
      <h1>{title}</h1>
      <div className="row">
        <input
          placeholder="Tìm kiếm…"
          aria-label="Tìm kiếm"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Trạng thái"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Tất cả trạng thái</option>
          {refs.status.map(options)}
        </select>
        <button
          onClick={() => {
            open({ status: "Hoạt động" });
            say("");
          }}
        >
          + Thêm mới
        </button>
      </div>
      <div className="table">
        <table>
          <thead>
            <tr>
              <th>Thao tác</th>
              {cols.map((k) => (
                <th key={k}>{fields[k]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={rowKey(r)}>
                <td>
                  <button
                    className="light"
                    onClick={() => {
                      open({ ...r, original: rowKey(r) });
                      say("");
                    }}
                  >
                    Sửa
                  </button>
                </td>
                {cols.map((k) => (
                  <td key={k}>{display(r, k)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p>Không tìm thấy dữ liệu.</p>}
      </div>
    </>
  );
}
