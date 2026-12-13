import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const reviewDir = fileURLToPath(new URL("../review", import.meta.url));
fs.mkdirSync(reviewDir, { recursive: true });
const reviewPath = (file) => path.join(reviewDir, file);
const browser = await chromium.launch({ channel: "msedge" });
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  p.setDefaultTimeout(15000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  const click = (t) =>
    p.getByText(t, { exact: true }).filter({ visible: true }).first().click();
  const shot = async (name) => {
    await p.waitForTimeout(250);
    await p.screenshot({ path: reviewPath(name + ".png"), fullPage: true });
  };
  await p.goto("http://127.0.0.1:5190/");
  await p.getByText("Bắt đầu tư vấn").waitFor();
  await p.evaluate(() => document.fonts.ready);
  const fit = async (name) => {
    for (const width of [360, 768, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + " overflow at " + width,
      );
    }
    await shot(name);
  };
  await fit("01-home");
  await p.screenshot({ path: reviewPath("hero.png") });
  await p.locator(".lab-tabs button").nth(1).click();
  await p.locator(".lab-result").nth(1).click();
  assert.equal(await p.locator(".lab-result[aria-pressed=true]").count(), 1);
  await p.setViewportSize({ width: 375, height: 844 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
  await shot("01-phone");
  await click("Bắt đầu tư vấn");
  await click("Xem gợi ý");
  await p.locator("[role=alert]").waitFor();
  await fit("criteria");
  await click("Toán");
  await click("Công nghệ");
  await p.setViewportSize({ width: 375, height: 844 });
  await shot("02-mobile");
  await p.reload();
  await p.locator(".chips button[aria-pressed=true]").first().waitFor();
  assert.equal(await p.locator(".chips button[aria-pressed=true]").count(), 2);
  await click("Xem gợi ý");
  await p.locator("summary").first().click();
  assert.equal(await p.locator("article").count(), 5);
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 375));
  await shot("03-results");
  await fit("results");
  await p.getByLabel("Học phí từ").fill("16");
  await p.reload();
  assert.equal(await p.getByLabel("Học phí từ").inputValue(), "16");
  await click("Sửa tiêu chí");
  await click("Tin học");
  await click("Hủy");
  await p.locator(".filters").waitFor();
  assert.equal(
    await p.evaluate(() => JSON.parse(sessionStorage.profile).m.length),
    1,
  );
  assert.equal(
    await p.evaluate(() => sessionStorage.getItem("consultDraft")),
    null,
  );
  await p.getByLabel("Học phí từ").fill("50");
  await p.getByLabel("Đến (triệu").fill("10");
  await p.getByText("Mức tối thiểu", { exact: false }).waitFor();
  await click("Bỏ lọc");
  assert.equal(await p.locator("textarea").count(), 0);
  await p.locator("[name=rating]").selectOption({ label: "Hữu ích" });
  await p
    .locator("textarea")
    .fill("Gợi ý rõ ràng. demo@example.test 0901234567");
  await click("Gửi phản hồi");
  await p.getByText("Phản hồi đã được ghi nhận.").waitFor();
  await p.setViewportSize({ width: 1440, height: 900 });
  await click("Quản trị");
  await p.locator("[name=email]").waitFor();
  await fit("login");
  await p.fill("[name=email]", "admin@example.test");
  await p.fill("[name=pwd]", "LaBanDemo2026!");
  await click("Đăng nhập");
  await p.getByRole("heading", { name: "Tổng quan" }).waitFor();
  await fit("04-admin");
  for (const [width, height] of [
    [1366, 768],
    [1024, 720],
    [768, 900],
    [360, 800],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => window.scrollTo(0, 0));
    const rect = await p.locator(".response-body").boundingBox();
    console.log(width, rect.y + rect.height);
    await p.screenshot({
      path: reviewPath("admin-" + width + ".png"),
      fullPage: true,
    });
    assert(rect.y + rect.height <= height, "dashboard below fold at " + width);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  }
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.getByLabel("Đến ngày").fill("2020-01-01");
  assert.equal(await p.locator(".vote-total b").textContent(), "0");
  await click("Đặt lại");
  assert.equal(await p.locator(".vote-total b").textContent(), "9");
  await click("Xem chi tiết");
  await fit("feedback");
  await p
    .getByText("Gợi ý rõ ràng. [đã ẩn] [đã ẩn]", { exact: true })
    .waitFor();
  const stored = await p.evaluate(() => sessionStorage.comments);
  assert(!/sessionId|demo@example|0901234567/.test(stored));
  assert.equal(await p.locator(".feedback-list li").count(), 9);
  assert.equal(await p.locator(".feedback-list li .badge").count(), 8);
  await p
    .locator(".feedback-filters select")
    .selectOption({ label: "Chưa hữu ích" });
  assert.equal(await p.locator(".feedback-list li").count(), 3);
  await p.getByLabel("Đến ngày").fill("2020-01-01");
  assert.equal(await p.locator(".feedback-list li").count(), 0);
  await click("Đặt lại");
  await click("Ngành học");
  await p.locator("table").waitFor();
  await fit("05-catalog");
  await click("Chương trình");
  await click("+ Thêm mới");
  const programForm = p.locator("form");
  for (const [label, value] of [
    ["Mã", "CT0"],
    ["Tên", "Kiểm tra khóa"],
    ["Năm", "2027"],
    ["Nguồn", "Nguồn mẫu"],
    ["Ngày kiểm tra", "2025-01-01"],
  ]) {
    await programForm.getByLabel(label, { exact: true }).fill(value);
  }
  await programForm.locator("select").nth(0).selectOption("7480201");
  await programForm.locator("select").nth(1).selectOption("T0");
  await click("Lưu");
  const rows = p
    .locator("tbody tr")
    .filter({ has: p.getByText("CT0", { exact: true }) });
  await rows.nth(1).waitFor();
  await rows.first().getByText("Sửa").click();
  await programForm.getByLabel("Năm", { exact: true }).fill("2026");
  await click("Lưu");
  await p.locator("[role=alert]").waitFor();
  await programForm.getByLabel("Năm", { exact: true }).fill("2028");
  await click("Lưu");
  await rows.nth(1).waitFor();
  assert.equal(await rows.count(), 2);
  assert.equal(await rows.filter({ hasText: "2028" }).count(), 1);
  assert.equal(await rows.nth(1).locator("td").nth(5).textContent(), "2026");
  await click("Môn học");
  await click("+ Thêm mới");
  await p.locator("form input").first().fill("M99");
  await p.locator("form input").last().fill("Mỹ thuật");
  await click("Lưu");
  await p.getByText("Mỹ thuật").waitFor();
  await p.locator("header").getByText("Tư vấn", { exact: true }).click();
  await click("Xem kết quả");
  await click("Chọn lại");
  await click("Kết thúc phiên");
  await p.getByText("Bắt đầu tư vấn").waitFor();
  assert.equal(await p.evaluate(() => sessionStorage.getItem("profile")), null);
  assert(
    await p.evaluate(
      () =>
        !["profile", "consultDraft", "consultFilters"].some((key) =>
          sessionStorage.getItem(key),
        ) && JSON.parse(sessionStorage.comments).length === 1,
    ),
  );
  await click("Quản trị");
  await click("Mật khẩu");
  await fit("password");
  await p.setViewportSize({ width: 360, height: 800 });
  await shot("password-mobile");
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.fill("[name=pwd]", "LaBanDemo2026!");
  await p.fill("[name=next]", "NewDemoOnly2026!");
  await p.fill("[name=repeat]", "NewDemoOnly2026");
  await p.locator(".pass-actions button").click();
  await p.getByText("Mật khẩu nhập lại chưa khớp.").waitFor();
  await p.fill("[name=repeat]", "NewDemoOnly2026!");
  await p.getByLabel("Hiện nhập lại mật khẩu mới").click();
  assert.equal(await p.getAttribute("[name=repeat]", "type"), "text");
  await p.locator(".pass-actions button").click();
  await p.waitForSelector("[name=email]");
  await p.fill("[name=email]", "admin@example.test");
  await p.fill("[name=pwd]", "NewDemoOnly2026!");
  await click("Đăng nhập");
  await p.waitForSelector(".overview");
  assert.deepEqual(errors, []);
  console.log("Browser checks OK");
} finally {
  await browser.close();
}
