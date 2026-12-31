const celebrate_new_year_countdown=(()=>{// Generated from Q.2027.NEW_YEAR_CELEBRATION@V0001 (GENERAL contract, operation
// celebrate_new_year_countdown) per CODE_GENERATION@V0001. The contract is the
// sole semantic authority; this code is its pure function.

                              
                     
                      
 

                                                   
                       
                                 
 

                                                    
                                                                  
                                                                                     
                       
                               
                               
                                
 

class StableError extends Error {
  code        ;
  constructor(code        , message        ) {
    super(message);
    this.code = code;
  }
}

const TIME_ZONE = "America/New_York";
// Target moment as a New York wall-clock reading: 2027-01-01 00:00:00.
const TARGET_WALL_MS = Date.UTC(2027, 0, 1, 0, 0, 0);
const FIRST_DAY_WALL_MS = Date.UTC(2027, 0, 1, 0, 0, 0);

function newYorkWallMs(instant      )         {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(instant);
  const get = (type        ) => Number(parts.find((p) => p.type === type)?.value);
  return Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
}

async function celebrate_new_year_countdown(
  request                                  ,
)                                             {
  const instant = new Date(request?.current_time ?? "");
  if (Number.isNaN(instant.getTime())) {
    throw new StableError("CURRENT_TIME_UNAVAILABLE", "The current time could not be determined; the countdown refuses and never guesses a time.");
  }
  const wallMs = newYorkWallMs(instant);
  const reviewEntries = request.review_entries ?? [];
  if (wallMs < TARGET_WALL_MS) {
    const remainingMs = TARGET_WALL_MS - wallMs;
    const totalSeconds = Math.floor(remainingMs / 1000);
    return {
      countdown_state: "BEFORE_TARGET",
      remaining_time: {
        days: Math.floor(totalSeconds / 86400),
        hours: Math.floor((totalSeconds % 86400) / 3600),
        minutes: Math.floor((totalSeconds % 3600) / 60),
        seconds: totalSeconds % 60,
      },
      fireworks_triggered: false,
      review_entries: reviewEntries,
    };
  }
  const dayOf2027 = Math.floor((wallMs - FIRST_DAY_WALL_MS) / 86400000) + 1;
  const atTarget = wallMs - TARGET_WALL_MS < 1000;
  return {
    countdown_state: atTarget ? "AT_TARGET" : "AFTER_TARGET",
    day_of_2027: dayOf2027,
    celebration_message: "Happy New Year 2027",
    fireworks_triggered: true,
    review_entries: reviewEntries,
  };
}
;return celebrate_new_year_countdown})();
const keep_new_year_wishes_and_greetings=(()=>{// Generated from Q.2027.NEW_YEAR_CELEBRATION@V0001 (GENERAL contract, operation
// keep_new_year_wishes_and_greetings) per CODE_GENERATION@V0001. The contract is
// the sole semantic authority; this code is its pure function.

                                                                                      
                                            

                             
                           
               
                      
                    
                         
                   
 

                                 
                           
                   
                       
                        
                      
 

                                                     

                              
                                                                                    
                                                                               
                                                                                     
                       
                          
 

                               
                           
                         
                            
                      
 

class StableError extends Error {
  code        ;
  constructor(code        , message        ) {
    super(message);
    this.code = code;
  }
}

function requireText(value                    , person                    )       {
  if (!value || value.trim() === "") {
    throw new StableError("RECORD_TEXT_EMPTY", "A wish or greeting with an empty text is refused and not kept.");
  }
  if (!person || person.trim() === "") {
    throw new StableError("RECORD_PERSON_MISSING", "A wish or greeting without the name of its person is refused and not kept.");
  }
}

async function keep_new_year_wishes_and_greetings(
  request             ,
  store               = [],
)                        {
  const nextStore = [...store];
  switch (request.action) {
    case "RECORD_WISH": {
      requireText(request.wish?.wish_text, request.wish?.person_name);
      const record             = {
        record_reference: `wish-${nextStore.filter((r) => r.kind === "WISH").length + 1}`,
        kind: "WISH",
        person_name: request.wish .person_name ,
        wish_text: request.wish .wish_text ,
        category: request.wish?.category ?? "other",
        state: "OPEN",
      };
      nextStore.push(record);
      return { kept_record: record, store: nextStore };
    }
    case "RECORD_GREETING": {
      requireText(request.greeting?.greeting_text, request.greeting?.addressed_to);
      const record                 = {
        record_reference: `greeting-${nextStore.filter((r) => r.kind === "GREETING").length + 1}`,
        kind: "GREETING",
        addressed_to: request.greeting .addressed_to ,
        greeting_text: request.greeting .greeting_text ,
        sender_name: request.greeting?.sender_name ?? "",
      };
      nextStore.push(record);
      return { kept_record: record, store: nextStore };
    }
    case "LIST_RECORDS": {
      const records = request.person_name
        ? nextStore.filter((r) => (r.kind === "WISH" ? r.person_name : r.addressed_to) === request.person_name)
        : nextStore;
      return { records, store: nextStore };
    }
    case "MARK_WISH_ACHIEVED": {
      const idx = nextStore.findIndex((r) => r.kind === "WISH" && r.record_reference === request.wish_reference);
      if (idx < 0) {
        throw new StableError("WISH_NOT_FOUND", "Marking a wish that does not exist is refused and reported.");
      }
      const updated             = { ...(nextStore[idx]              ), state: "ACHIEVED" };
      nextStore[idx] = updated;
      return { updated_wish: updated, store: nextStore };
    }
  }
}
;return keep_new_year_wishes_and_greetings})();
const config={"subject":"Q.2027.NEW_YEAR_CELEBRATION.ZHONGBO_WANG@V0001","family":"Zhongbo Wang","members":["Zhongbo Wang"],"ops":["celebrate_new_year_countdown","keep_new_year_wishes_and_greetings"],"regions":{"标题区":"masthead","导航区":"hidden","工作区":"celebration","汇总区":"records","停靠区":"hidden","工具区":"hidden"}};
const root = (role) =>
  document.querySelector(
    '[data-region="' +
      Object.keys(config.regions).find((k) => config.regions[k] === role) +
      '"]',
  );
const header = root("masthead"),
  main = root("celebration"),
  list = root("records");
const key = config.subject,
  languageKey = key + ".locale";
const keep = keep_new_year_wishes_and_greetings,
  clock = celebrate_new_year_countdown;
const el = (parent, tag, cls = "", text = "") => {
  const node = document.createElement(tag);
  node.className = cls;
  node.textContent = text;
  parent.append(node);
  return node;
};
const button = (parent, cls, text, fn) => {
  const b = el(parent, "button", cls, text);
  b.type = "button";
  b.onclick = fn;
  return b;
};
let en = false,
  mode = 0,
  feedback = "",
  finished = false;
try {
  en = localStorage.getItem(languageKey) === "en";
} catch {}
const t = (zh, english) => (en ? english : zh);
const owner = header.textContent;
header.replaceChildren();
const brand = el(header, "div", "brand");
el(brand, "i", "orbit");
el(brand, "b", "", "2027");
el(brand, "span", "owner", owner);
const languages = el(header, "div", "languages");
const zh = button(languages, "", "中文", () => switchTo(false)),
  english = button(languages, "", "English", () => switchTo(true));
function switchTo(next) {
  en = next;
  try {
    localStorage.setItem(languageKey, en ? "en" : "zh");
  } catch {
    feedback = "error";
  }
  translate();
}
const sky = el(main, "div", "sky");
const canvas = el(sky, "canvas");
canvas.setAttribute("aria-hidden", "true");
const hero = el(main, "div", "hero");
const label = el(hero, "div", "status");
const title = el(hero, "h1");
const timer = el(hero, "div", "timer");
timer.setAttribute("role", "timer");
const slots = Array.from({ length: 4 }, () => {
  const slot = el(timer, "div");
  return [el(slot, "strong"), el(slot, "small")];
});
const target = el(hero, "div", "target");
const box = el(main, "div", "panel");
const tabs = el(box, "div", "tabs");
const drafts = ["", ""];
const modes = [0, 1].map((i) =>
  button(tabs, "", "", () => {
    drafts[mode] = input.value;
    mode = i;
    input.value = drafts[i];
    feedback = "";
    translate();
    input.focus();
  }),
);
const form = el(box, "form");
const input = el(form, "textarea");
input.rows = 2;
input.maxLength = 2000;
input.oninput = () => {
  feedback = "";
  message();
};
const footer = el(form, "div", "footer");
const hint = el(footer, "span");
hint.setAttribute("role", "status");
const save = el(footer, "button", "save");
const read = () => JSON.parse(localStorage.getItem(key) ?? "[]");
function message() {
  hint.textContent = {
    error: t("无法访问浏览器存储", "Browser storage unavailable"),
    empty: t("请先写下内容", "Write something first"),
    saved: t("已保存在此浏览器", "Saved in this browser"),
    "": t("仅保存在此浏览器", "Stored only in this browser"),
  }[feedback];
}
const tabNames = () => [t("新年愿望", "Wishes"), t("新年祝福", "Greetings")];
let revision = 0;
async function show() {
  const pass = ++revision;
  try {
    const { records } = await keep({ action: "LIST_RECORDS" }, read());
    if (pass !== revision) return;
    list.replaceChildren();
    list.hidden = !records.length;
    for (const r of records.reverse()) {
      const item = el(list, "article"),
        wish = r.kind === "WISH";
      el(item, "small", "", tabNames()[wish ? 0 : 1]);
      el(item, "p", "", wish ? r.wish_text : r.greeting_text);
      if (wish && r.state === "ACHIEVED")
        el(item, "span", "done", t("✓ 已实现", "✓ Achieved"));
      else if (wish)
        button(item, "mark", t("标记已实现", "Mark achieved"), () =>
          write({
            action: "MARK_WISH_ACHIEVED",
            wish_reference: r.record_reference,
          }),
        );
    }
  } catch {
    feedback = "error";
    message();
  }
}
async function write(request) {
  try {
    const result = await keep(request, read());
    localStorage.setItem(key, JSON.stringify(result.store));
    if (result.kept_record) input.value = drafts[mode] = "";
    feedback = "saved";
    show();
  } catch {
    feedback = "error";
  }
  message();
}
form.onsubmit = (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) {
    feedback = "empty";
    message();
    input.focus();
    return;
  }
  write(
    mode
      ? {
          action: "RECORD_GREETING",
          greeting: {
            sender_name: owner,
            addressed_to: owner,
            greeting_text: text,
          },
        }
      : {
          action: "RECORD_WISH",
          wish: { person_name: owner, wish_text: text, category: "other" },
        },
  );
};
function translate() {
  document.documentElement.lang = t("zh-CN", "en");
  document.title = owner + " · " + t("2027 新年", "New Year 2027");
  for (const n of document.querySelectorAll("[data-region]"))
    n.removeAttribute("aria-label");
  zh.setAttribute("aria-pressed", !en);
  english.setAttribute("aria-pressed", en);
  label.textContent = t("纽约时间", "NEW YORK TIME");
  title.textContent = finished
    ? t("新年快乐，2027", "Happy New Year 2027")
    : t("距离 2027 年还有", "Countdown to 2027");
  slots.forEach(
    ([, n], i) =>
      (n.textContent = t(
        ["天", "时", "分", "秒"],
        ["DAYS", "HOURS", "MINUTES", "SECONDS"],
      )[i]),
  );
  target.textContent = finished
    ? owner
    : t("2027 年 1 月 1 日　00:00:00", "JAN 01, 2027　00:00:00");
  modes.forEach((n, i) => {
    n.textContent = tabNames()[i];
    n.setAttribute("aria-label", n.textContent);
    n.setAttribute("aria-pressed", mode === i);
  });
  input.placeholder = mode
    ? t("送给未来的自己，一句祝福…", "A greeting for your future self…")
    : t("写下你想在 2027 年实现的愿望…", "What do you wish for in 2027?");
  input.setAttribute("aria-label", tabNames()[mode]);
  save.textContent = mode
    ? t("保存祝福", "Save greeting")
    : t("保存愿望", "Save wish");
  save.setAttribute("aria-label", save.textContent);
  message();
  show();
}
async function tick() {
  const result = await clock({ current_time: new Date().toISOString() });
  if (result.fireworks_triggered) {
    if (!finished) {
      finished = true;
      timer.hidden = true;
      hero.classList.add("finale");
      translate();
      salute();
    }
  } else {
    Object.values(result.remaining_time).forEach((v, i) => {
      const digit = slots[i][0],
        value = String(v).padStart(2, "0");
      if (value !== digit.textContent) {
        digit.textContent = value;
        if (!reduced)
          digit.animate(
            [
              { opacity: 0.65, transform: "translateY(-3px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 250 },
          );
      }
    });
  }
}
addEventListener("storage", (e) => {
  if (e.key === languageKey) {
    en = e.newValue === "en";
    translate();
  } else if (e.key === key) show();
});
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const ctx = canvas.getContext("2d");
let w,
  h,
  particles = [],
  stars = [],
  next = 0,
  last = 0,
  side = 0;
const rand = Math.random;
function burst(x, y, size, hue) {
  for (let i = 0; i < 120; i++) {
    const a = rand() * Math.PI * 2,
      v = (0.35 + 0.65 * Math.sqrt(rand())) * size;
    particles.push({
      x,
      y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      age: 0,
      life: 1.1 + rand() * 1.3,
      color:
        "hsl(" + (hue + rand() * 32) + " 100% " + (65 + rand() * 30) + "%)",
    });
  }
}
function resize() {
  const d = Math.min(devicePixelRatio, 2);
  w = sky.clientWidth;
  h = sky.clientHeight;
  canvas.width = w * d;
  canvas.height = h * d;
  ctx.setTransform(d, 0, 0, d, 0, 0);
  stars = Array.from({ length: Math.floor(w * 0.34) }, () => [
    rand() * w,
    rand() * h,
    rand() * 1.35,
    rand() * 6,
  ]);
  particles = [];
  burst(w * 0.12, h * (w < 680 ? 0.31 : 0.52), w * 0.13, 185);
  burst(w * 0.88, h * (w < 680 ? 0.26 : 0.38), w * 0.11, 260);
  for (const p of particles) {
    p.x += p.vx * 0.53;
    p.y += p.vy * 0.53;
    p.age = 0.45;
  }
  if (reduced) frame(0);
}
function salute() {
  if (reduced || !ctx) return;
  for (let i = 0; i < 14; i++)
    setTimeout(
      () =>
        burst(
          rand() * w,
          h * (0.15 + rand() * 0.65),
          150 + rand() * 180,
          [180, 255, 315, 35][i % 4],
        ),
      i * 240,
    );
}
function frame(ms) {
  const dt = Math.min(0.05, (ms - last) / 1000);
  last = ms;
  ctx.clearRect(0, 0, w, h);
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = "#c6e5ff";
  for (const [x, y, r, a] of stars) {
    ctx.globalAlpha = 0.55 + 0.4 * Math.sin(ms * 0.0017 + a);
    ctx.fillRect(x, y, r, r);
  }
  if (ms > next && !reduced) {
    const x = (side++ % 2 ? 0.88 : 0.12) + rand() * 0.1 - 0.05;
    burst(
      w * x,
      h * (w < 680 ? 0.23 + rand() * 0.08 : 0.28 + rand() * 0.32),
      Math.min(w * 0.19, 240),
      [175, 248, 193, 284][side % 4],
    );
    next = ms + (finished ? 800 : 2400);
  }
  particles = particles.filter((p) => p.age < p.life);
  for (const p of particles) {
    p.age += dt;
    p.vy += dt * 65;
    const drag = Math.exp(-dt * 1.2);
    p.vx *= drag;
    p.vy *= drag;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.life) * 0.92;
    ctx.strokeStyle = ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x - p.vx * 0.09, p.y - p.vy * 0.09);
    ctx.stroke();
    ctx.fillRect(p.x, p.y, 1.8, 1.8);
  }
  if (!reduced) requestAnimationFrame(frame);
}
if (ctx) {
  resize();
  addEventListener("resize", resize);
  if (!reduced) requestAnimationFrame(frame);
}
if (config.ops.includes("celebrate_new_year_countdown")) {
  tick();
  setInterval(tick, 1000);
}
if (config.ops.includes("keep_new_year_wishes_and_greetings")) translate();
