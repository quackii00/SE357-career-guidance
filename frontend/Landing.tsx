import {
  ArrowRightIcon,
  BooksIcon,
  HeartIcon,
  ChartBarIcon,
  SlidersHorizontalIcon,
  GraduationCapIcon,
  ChatTextIcon,
  CodeIcon,
  CalculatorIcon,
  PaintBrushIcon,
  FlaskIcon,
  MegaphoneIcon,
} from "@phosphor-icons/react";
import "./landing.css";
const features = [
  [
    BooksIcon,
    "Môn học thế mạnh",
    "Chọn những môn bạn học tốt hoặc muốn tìm hiểu sâu hơn.",
  ],
  [
    HeartIcon,
    "Điều bạn yêu thích",
    "Từ sáng tạo đến phân tích, bạn có thể chọn nhiều sở thích.",
  ],
  [
    ChartBarIcon,
    "Điểm phù hợp",
    "Xem từng ngành khớp với những lựa chọn nào của bạn.",
  ],
  [
    SlidersHorizontalIcon,
    "Bộ lọc chương trình",
    "Thu hẹp gợi ý theo khu vực và mức học phí mong muốn.",
  ],
  [
    GraduationCapIcon,
    "Thông tin tuyển sinh",
    "Xem trường, tổ hợp và phương thức xét tuyển theo năm.",
  ],
  [
    ChatTextIcon,
    "Phản hồi",
    "Cho biết gợi ý có hữu ích với bạn sau khi xem kết quả.",
  ],
] as const;
export function Landing({ resume = false }: { resume?: boolean }) {
  const target = resume ? "#results" : "#choose";
  return (
    <>
      <section className="wrap hero grid items-center gap-12 md:grid-cols-2">
        <div>
          <span className="sticker">Hướng nghiệp THPT</span>
          <h1>
            <span>
              Tìm ngành học
              <br />
              từ điều bạn
              <br />
              yêu thích.
            </span>
          </h1>
          <p>
            Chọn môn học thế mạnh và sở thích để khám phá những ngành đại học
            phù hợp với bạn.
          </p>
          <div className="flex flex-wrap gap-4">
            <a className="btn" href={target}>
              {resume ? "Xem kết quả" : "Bắt đầu tư vấn"} <ArrowRightIcon />
            </a>
            <button
              className="light"
              onClick={() =>
                document.getElementById("features")?.scrollIntoView()
              }
            >
              Cách hoạt động
            </button>
          </div>
          <p style={{ fontSize: 14 }}>
            Không cần tài khoản. Lựa chọn chỉ lưu trong tab này đến khi bạn kết
            thúc phiên. Gợi ý không dự đoán khả năng trúng tuyển.
          </p>
        </div>
        <div className="min-w-0">
          <article className="chart">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2>Mức độ phù hợp</h2>
              <span className="badge">Ví dụ</span>
            </div>
            <p>Toán, Tin học · Công nghệ, Phân tích</p>
            {[
              ["Khoa học máy tính", 100, "sun"],
              ["Khoa học dữ liệu", 75, "pink"],
              ["Kỹ thuật điện", 50, "blue"],
            ].map(([name, n, c]) => (
              <div key={name}>
                <div className="flex justify-between gap-2 mt-4 mb-1 font-bold">
                  {name}
                  <b>{n}%</b>
                </div>
                <div className="bar">
                  <div
                    style={{
                      width: n + "%",
                      background: "var(--color-" + c + ")",
                    }}
                  />
                </div>
              </div>
            ))}
          </article>
          <div className="pair grid grid-cols-2 gap-5 mt-5">
            <article>
              <strong>50%</strong>Môn học
            </article>
            <article>
              <strong>50%</strong>Sở thích
            </article>
          </div>
        </div>
      </section>
      <div className="strip">
        <div className="wrap flex flex-wrap justify-between gap-5">
          {(
            [
              [CodeIcon, "Công nghệ"],
              [CalculatorIcon, "Kinh tế"],
              [PaintBrushIcon, "Thiết kế"],
              [FlaskIcon, "Khoa học"],
              [MegaphoneIcon, "Truyền thông"],
            ] as const
          ).map(([Icon, t]) => (
            <b className="flex items-center gap-2" key={t}>
              <Icon size={26} />
              {t}
            </b>
          ))}
        </div>
      </div>
      <section className="band" id="features">
        <div className="wrap">
          <h2>Từ sở thích đến ngành học</h2>
          <div className="tiles grid gap-6 md:grid-cols-3">
            {features.map(([Icon, title, desc]) => (
              <article key={title}>
                <i>
                  <Icon />
                </i>
                <h3>{title}</h3>
                <p>{desc}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      <section className="wrap stats grid gap-5 grid-cols-2 md:grid-cols-4">
        {[
          ["20", "Ngành mẫu ban đầu"],
          ["2", "Nhóm tiêu chí"],
          ["50%", "Ngưỡng gợi ý"],
          ["5", "Gợi ý tối đa"],
        ].map(([n, t]) => (
          <article key={t}>
            <strong>{n}</strong>
            {t}
          </article>
        ))}
      </section>
      <section className="band">
        <div className="wrap">
          <h2>Câu hỏi thường gặp</h2>
          {[
            [
              "Có cần tài khoản không?",
              "Bạn có thể tư vấn ngay. Chỉ quản trị viên cần đăng nhập.",
            ],
            [
              "Điểm phù hợp có phải xác suất trúng tuyển?",
              "Không. Điểm này đo mức trùng khớp của môn học và sở thích với từng ngành.",
            ],
            [
              "Làm sao để bắt đầu lại?",
              "Chọn Kết thúc phiên để xóa lựa chọn và kết quả hiện tại.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>{q}</summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <section className="wrap cta text-center">
        <h2>Bạn thích học môn gì?</h2>
        <a className="btn" href="#choose">
          Chọn môn học <ArrowRightIcon />
        </a>
      </section>
    </>
  );
}
