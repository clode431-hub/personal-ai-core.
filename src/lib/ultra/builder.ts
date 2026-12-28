export type BuildKind = "game" | "app";
export type BuildTarget = "web" | "ios" | "android" | "windows";

export function wantsBuild(text: string): boolean {
  return /(создай|сделай|напиши).{0,40}(игр|app|приложен)/i.test(text);
}

export function buildTarget(text: string): BuildTarget {
  if (/ios|iphone|айфон/i.test(text)) return "ios";
  if (/android|андроид/i.test(text)) return "android";
  if (/windows|виндовс/i.test(text)) return "windows";
  return "web";
}

export function buildKind(text: string): BuildKind {
  return /игр/i.test(text) ? "game" : "app";
}

function gameHtml(title: string): string {
  return `<!DOCTYPE html>
<meta charset="utf-8">
<title>${title}</title>
<canvas id="c" width="360" height="640" style="background:#111;display:block;margin:auto"></canvas>
<script>
const c = document.getElementById("c");
const g = c.getContext("2d");
let y = 80, v = 0, score = 0;
const walls = [{ x: 360, gap: 220 }];
function frame() {
  v += 0.35; y += v;
  walls.forEach((w) => { w.x -= 2; });
  if (walls[0].x < -40) { walls.shift(); score += 1; }
  if (walls[walls.length - 1].x < 180) walls.push({ x: 360, gap: 120 + Math.random() * 280 });
  g.fillStyle = "#111"; g.fillRect(0, 0, 360, 640);
  g.fillStyle = "#6cf"; g.beginPath(); g.arc(80, y, 12, 0, 7); g.fill();
  g.fillStyle = "#3a3";
  for (const w of walls) {
    g.fillRect(w.x, 0, 40, w.gap - 70);
    g.fillRect(w.x, w.gap + 70, 40, 640);
  }
  g.fillStyle = "#fff"; g.fillText(String(score), 16, 24);
  if (y < 0 || y > 640) return;
  requestAnimationFrame(frame);
}
c.onclick = () => { v = -6; };
frame();
</script>`;
}

function appHtml(title: string): string {
  return `<!DOCTYPE html>
<meta charset="utf-8">
<title>${title}</title>
<body style="font:16px sans-serif;background:#111;color:#eee;margin:24px">
<h1>${title}</h1>
<input id="t" placeholder="Задача" style="padding:8px">
<button onclick="add()">Добавить</button>
<ul id="list"></ul>
<script>
const items = [];
function add() {
  const value = document.getElementById("t").value.trim();
  if (!value) return;
  items.push(value);
  document.getElementById("t").value = "";
  document.getElementById("list").innerHTML = items.map((item) => "<li>" + item + "</li>").join("");
}
</script>`;
}

function nativeNote(target: BuildTarget): string {
  if (target === "ios") {
    return "Это заготовка. В App Store её не положить: нужен Mac, Xcode, аккаунт Apple и подпись.";
  }
  if (target === "android") {
    return "Это заготовка. В Google Play её не положить: нужен Android Studio, подпись и аккаунт разработчика.";
  }
  if (target === "windows") {
    return "Это заготовка приложения, не Windows. Систему не собрать. Окно можно открыть в браузере или упаковать в Electron.";
  }
  return "Открой файл в браузере — он уже работает.";
}

export function buildStarter(text: string): string {
  const kind = buildKind(text);
  const target = buildTarget(text);
  const title = kind === "game" ? "Игра" : "Приложение";
  const code = kind === "game" ? gameHtml(title) : appHtml(title);
  return nativeNote(target) + "\n\n```html\n" + code + "\n```";
}
