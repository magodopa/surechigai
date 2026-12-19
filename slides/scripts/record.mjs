// mobile のモック画面を操作して画面を録画し、場面ごとに public/demo/*.mp4 に切り出す。
// Playwright の recordVideo は専用の ffmpeg が要るので、Chrome の画面キャストで集めたフレームを手元の ffmpeg で動画にする
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const APP_URL = process.env.APP_URL ?? "http://localhost:1420/";
const OUT_DIR = new URL("../public/demo/", import.meta.url).pathname;
const VIEWPORT = { width: 390, height: 844 };
const SCALE = 2;
const FPS = 30;

const tmp = mkdtempSync(join(tmpdir(), "slides-rec-"));
mkdirSync(OUT_DIR, { recursive: true });

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: VIEWPORT, deviceScaleFactor: SCALE });
const cdp = await page.context().newCDPSession(page);

const frames = [];
cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => {
  frames.push({ t: metadata.timestamp, data });
  cdp.send("Page.screencastFrameAck", { sessionId });
});
await cdp.send("Page.startScreencast", {
  format: "jpeg",
  quality: 92,
  maxWidth: VIEWPORT.width * SCALE,
  maxHeight: VIEWPORT.height * SCALE,
});

const scenes = [];
const now = () => Date.now() / 1000;
const begin = (name) => scenes.push({ name, start: now() });
const end = () => (scenes.at(-1).end = now());
const click = (name, exact = false) => page.getByRole("button", { name, exact }).click();
const pause = (ms) => page.waitForTimeout(ms);

await page.goto(APP_URL);
await click("はじめる");
await page.getByPlaceholder("ニックネーム").fill("ゆめ");
await page.locator(".px-button--primary").click();
await page.getByPlaceholder("すれちがった人へのあいさつ").fill("ゼミ帰りです");
await page.locator(".px-button--primary").click();
await page.locator(".onboard__choices button").first().click();
await page.locator(".px-button--primary").click();

begin("gate");
await pause(1500);
for (let i = 0; i < 2; i++) {
  await click("つぎの人");
  await pause(1800);
}
end();

begin("plaza");
await click("まとめて迎える");
await pause(8000);
end();

begin("cafe");
await click("あそぶ", true);
await click("すれちがい喫茶");
await pause(2000);
await click("キッチン", true);
await pause(800);
for (let i = 0; i < 3; i++) {
  await page.locator(".cafe-fridge__item:not([disabled])").first().click();
  await pause(700);
}
await click("つくる");
await pause(3500);
await click("営業する");
await pause(1000);
await page.locator(".cafe-button--primary").last().click();
await pause(7000);
end();

begin("library");
await click("あそぶ画面にもどる");
await click("書庫のさがしもの");
await pause(2500);
await click("書庫へ");
await pause(4500);
end();

await cdp.send("Page.stopScreencast");
await browser.close();

frames.sort((a, b) => a.t - b.t);
for (const { name, start, end: stop } of scenes) {
  const before = frames.findLast((f) => f.t <= start);
  const inside = frames.filter((f) => f.t > start && f.t < stop);
  const shots = [{ ...before, t: start }, ...inside];
  const lines = shots.map((f, i) => {
    const file = join(tmp, `${name}-${i}.jpg`);
    writeFileSync(file, Buffer.from(f.data, "base64"));
    const next = shots[i + 1]?.t ?? stop;
    return `file '${file}'\nduration ${(next - f.t).toFixed(4)}`;
  });
  const lastFile = join(tmp, `${name}-${shots.length - 1}.jpg`);
  const list = join(tmp, `${name}.txt`);
  writeFileSync(list, `${lines.join("\n")}\nfile '${lastFile}'\n`);
  execFileSync("ffmpeg", [
    "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list,
    "-vf", `fps=${FPS}`, "-an", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20",
    "-movflags", "+faststart", join(OUT_DIR, `${name}.mp4`),
  ]);
  console.log(`${name}: ${(stop - start).toFixed(1)}s, ${shots.length} frames`);
}
rmSync(tmp, { recursive: true, force: true });
