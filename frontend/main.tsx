import "./guide.css";
import {
  CompassIcon,
  GraduationCapIcon,
  SlidersIcon,
  CheckCircleIcon,
  ChartBarIcon,
  BookBookmarkIcon,
} from "@phosphor-icons/react";
import { CatalogEditor } from "./CatalogEditor";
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
import "./admin.css";
import {
  seed,
  rank,
  active,
  matched,
  auth,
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
const blank = {
  sessionId: "",
  m: [] as string[],
  s: [] as string[],
  version: 0,
  sent: false,
};
function App() {
  const [page, setPage] = useState(location.hash.slice(1) || "home");
  const [db, setDb] = useState<Catalog>(() => get("catalog", seed()));
  const [version, setVersion] = useState(Number(sessionStorage.version || 1));
  const [profile, setProfile] = useState<typeof blank>(() => ({
    ...blank,
    ...get("profile", blank),
  }));
  const [admin, setAdmin] = useState(""),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  const [feedback, setFeedback] = useState<Row[]>(() =>
    get("comments", []).filter(
      (r: Row) => Date.now() - Number(r.time) < 90 * 86400000,
    ),
  );
  useEffect(() => {
    put("comments", feedback);
  }, [feedback]);
  const [review, setReview] = useState("");
  const [minimum, setMinimum] = useState("");
  const [region, zone] = useState(""),
    [fee, budget] = useState("");
  const [from, start] = useState(""),
    [to, end] = useState(""),
    [rating, rate] = useState("");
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
      setReview("");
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
    if (admin) {
      const id = setTimeout(() => {
        setAdmin("");
        say(msg[10]);
        void auth.logout();
      }, 1800000);
      return () => clearTimeout(id);
    }
  }, [admin]);
  useEffect(() => {
    if (page === "choose") {
      if (!profile.sessionId)
        save({ ...profile, sessionId: crypto.randomUUID() });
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
  const results = rank(db, profile.m, profile.s, region, fee, minimum);
  const logout = async () => {
    setAdmin("");
    go("admin");
    await auth.logout();
  };
  const dateFilter = (
    <div className="row">
      <label>
        Từ ngày
        <input
          type="date"
          max={to || today()}
          value={from}
          onChange={(e) => start(e.target.value)}
        />
      </label>
      <label>
        Đến ngày
        <input
          type="date"
          min={from}
          max={today()}
          value={to}
          onChange={(e) => end(e.target.value)}
        />
      </label>
    </div>
  );
  const period = feedback.filter(
    (r) =>
      (!from || r.day >= from) &&
      (!to || r.day <= to) &&
      Date.now() - Number(r.time) < 90 * 86400000,
  );
  const complete = (r: Row) =>
    matched(db, r.id, "subjects").length && matched(db, r.id, "hobbies").length;
  const majors = db.majors.filter(active),
    missing = majors.filter((r) => !complete(r));
  function credentials(login: boolean) {
    return (
      <form
        className="card narrow"
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget),
            v = (k: string) => String(f.get(k)),
            email = v("email"),
            pwd = v("pwd"),
            next = v("next");
          wait(true);
          say("");
          try {
            if (login) {
              if (await auth.login(email, pwd)) {
                setAdmin(email);
                go("admin/dashboard");
              } else say(msg[9]);
            } else if (
              next !== v("repeat") ||
              next === pwd ||
              next.length < 12 ||
              !(await auth.change(admin, pwd, next))
            )
              say(msg[14]);
            else {
              await logout();
              alert("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
            }
          } catch {
            say(msg[5]);
          } finally {
            wait(false);
          }
        }}
      >
        <ShieldCheck />
        <h2>{login ? "Đăng nhập quản trị" : "Đổi mật khẩu"}</h2>
        {login && (
          <label>
            Email
            <input name="email" type="email" required />
          </label>
        )}
        <label>
          Mật khẩu hiện tại
          <input type="password" name="pwd" required />
        </label>
        {!login && (
          <>
            <label>
              Mật khẩu mới (ít nhất 12 ký tự)
              <input type="password" name="next" required />
            </label>
            <label>
              Nhập lại mật khẩu
              <input type="password" name="repeat" required />
            </label>
          </>
        )}
        <button disabled={busy}>
          {busy ? "Đang xử lý…" : login ? "Đăng nhập" : "Đổi mật khẩu"}
        </button>
        {login && !client && <p>Demo · admin@example.test / LaBanDemo2026!</p>}
      </form>
    );
  }

  function panel() {
    if (!admin)
      return (
        <div className="signin">
          <div>
            <span className="sticker">Dành cho quản trị viên</span>
            <h1>Quản lý dữ liệu tư vấn</h1>
            <ul>
              <li>Cập nhật ngành và trường</li>
              <li>Kiểm tra ánh xạ tiêu chí</li>
              <li>Theo dõi phản hồi</li>
            </ul>
            <article>
              Chỉ dùng tài khoản được cấp. Học sinh có thể{" "}
              <a href="#choose">bắt đầu tư vấn</a> ngay.
            </article>
          </div>
          {credentials(true)}
        </div>
      );
    const list = period.filter((r) => !rating || rating === r.rating);
    return (
      <div className="admin-shell">
        {" "}
        <nav>
          {Object.entries({
            dashboard: ["Tổng quan"],
            ...groups,
            feedback: ["Phản hồi"],
            password: ["Mật khẩu"],
          }).map(([k, [name]]) => (
            <a
              key={k}
              className={tab === k ? "current" : ""}
              href={"#admin/" + k}
            >
              {name}
            </a>
          ))}
          <button onClick={logout}>Đăng xuất</button>
        </nav>
        <div className="min-w-0">
          <small>Dữ liệu mẫu v{version}</small>
          {!!missing.length && (
            <p role="alert">
              {msg[12]} {missing.map((r) => r.name).join(", ")}
            </p>
          )}
          {Object.hasOwn(groups, tab) ? (
            <CatalogEditor
              key={tab}
              tab={tab}
              db={db}
              say={say}
              onSave={(next) => {
                put("catalog", next);
                setDb(next);
                setVersion(version + 1);
                put("version", version + 1);
              }}
            />
          ) : tab === "password" ? (
            credentials(false)
          ) : tab === "feedback" ? (
            <>
              <h1>Phản hồi</h1>
              {dateFilter}
              <select
                aria-label="Đánh giá"
                value={rating}
                onChange={(e) => rate(e.target.value)}
              >
                <option value="">Mọi đánh giá</option>
                <option>Hữu ích</option>
                <option>Chưa hữu ích</option>
              </select>
              {list.length ? (
                list.map((r) => (
                  <article key={r.time}>
                    <b>{r.rating}</b> ·{" "}
                    {new Date(+r.time).toLocaleString("vi-VN")}
                    <p>
                      {r.note
                        ? "Đã ẩn góp ý để bảo vệ thông tin cá nhân"
                        : "Không có góp ý"}
                    </p>
                  </article>
                ))
              ) : (
                <p>{msg[13]}</p>
              )}
            </>
          ) : (
            <>
              <span className="sticker">Quản trị</span>
              <h1>Tổng quan</h1>
              {dateFilter}
              <div className="grid">
                {Object.entries({
                  "Ngành hoạt động": majors.length,
                  "Trường hoạt động": db.schools.filter(active).length,
                  "Đủ ánh xạ": majors.length - missing.length,
                  "Thiếu ánh xạ": missing.length,
                  "Phản hồi": period.length,
                  "Tỷ lệ hữu ích": period.length
                    ? (
                        (100 *
                          period.filter((r) => r.rating === "Hữu ích").length) /
                        period.length
                      ).toFixed(1) + "%"
                    : "Chưa có dữ liệu",
                }).map(([label, n]) => (
                  <article className="kpi" key={label}>
                    {label}
                    <h2>{n}</h2>
                  </article>
                ))}
              </div>
              <div className="insights">
                {[
                  [
                    "Ngành đủ ánh xạ",
                    majors.length - missing.length,
                    majors.length,
                  ],
                  [
                    "Phản hồi hữu ích",
                    period.filter((r) => r.rating === "Hữu ích").length,
                    period.length,
                  ],
                ].map(([name, n, total]) => (
                  <section key={name} className="card">
                    <h2>
                      <ChartBarIcon />
                      {name}
                    </h2>
                    {total ? (
                      <>
                        <b>
                          {n} / {total}
                        </b>
                        <div className="meter">
                          <span
                            style={{
                              width: (100 * Number(n)) / Number(total) + "%",
                              background: "var(--color-blue)",
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <p>{msg[13]}</p>
                    )}
                  </section>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }
  function consult() {
    if (page === "choose")
      return (
        <>
          <span className="sticker">01 / 02 · Chọn tiêu chí</span>
          <h1>Điều gì khiến bạn hứng thú?</h1>
          <p>Chọn ít nhất một mục trong mỗi nhóm. Bạn có thể chọn nhiều mục.</p>
          <div className="guide-layout">
            <div>
              <section className="card criteria">
                <h2>
                  <i>
                    <BookOpen />
                  </i>
                  Môn học thế mạnh
                </h2>
                {pick("subjects", m, M)}
              </section>
              <section className="card criteria">
                <h2>
                  <i>
                    <Heart />
                  </i>
                  Sở thích
                </h2>
                {pick("hobbies", s, S)}
              </section>
            </div>
            <aside className="card guide-summary">
              <h2>
                <CompassIcon size={30} />
                Hồ sơ của bạn
              </h2>
              <div aria-live="polite">
                {[
                  ["Môn học", m, "subjects"],
                  ["Sở thích", s, "hobbies"],
                ].map(([name, ids, group]) => (
                  <div key={String(name)} className="summary-part">
                    <b>
                      {String(name)} ({ids.length})
                    </b>
                    <p>
                      {db[String(group)]
                        .filter((r) => ids.includes(r.id))
                        .map((r) => r.name)
                        .join(", ") || "Chưa chọn"}
                    </p>
                  </div>
                ))}
                <div className="flex gap-2 my-4">
                  {[m, s].map((ids, i) => (
                    <div
                      className="segment"
                      data-ready={!!ids.length}
                      key={i}
                    />
                  ))}
                </div>
                <p>
                  {m.length && s.length
                    ? "Đã đủ tiêu chí để xem gợi ý."
                    : "Mỗi nhóm đóng góp 50% điểm phù hợp."}
                </p>
              </div>
              <div className="flex gap-5 items-center flex-wrap">
                <button
                  onClick={() => {
                    if (!m.length || !s.length) return say(msg[2]);
                    save({
                      ...profile,
                      sessionId: profile.sessionId || crypto.randomUUID(),
                      m,
                      s,
                      version,
                    });
                    zone("");
                    budget("");
                    setMinimum("");
                    go("results");
                  }}
                >
                  Xem gợi ý <ArrowRight />
                </button>{" "}
                <a href={profile.version ? "#results" : "#home"}>Hủy</a>
              </div>
              <p className="text-sm">
                Bạn không cần đăng nhập. Kết thúc phiên sẽ xóa lựa chọn và kết
                quả trong tab này.
              </p>
            </aside>
          </div>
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
          <span className="sticker">02 / 02 · Kết quả tư vấn</span>
          <h1>Ngành phù hợp với bạn</h1>
          <p>
            Môn học và sở thích đóng góp mỗi nhóm 50%. Hiển thị tối đa 5 ngành
            đạt từ 50%. Điểm này không phải xác suất trúng tuyển.
          </p>
          <div className="guide-layout result-layout">
            <aside className="card filters">
              <h2>
                <SlidersIcon />
                Lọc chương trình
              </h2>{" "}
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
                Học phí từ (triệu đồng/năm)
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={minimum}
                  onChange={(e) =>
                    setMinimum(+e.target.value < 0 ? "" : e.target.value)
                  }
                />
              </label>
              <label>
                Đến (triệu đồng/năm)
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
                  setMinimum("");
                }}
              >
                Bỏ lọc
              </button>
              <a href="#choose">Sửa tiêu chí</a>
            </aside>
            <div className="result-list">
              {fee && +minimum > +fee ? (
                <p role="alert">
                  Mức tối thiểu phải nhỏ hơn hoặc bằng mức tối đa.
                </p>
              ) : (
                !results.length && <p>{msg[4]}</p>
              )}
              {results.map(({ major: r, x, y, score, programs }, i) => (
                <article className="major" key={r.id}>
                  <strong>{score.toFixed(2)}%</strong>
                  <small className="badge">
                    #{i + 1} / {r.id}
                  </small>
                  <h2>{r.name}</h2>
                  <div className="meter">
                    <span
                      style={{
                        width: score + "%",
                        background: "var(--color-blue)",
                      }}
                    />
                  </div>
                  <div className="reasons">
                    <div>
                      <b>
                        <BookBookmarkIcon /> Môn khớp ({x.length}/
                        {profile.m.length})
                      </b>
                      {x.map((v) => v.name).join(", ") || "Không có"}
                    </div>
                    <div>
                      <b>
                        <Heart /> Sở thích khớp ({y.length}/{profile.s.length})
                      </b>
                      {y.map((v) => v.name).join(", ") || "Không có"}
                    </div>
                  </div>
                  <details>
                    <summary>
                      Xem ngành và chương trình ({programs.length})
                    </summary>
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
            </div>
          </div>
          {profile.sent ? (
            <p role="status">
              <CheckCircleIcon />
              {msg[6]}
            </p>
          ) : (
            <form
              className="card"
              onSubmit={(e) => {
                e.preventDefault();
                if (
                  get("profile", blank).sent ||
                  feedback.some((row) => row.sessionId === profile.sessionId)
                )
                  return say(msg[8]);
                const data = new FormData(e.currentTarget),
                  items = [
                    {
                      day: today(),
                      sessionId: profile.sessionId,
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
                <select
                  name="rating"
                  required
                  value={review}
                  onChange={(e) => setReview(e.target.value)}
                >
                  <option value="">Chọn đánh giá</option>
                  <option>Hữu ích</option>
                  <option>Chưa hữu ích</option>
                </select>
              </label>
              {review && (
                <label>
                  Góp ý tùy chọn · Không nhập thông tin cá nhân
                  <textarea name="note" maxLength={500} />
                </label>
              )}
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
                setMinimum("");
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
        {isAdmin ? panel() : consult()}
      </div>
    </Layout>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
