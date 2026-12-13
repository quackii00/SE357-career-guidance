import type { ReactNode } from "react";
import { CompassIcon, IconContext } from "@phosphor-icons/react";
import "../styles/style.css";
export function Layout({
  children,
  admin,
  tools,
}: {
  children: ReactNode;
  admin: boolean;
  tools?: ReactNode;
}) {
  return (
    <IconContext.Provider value={{ weight: "bold", size: 20 }}>
      <div aria-hidden="true" className="dots" />
      <header>
        <div className="wrap flex items-center gap-4 flex-wrap">
          <a
            href="#home"
            className="brand inline-flex items-center gap-3 mr-auto"
          >
            <i>
              <CompassIcon size={28} />
            </i>
            La Bàn
          </a>
          <span className="badge">{admin ? "Quản trị" : "Dữ liệu mẫu"}</span>
          <a className="ghost" href={admin ? "#home" : "#admin"}>
            {admin ? "Tư vấn" : "Quản trị"}
          </a>
          {tools}
        </div>
      </header>
      <main>{children}</main>
      {!admin && (
        <footer>
          <div className="wrap grid gap-5 md:grid-cols-4">
            <b>La Bàn / SRE-18</b>
            <a href="#home">Trang chủ</a>
            <a href="#choose">Chọn tiêu chí</a>
            <a href="#admin">Quản trị</a>
          </div>
          <p className="wrap">
            Thông tin mang tính tham khảo, vui lòng xem đề án tuyển sinh chính
            thức của từng trường.
          </p>
        </footer>
      )}
    </IconContext.Provider>
  );
}
