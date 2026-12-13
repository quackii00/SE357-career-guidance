import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Layout } from "./Layout";
import { Landing } from "./Landing";
import {
  ArrowRightIcon as ArrowRight,
  CheckIcon as Check,
  BookOpenIcon as BookOpen,
  HeartIcon as Heart,
  ShieldCheckIcon as ShieldCheck,
} from "@phosphor-icons/react";
import "./workflow.css";
import {
  seed,
  rank,
  active,
  matched,
  client,
  today,
  type Row,
  type Catalog,
} from "./service";
import schema from "./schema.json";
import msg from "./messages.json";
const groups: Record<string, string[]> = schema.groups,
  fields: Row = schema.fields;
const go = (page: string) => {
  location.hash = page;
};
const get = (key: string, fallback: any) =>
  JSON.parse(sessionStorage.getItem(key) || "null") ?? fallback;
const put = (key: string, v: unknown) =>
  sessionStorage.setItem(key, JSON.stringify(v));
const unknown = "Chưa có thông tin";
const zones = ["Bắc", "Trung", "Nam"];
const options = (r: Row) => (
  <option key={r.id} value={r.id}>
    {r.name} ({r.id})
  </option>
);
const blank = { m: [] as string[], s: [] as string[], version: 0, sent: false };
function App() {
  const [page, setPage] = useState(location.hash.slice(1) || "home");
  const [db, setDb] = useState<Catalog>(() => get("catalog", seed()));
  const [version, setVersion] = useState(Number(sessionStorage.version || 1));
  const [profile, setProfile] = useState<typeof blank>(() =>
    get("profile", blank),
  );
  const [admin, setAdmin] = useState(""),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  const [feedback, setFeedback] = useState<Row[]>(() => get("comments", []));
  const [region, zone] = useState(""),
    [fee, budget] = useState("");
  const [m, M] = useState<string[]>(profile.m),
    [s, S] = useState<string[]>(profile.s);
  const isAdmin = page.startsWith("admin"),
    tab = page.split("/")[1] || "dashboard";
  const save = (p: typeof blank) => {
    put("profile", p);
    setProfile(p);
  };
  useEffect(() => {
    const change = () => {
      setPage(location.hash.slice(1) || "home");
      say("");

      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    const sub = client?.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) setAdmin("");
    });
    return () => {
      window.removeEventListener("hashchange", change);
      sub?.data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (page === "choose") {
      M(
        profile.m.filter((id) =>
          db.subjects.some((r) => active(r) && r.id === id),
        ),
      );
      S(
        profile.s.filter((id) =>
          db.hobbies.some((r) => active(r) && r.id === id),
        ),
      );
    }
  }, [page]);
  const pick = (
    group: string,
    list: string[],
    update: (v: string[]) => void,
  ) => (
    <div className="chips">
      {db[group].filter(active).map((r) => (
        <button
          key={r.id}
          aria-pressed={list.includes(r.id)}
          onClick={() => {
            say("");
            update(
              list.includes(r.id)
                ? list.filter((v) => v !== r.id)
                : [...list, r.id],
            );
          }}
        >
          {list.includes(r.id) && <Check size={16} />}
          {r.name}
        </button>
      ))}
      {!db[group].some(active) && "Không có lựa chọn khả dụng"}
    </div>
  );
  const results = rank(db, profile.m, profile.s, region, fee);
  function consult() {
    if (page === "choose")
      return (
        <>
          <small>01 / 02 &nbsp; HỒ SƠ TƯ VẤN</small>
          <h1>Điều gì khiến bạn hứng thú?</h1>
          <p>Chọn ít nhất một mục trong mỗi nhóm. Bạn có thể chọn nhiều mục.</p>
          <section className="card">
            <h2>
              <BookOpen /> Môn học thế mạnh
            </h2>
            {pick("subjects", m, M)}
            <h2>
              <Heart /> Sở thích
            </h2>
            {pick("hobbies", s, S)}
          </section>
          <button
            onClick={() => {
              if (!m.length || !s.length) return say(msg[2]);
              save({ ...profile, m, s, version });
              zone("");
              budget("");
              go("results");
            }}
          >
            Xem gợi ý <ArrowRight />
          </button>{" "}
          <a href={profile.version ? "#results" : "#home"}>Hủy</a>
        </>
      );
    if (page === "results" && profile.version) {
      if (profile.version !== version)
        return (
          <article>
            {msg[3]} <a href="#choose">Chọn lại</a>
          </article>
        );
      return (
        <>
          <small>02 / 02 &nbsp; KẾT QUẢ TƯ VẤN</small>
          <h1>Ngành phù hợp với bạn</h1>
          <p>
            Môn học và sở thích đóng góp mỗi nhóm 50%. Hiển thị tối đa 5 ngành
            đạt từ 50%.
          </p>
          <div className="row">
            <label>
              Khu vực
              <select value={region} onChange={(e) => zone(e.target.value)}>
                <option value="">Tất cả</option>
                {zones.map((z) => (
                  <option key={z}>{z}</option>
                ))}
              </select>
            </label>
            <label>
              Học phí tối đa (triệu đồng/năm)
              <input
                type="number"
                min="0"
                step="any"
                placeholder="Không giới hạn"
                value={fee}
                onChange={(e) =>
                  budget(+e.target.value < 0 ? "" : e.target.value)
                }
              />
            </label>
            <button
              className="light"
              onClick={() => {
                zone("");
                budget("");
              }}
            >
              Bỏ lọc
            </button>
            <a href="#choose">Sửa tiêu chí</a>
          </div>
          {!results.length && <p>{msg[4]}</p>}
          {results.map(({ major: r, x, y, score, programs }, i) => (
            <article key={r.id}>
              <strong>{score.toFixed(2)}%</strong>
              <small>
                #{i + 1} / {r.id}
              </small>
              <h2>{r.name}</h2>
              <p>
                Môn khớp · {x.map((v) => v.name).join(", ") || "Không có"}
                <br />
                Sở thích khớp · {y.map((v) => v.name).join(", ") || "Không có"}
              </p>
              <details>
                <summary>Xem ngành và chương trình</summary>
                <p>
                  {r.description} · Nghề nghiệp gợi ý: {r.jobs}
                </p>
                <small>
                  {r.source} · {r.date}
                </small>
                {programs.length ? (
                  programs.map((p) => {
                    const t = db.schools.find((t) => t.id === p.school)!;
                    return (
                      <section key={p.id}>
                        <b>
                          {t.name} · Miền {t.region}
                        </b>
                        <p>
                          {p.name} · {p.year} ·{" "}
                          {p.fee ? p.fee + " triệu đồng/năm" : unknown}
                          <br />
                          Tổ hợp: {p.combo || unknown} · Phương thức:{" "}
                          {p.method || unknown}
                        </p>
                        <small>
                          {p.source} · {p.date}
                        </small>
                      </section>
                    );
                  })
                ) : (
                  <p>{unknown}</p>
                )}
                {msg[1]}
              </details>
            </article>
          ))}
          {profile.sent ? (
            <p>{msg[6]}</p>
          ) : (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                if (get("profile", blank).sent) return say(msg[8]);
                const data = new FormData(e.currentTarget),
                  items = [
                    {
                      day: today(),
                      time: String(Date.now()),
                      rating: String(data.get("rating")),
                      note: data.get("note") ? "hidden" : "",
                    },
                    ...feedback,
                  ];
                put("comments", items);
                setFeedback(items);
                save({ ...profile, sent: true });
              }}
            >
              <h2>Gợi ý có giúp ích cho bạn?</h2>
              <label>
                Đánh giá
                <select name="rating" required>
                  <option value="">Chọn đánh giá</option>
                  <option>Hữu ích</option>
                  <option>Chưa hữu ích</option>
                </select>
              </label>
              <label>
                Góp ý tùy chọn · Không nhập thông tin cá nhân
                <textarea name="note" maxLength={500} />
              </label>
              <p>{msg[8]} Bản demo chỉ lưu đánh giá và ẩn nội dung góp ý.</p>
              <button>Gửi phản hồi</button>
            </form>
          )}
        </>
      );
    }
    return <Landing resume={!!profile.version} />;
  }
  const home =
    !isAdmin && page !== "choose" && !(page === "results" && profile.version);
  return (
    <Layout
      admin={isAdmin}
      tools={
        home ? (
          <a className="btn" href={profile.version ? "#results" : "#choose"}>
            {profile.version ? "Kết quả" : "Tư vấn ngay"}
          </a>
        ) : !isAdmin && (profile.version || page === "choose") ? (
          <button
            className="light"
            onClick={() => {
              if (confirm(msg[7])) {
                sessionStorage.removeItem("profile");
                setProfile(blank);
                M([]);
                S([]);
                budget("");
                zone("");
                go("home");
              }
            }}
          >
            Kết thúc phiên
          </button>
        ) : null
      }
    >
      <div className={home ? "" : "wrap workflow"}>
        {notice && (
          <p role={notice === msg[15] ? "status" : "alert"}>{notice}</p>
        )}
        {isAdmin ? (
          <article>
            <h1>Quản trị</h1>
          </article>
        ) : (
          consult()
        )}
      </div>
    </Layout>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
