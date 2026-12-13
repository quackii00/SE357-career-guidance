import { useState } from "react";
import {
  CodeIcon,
  PaletteIcon,
  LeafIcon,
  CompassIcon,
  ArrowUpRightIcon,
} from "@phosphor-icons/react";
import { rank, seed } from "../services/service";
import "../styles/explore.css";
const demo = seed();
const samples = [
  { name: "Công nghệ", icon: CodeIcon, m: ["M0", "M1"], s: ["S0", "S1"] },
  { name: "Sáng tạo", icon: PaletteIcon, m: ["M3", "M4"], s: ["S2", "S3"] },
  { name: "Tự nhiên", icon: LeafIcon, m: ["M5", "M6"], s: ["S5", "S6"] },
];
export function Explore() {
  const [index, choose] = useState(0);
  const { m, s } = samples[index];
  const list = rank(demo, m, s).slice(0, 3);
  const [selected, select] = useState(0);
  const item = list[selected];
  return (
    <section className="lab card">
      <div className="lab-head">
        <span className="inline-flex items-center gap-2">
          <CompassIcon size={26} />
          Thử một hồ sơ
        </span>
        <span className="badge">Ví dụ</span>
      </div>
      <div className="lab-body">
        <div className="lab-tabs">
          {samples.map(({ name, icon: Icon }, i) => (
            <button
              key={name}
              aria-pressed={index === i}
              onClick={() => {
                choose(i);
                select(0);
              }}
            >
              <Icon />
              {name}
            </button>
          ))}
        </div>
        <p>
          {demo.subjects
            .filter((r) => m.includes(r.id))
            .map((r) => r.name)
            .join(", ")}{" "}
          ·{" "}
          {demo.hobbies
            .filter((r) => s.includes(r.id))
            .map((r) => r.name)
            .join(", ")}
        </p>
        <div aria-live="polite">
          {list.map(({ major, score }, i) => (
            <button
              className="lab-result"
              key={major.id}
              aria-pressed={selected === i}
              onClick={() => select(i)}
            >
              <span className="flex items-center gap-2">
                <span>{major.name}</span>
                <ArrowUpRightIcon size={16} />
                <b className="ml-auto">{+score.toFixed(2)}%</b>
              </span>
              <span className="meter">
                <span
                  style={{
                    width: score + "%",
                    background: [
                      "var(--color-sun)",
                      "var(--color-pink)",
                      "var(--color-blue)",
                    ][i],
                  }}
                />
              </span>
            </button>
          ))}
        </div>
        <div className="lab-note" aria-live="polite">
          <b>{item.major.jobs}</b>
          <div>{item.major.description}</div>
          <div>
            Khớp {item.x.length}/{m.length} môn và {item.y.length}/{s.length} sở
            thích
          </div>
        </div>
      </div>
    </section>
  );
}
