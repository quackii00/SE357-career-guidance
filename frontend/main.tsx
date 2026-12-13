import { Landing } from "./Landing";
import { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { Layout } from "./Layout";
function App() {
  const [route, setRoute] = useState(location.hash);
  useEffect(() => {
    const update = () => setRoute(location.hash);
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);
  const admin = route.startsWith("#admin");
  if (!admin && route !== "#choose")
    return (
      <Layout
        admin={false}
        tools={
          <a className="btn" href="#choose">
            Tư vấn ngay
          </a>
        }
      >
        <Landing />
      </Layout>
    );
  return (
    <Layout admin={admin}>
      <div className="wrap">
        <article>
          <h1>
            {admin
              ? "Quản trị"
              : route === "#choose"
                ? "Tiêu chí"
                : "Tư vấn chọn ngành"}
          </h1>
          <a className="btn" href={admin ? "#home" : "#choose"}>
            {admin ? "Trang chủ" : "Chọn tiêu chí"}
          </a>
        </article>
      </div>
    </Layout>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
