const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const client =
  url && key
    ? (await import("@supabase/supabase-js")).createClient(url, key)
    : null;
export type Row = Record<string, string>;
export type Catalog = Record<string, Row[]>;
export const active = (r: Row) => r.status === "Hoạt động";
export const today = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
export const base = {
  status: "Hoạt động",
  source: "SRE-18 (mẫu)",
  date: "2026-12-12",
};
const rows = (names: string, p: string) =>
  names.split("|").map((name, i) => ({ ...base, id: p + i, name }));
export function seed(): Catalog {
  const subjects = rows(
    "Toán|Tin học|Vật lý|Ngữ văn|Tiếng Anh|Sinh học|Hóa học|Địa lý|Lịch sử",
    "M",
  );
  const hobbies = rows(
    "Công nghệ|Phân tích|Sáng tạo|Giao tiếp|Kinh doanh|Chăm sóc|Thiên nhiên|Giảng dạy",
    "S",
  );
  const schools = rows(
    "Đại học Bình Minh|Đại học Hải Đăng|Đại học Sao Mai",
    "T",
  ).map((r, i) => ({
    ...r,
    region: ["Bắc", "Trung", "Nam"][i],
    address: ["Hà Nội", "Đà Nẵng", "TP.HCM"][i],
    web: "https://example.org",
  }));
  const majors: Row[] = [],
    programs: Row[] = [],
    links: Row[] = [];
  for (const line of [
    "7480201|Công nghệ thông tin|012|01|Phát triển ứng dụng|Lập trình viên",
    "7480101|Khoa học máy tính|01|01|Thiết kế thuật toán|Kỹ sư máy tính",
    "7480103|Kỹ thuật phần mềm|014|02|Thiết kế và kiểm thử phần mềm|Kỹ sư phần mềm",
    "7460108|Khoa học dữ liệu|01|1|Mô hình hóa dữ liệu|Chuyên viên dữ liệu",
    "7520201|Kỹ thuật điện|02|0|Thiết kế lưới điện|Kỹ sư điện",
    "7520103|Kỹ thuật cơ khí|02|02|Chế tạo máy|Kỹ sư cơ khí",
    "7340101|Quản trị kinh doanh|04|34|Điều hành doanh nghiệp|Quản lý vận hành",
    "7340115|Marketing|34|234|Nghiên cứu thị trường|Chuyên viên tiếp thị",
    "7340301|Kế toán|01|14|Quản lý sổ sách|Kế toán viên",
    "7340201|Tài chính ngân hàng|04|14|Phân tích tài chính|Chuyên viên tín dụng",
    "7220201|Ngôn ngữ Anh|34|37|Ngôn ngữ và văn hóa|Biên dịch viên",
    "7320101|Báo chí|38|23|Thu thập và biên tập tin|Phóng viên",
    "7210403|Thiết kế đồ họa|13|2|Truyền thông thị giác|Nhà thiết kế",
    "7140202|Giáo dục tiểu học|03|57|Dạy học ở bậc tiểu học|Giáo viên",
    "7720101|Y khoa|56|15|Chẩn đoán và điều trị|Bác sĩ",
    "7720201|Dược học|056|15|Nghiên cứu dược phẩm|Dược sĩ",
    "7420201|Công nghệ sinh học|56|06|Ứng dụng sinh học|Kỹ thuật viên",
    "7440301|Khoa học môi trường|567|16|Quan trắc môi trường|Chuyên viên môi trường",
    "7810103|Quản trị dịch vụ du lịch và lữ hành|478|36|Tổ chức chuyến đi|Điều hành tour",
    "7380101|Luật|38|13|Nghiên cứu pháp luật|Chuyên viên pháp lý",
  ]) {
    let [id, name, m, h, description, jobs] = line.split("|"),
      i = majors.length;
    majors.push({ ...base, id, name, description, jobs });
    for (let criterion of [...m]
      .map((x) => "M" + x)
      .concat([...h].map((x) => "S" + x)))
      links.push({
        ...base,
        id: "L" + links.length,
        major: id,
        criterion,
        reason: description,
      });
    programs.push({
      ...base,
      id: "CT" + i,
      name: "Chuẩn " + name,
      major: id,
      school: "T" + (i % 3),
      year: "2026",
      fee: String(16 + i),
      method: "Điểm thi THPT",
      combo: "Chưa có thông tin",
    });
  }
  return { majors, schools, programs, subjects, hobbies, links };
}
export function matched(db: Catalog, id: string, group: string) {
  return db[group].filter(
    (r) =>
      active(r) &&
      db.links.some((l) => active(l) && l.major === id && l.criterion === r.id),
  );
}
export function rank(
  db: Catalog,
  m: string[],
  s: string[],
  region = "",
  fee = "",
  minimum = "",
) {
  if (!m.length || !s.length) return [];
  return db.majors
    .filter(active)
    .flatMap((major) => {
      const a = matched(db, major.id, "subjects"),
        b = matched(db, major.id, "hobbies");
      if (!a.length || !b.length) return [];
      const x = a.filter((r) => m.includes(r.id)),
        y = b.filter((r) => s.includes(r.id));
      const score =
        (50 * (x.length * s.length + y.length * m.length)) /
        (m.length * s.length);
      const programs = db.programs.filter(
        (p) =>
          active(p) &&
          p.major === major.id &&
          db.schools.some(
            (t) =>
              active(t) &&
              t.id === p.school &&
              (!region || region === t.region),
          ) &&
          (!fee || (p.fee && +p.fee <= +fee)) &&
          (!minimum || (p.fee && +p.fee >= +minimum)),
      );
      return score >= 50 && (!(region || fee || minimum) || programs.length)
        ? [{ major, x, y, score, programs }]
        : [];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.x.length - a.x.length ||
        a.major.id.localeCompare(b.major.id),
    )
    .slice(0, 5);
}
export function createAuth(clientOverride: typeof client) {
  const client = clientOverride;
  return {
    async current(): Promise<string | null> {
      if (!client) return null;
      const { data, error } = await client.rpc("get_admin_context");
      if (error) return null;
      if (
        data?.is_admin !== true ||
        typeof data.user_id !== "string" ||
        typeof data.email !== "string"
      )
        return null;
      return data.email;
    },
    async login(email: string, password: string) {
      if (client) {
        const { error } = await client.auth.signInWithPassword({
          email,
          password,
        });
        if (error) return false;
        if (!(await this.current())) {
          await this.logout();
          return false;
        }
        return true;
      }
      return (
        email === "admin@example.test" &&
        (await digest(password)) ===
          (sessionStorage.demoHash || (await digest("LaBanDemo2026!")))
      );
    },
    async change(email: string, old: string, next: string) {
      if (!old || [...next].length < 12 || old === next) return false;
      if (client) {
        if (!(await this.current())) return false;
        return !(
          await client.auth.updateUser({
            password: next,
            current_password: old,
          })
        ).error;
      }
      if (!(await this.login(email, old))) return false;
      sessionStorage.demoHash = await digest(next);
      return true;
    },
    async logout() {
      if (!client) return;
      const { error } = await client.auth.signOut({ scope: "global" });
      if (error) throw error;
    },
  };
}
export const auth = createAuth(client);
async function digest(v: string) {
  return String(
    new Uint8Array(
      await crypto.subtle.digest("SHA-256", new TextEncoder().encode(v)),
    ),
  );
}
export function programKey(p: Row) {
  return JSON.stringify([
    p.school,
    p.major,
    p.id.trim().toLowerCase(),
    Number(p.year),
  ]);
}
