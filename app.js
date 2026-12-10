/* 高级操作系统 15 天渐进式学习 · 交互逻辑(ES module) */
import { COURSE } from "./data.js";

const KEY = "os15days.v1";
const DAYS = COURSE.days;
const $ = (id) => document.getElementById(id);

/* ---------- 进度存取 ---------- */
let state = load();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.done)) return s;
  } catch { /* 忽略损坏数据,使用默认状态 */ }
  return { done: [], lock: true, quiz: {} };
}
function save() { localStorage.setItem(KEY, JSON.stringify(state)); }
function isDone(i) { return state.done.includes(i); }

/* 当天推荐:第一个未完成的天 */
function todayIdx() {
  for (let i = 0; i < DAYS.length; i++) if (!isDone(i)) return i;
  return DAYS.length - 1;
}
/* 解锁判断:关闭锁定,或已完成前一天 */
function unlocked(i) {
  if (!state.lock || i === 0) return true;
  return isDone(i - 1);
}

/* ---------- 视图切换 ---------- */
let view = "home", curDay = 0;

function showHome() {
  view = "home";
  $("homeView").hidden = false;
  $("dayView").hidden = true;
  $("btnBack").hidden = true;
  $("pageTitle").textContent = "高级操作系统";
  $("pageSub").textContent = "15 天渐进式学习";
  renderHome();
  window.scrollTo(0, 0);
}

function showDay(i) {
  if (!unlocked(i)) { toast("先完成前面的天数,或在设置中关闭顺序解锁"); return; }
  view = "day"; curDay = i;
  $("homeView").hidden = true;
  $("dayView").hidden = false;
  $("btnBack").hidden = false;
  const d = DAYS[i];
  $("pageTitle").textContent = `Day ${i + 1} · ${d.t}`;
  $("pageSub").textContent = `第 ${i + 1} / 15 天`;
  renderDay(i);
  window.scrollTo(0, 0);
}

/* ---------- 首页渲染 ---------- */
function renderHome() {
  const done = state.done.length;
  const pct = Math.round((done / DAYS.length) * 100);
  $("ringText").textContent = `${pct}%`;
  $("progressRing").setAttribute("aria-label", `总进度 ${pct}%`);
  $("ringFg").style.strokeDashoffset = String(100 - pct);
  $("statsBar").innerHTML =
    `<div class="stat"><b>${done}</b><span>已完成天数</span></div>` +
    `<div class="stat"><b>${DAYS.length - done}</b><span>剩余天数</span></div>` +
    `<div class="stat"><b>Day ${todayIdx() + 1}</b><span>今日推荐</span></div>`;

  const t = todayIdx();
  $("dayGrid").replaceChildren(
    ...DAYS.map((d, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.day = i;
      btn.className = [
        "day-card",
        isDone(i) ? "done" : "",
        i === t && !isDone(i) ? "today" : "",
        unlocked(i) ? "" : "locked",
      ].join(" ").trim();
      const stateTxt = isDone(i) ? "✓ 已完成" : unlocked(i) ? "可学习" : "🔒 未解锁";
      const showTag = i === t && !isDone(i);
      btn.setAttribute("aria-label", `第 ${i + 1} 天 ${d.t},${stateTxt}`);
      btn.innerHTML =
        (showTag ? '<span class="tag-today">今天</span>' : "") +
        `<span class="dnum">DAY ${i + 1}</span>` +
        `<span class="dtitle"></span>` +
        `<span class="dstate">${stateTxt}</span>`;
      btn.querySelector(".dtitle").textContent = d.t;
      return btn;
    }),
  );
  $("lockToggle").checked = !!state.lock;
}

/* ---------- 每日渲染 ---------- */
function renderDay(i) {
  const d = DAYS[i];
  $("dayBadge").textContent = `D${i + 1}`;
  $("dayTitle").textContent = d.t;
  $("dayGoal").textContent = d.g;

  const frag = document.createDocumentFragment();
  d.s.forEach((sec, si) => {
    const wrap = document.createElement("div");
    wrap.className = "section";
    const head = document.createElement("div");
    head.className = "section-head";
    head.innerHTML = '<span class="dot" aria-hidden="true"></span>' +
      `<h3></h3>` + (sec.tip ? `<em></em>` : "");
    head.querySelector("h3").textContent = sec.h;
    if (sec.tip) head.querySelector("em").textContent = sec.tip;
    wrap.append(head);

    if (sec.k === "cards") wrap.append(buildCards(sec));
    else if (sec.k === "qa") wrap.append(...buildQA(sec));
    else wrap.append(...buildQuiz(i, si, sec));
    frag.append(wrap);
  });
  $("daySections").replaceChildren(frag);

  /* 完成按钮 */
  const btn = $("btnComplete");
  btn.textContent = isDone(i) ? "今日已完成 ✓" : "完成今日学习 ✓";
  btn.disabled = isDone(i);
  btn.onclick = () => completeDay(i);

  /* 上/下一天 */
  const nav = $("dayNav");
  nav.replaceChildren();
  if (i > 0) {
    const prev = navButton(`← Day ${i}`, () => showDay(i - 1));
    prev.setAttribute("aria-label", "上一天");
    nav.append(prev);
  }
  if (i < DAYS.length - 1) {
    const next = navButton(`Day ${i + 2} →`, () => showDay(i + 1));
    next.setAttribute("aria-label", "下一天");
    nav.append(next);
  }
}

function navButton(label, onClick) {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.addEventListener("click", onClick);
  return b;
}

function buildCards(sec) {
  const grid = document.createElement("div");
  grid.className = "cards-grid";
  sec.items.forEach((c) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "flip";
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-label", `概念卡片:${c.term},点击显示答案`);
    const inner = document.createElement("span");
    inner.className = "flip-inner";
    inner.innerHTML =
      '<span class="flip-face flip-front"><span class="term"></span>' +
      '<span class="hint">点击卡片查看答案 ↻</span></span>' +
      '<span class="flip-face flip-back"><span class="ans"></span></span>';
    inner.querySelector(".term").textContent = c.term;
    inner.querySelector(".ans").textContent = c.ans;
    btn.append(inner);
    grid.append(btn);
  });
  return grid;
}

function buildQA(sec) {
  return sec.items.map((qa) => {
    const box = document.createElement("div");
    box.className = "qa";
    const q = document.createElement("button");
    q.type = "button";
    q.className = "qa-q";
    q.setAttribute("aria-expanded", "false");
    const qt = document.createElement("span");
    qt.textContent = qa.q;
    q.append(qt, Object.assign(document.createElement("span"), { className: "arrow", textContent: "▸" }));
    const a = document.createElement("div");
    a.className = "qa-a";
    const ai = document.createElement("div");
    ai.className = "qa-a-inner";
    ai.textContent = qa.a;
    a.append(ai);
    box.append(q, a);
    return box;
  });
}

function buildQuiz(day, si, sec) {
  return sec.items.map((qz, qi) => {
    const key = `${day}-${si}-${qi}`;
    const answered = state.quiz[key] !== undefined;
    const box = document.createElement("div");
    box.className = "quiz" + (answered ? " answered" : "");
    box.dataset.key = key;
    const q = document.createElement("p");
    q.className = "quiz-q";
    q.textContent = qz.q;
    box.append(q);
    const opts = document.createElement("div");
    opts.className = "quiz-opts";
    qz.opts.forEach((o, oi) => {
      const opt = document.createElement("button");
      opt.type = "button";
      opt.className = "opt";
      if (answered) {
        if (oi === qz.ans) opt.classList.add("correct");
        else if (oi === state.quiz[key]) opt.classList.add("wrong");
      }
      opt.dataset.oi = oi;
      opt.textContent = `${String.fromCharCode(65 + oi)}. ${o}`;
      opts.append(opt);
    });
    box.append(opts);
    const exp = document.createElement("p");
    exp.className = "quiz-explain";
    exp.textContent = `💡 ${qz.exp}`;
    box.append(exp);
    return box;
  });
}

/* ---------- 事件委托(每日视图内的全部交互) ---------- */
$("daySections").addEventListener("click", (e) => {
  const flip = e.target.closest(".flip");
  if (flip) {
    const on = flip.getAttribute("aria-pressed") === "true";
    flip.setAttribute("aria-pressed", String(!on));
    return;
  }
  const qaq = e.target.closest(".qa-q");
  if (qaq) {
    const qa = qaq.closest(".qa");
    const open = qa.classList.toggle("open");
    qaq.setAttribute("aria-expanded", String(open));
    return;
  }
  const opt = e.target.closest(".opt");
  if (opt) answerQuiz(opt.closest(".quiz"), opt);
});

function answerQuiz(quizEl, optEl) {
  const key = quizEl.dataset.key;
  if (state.quiz[key] !== undefined) return; /* 已答过,只读 */
  const oi = Number(optEl.dataset.oi);
  state.quiz[key] = oi;
  save();
  const [day, si, qi] = key.split("-").map(Number);
  const q = DAYS[day].s[si].items[qi];
  quizEl.querySelectorAll(".opt").forEach((o, i) => {
    if (i === q.ans) o.classList.add("correct");
    else if (i === oi) o.classList.add("wrong");
  });
  quizEl.classList.add("answered");
  if (oi === q.ans) toast("回答正确!");
}

function completeDay(i) {
  if (!isDone(i)) {
    state.done.push(i);
    save();
    toast(`🎉 Day ${i + 1} 完成!进度已保存`);
  }
  if (i < DAYS.length - 1) showDay(i + 1);
  else showHome();
}

/* ---------- toast(aria-live 由 HTML 端 role="status" 承担) ---------- */
let toastTimer = null;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2200);
}

/* ---------- 全局事件 ---------- */
$("btnBack").addEventListener("click", showHome);

$("dayGrid").addEventListener("click", (e) => {
  const card = e.target.closest(".day-card");
  if (card) showDay(Number(card.dataset.day));
});

$("lockToggle").addEventListener("change", (e) => {
  state.lock = e.target.checked;
  save();
  if (view === "home") renderHome();
  toast(state.lock ? "已开启顺序解锁" : "已解锁全部天数");
});

/* 重置:原生 <dialog> 取代 window.confirm */
const resetDialog = $("resetDialog");
$("btnReset").addEventListener("click", () => resetDialog.showModal());
$("resetCancel").addEventListener("click", () => resetDialog.close());
resetDialog.addEventListener("close", () => {
  if (resetDialog.returnValue !== "confirm") return;
  state = { done: [], lock: state.lock, quiz: {} };
  save();
  if (view === "day") showHome(); else renderHome();
  toast("已重置全部进度");
});
$("resetConfirm").addEventListener("click", () => {
  resetDialog.returnValue = "confirm";
  resetDialog.close();
});

/* 键盘:左右切换天 */
document.addEventListener("keydown", (e) => {
  if (view !== "day" || e.target.closest("input, textarea")) return;
  if (e.key === "ArrowLeft" && curDay > 0) showDay(curDay - 1);
  if (e.key === "ArrowRight" && curDay < DAYS.length - 1) showDay(curDay + 1);
});

showHome();
