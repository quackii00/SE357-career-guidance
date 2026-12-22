import { useState } from "react";
import {
  EyeIcon,
  EyeSlashIcon,
  KeyIcon,
  CheckCircleIcon,
  CircleIcon,
  ShieldCheckIcon,
} from "@phosphor-icons/react";
import { auth } from "../services/service";
import msg from "../data/messages.json";
import "../styles/password.css";

const labels = {
  pwd: "Mật khẩu hiện tại",
  next: "Mật khẩu mới",
  repeat: "Nhập lại mật khẩu mới",
};
type Field = keyof typeof labels;
const keys = Object.keys(labels) as Field[];
export function PasswordForm({
  email,
  done,
}: {
  email: string;
  done: () => Promise<void>;
}) {
  const [values, set] = useState({ pwd: "", next: "", repeat: "" });
  const [visible, show] = useState({ pwd: false, next: false, repeat: false });
  const [touched, touch] = useState<Partial<Record<Field, boolean>>>({});
  const [error, report] = useState("");
  const [pending, wait] = useState(false);
  const { pwd, next, repeat } = values;
  const matches = !!repeat && next === repeat;
  const checks = [
    { text: "Ít nhất 12 ký tự", ok: [...next].length >= 12 },
    { text: "Khác mật khẩu hiện tại", ok: !!pwd && !!next && pwd !== next },
    { text: "Hai lần nhập mật khẩu mới trùng khớp", ok: matches },
  ];
  const issues = {
    pwd: pwd ? "" : "Nhập mật khẩu hiện tại.",
    next: !next
      ? "Nhập mật khẩu mới."
      : [...next].length < 12
        ? "Cần ít nhất 12 ký tự."
        : pwd === next
          ? "Chọn mật khẩu khác mật khẩu hiện tại."
          : "",
    repeat: !repeat
      ? "Nhập lại mật khẩu mới."
      : matches
        ? ""
        : "Mật khẩu nhập lại chưa khớp.",
  };
  return (
    <div className="password-page">
      <h1>Đổi mật khẩu</h1>
      <form
        className="password-panel"
        noValidate
        onSubmit={async (e) => {
          e.preventDefault();
          if (pending) return;
          touch({ pwd: true, next: true, repeat: true });
          const invalid = keys.find((k) => issues[k]);
          if (invalid) {
            document.getElementById("pass-" + invalid)?.focus();
            return;
          }
          wait(true);
          try {
            if (await auth.change(email, pwd, next)) await done();
            else report(msg[14]);
          } catch {
            report(msg[5]);
          } finally {
            wait(false);
          }
        }}
      >
        <div className="password-fields">
          {keys.map((k) => {
            const issue = touched[k] && issues[k];
            return (
              <div key={k}>
                <label htmlFor={"pass-" + k}>{labels[k]}</label>
                <div className="pass-wrap">
                  <input
                    name={k}
                    id={"pass-" + k}
                    required
                    autoComplete={
                      k === "pwd" ? "current-password" : "new-password"
                    }
                    value={values[k]}
                    type={visible[k] ? "text" : "password"}
                    disabled={pending}
                    aria-invalid={!!issue}
                    aria-describedby={issue ? "hint-" + k : undefined}
                    onChange={(e) => {
                      report("");
                      set({ ...values, [k]: e.target.value });
                    }}
                    onBlur={() => touch((t) => ({ ...t, [k]: true }))}
                  />
                  <button
                    type="button"
                    aria-label={
                      (visible[k] ? "Ẩn " : "Hiện ") + labels[k].toLowerCase()
                    }
                    onClick={() => show({ ...visible, [k]: !visible[k] })}
                  >
                    {visible[k] ? <EyeSlashIcon /> : <EyeIcon />}
                  </button>
                </div>
                {issue && (
                  <div className="field-error" id={"hint-" + k} role="alert">
                    {issue}
                  </div>
                )}
              </div>
            );
          })}
          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}
        </div>
        <aside>
          <h2>
            <ShieldCheckIcon size={26} />
            Yêu cầu mật khẩu
          </h2>
          <ul aria-live="polite">
            {checks.map(({ text, ok }) => (
              <li key={text} data-ok={ok}>
                {ok ? <CheckCircleIcon weight="fill" /> : <CircleIcon />}
                <span className="sr-only">{ok ? "Đạt" : "Chưa đạt"}</span>
                {text}
              </li>
            ))}
          </ul>
          <p>Sau khi đổi mật khẩu, bạn cần đăng nhập lại bằng mật khẩu mới.</p>
        </aside>
        <div className="pass-actions">
          <button disabled={pending}>
            <KeyIcon />
            {pending ? "Đang lưu…" : "Đổi mật khẩu"}
          </button>
          <a href="#admin/dashboard">Hủy</a>
        </div>
      </form>
    </div>
  );
}
