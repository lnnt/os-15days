/* 高级操作系统 15 天渐进式学习 · 交互逻辑(ES module) */
import { COURSE } from "./data.js";

const KEY = "os15days.v1";
const DAYS = COURSE.days;
const $ = (id) => document.getElementById(id);

/* ---------- 进度存取 ---------- */
let state = load();

/* 题目存档键:按题干+选项内容哈希(FNV-1a),数据重排、增删后旧答案不会错位 */
function hash(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}
function quizKey(qz) { return `q${hash(JSON.stringify([qz.q, qz.opts]))}`; }
/* 旧版位置键(day-si-qi)迁移到内容哈希键,保住已有的作答记录 */
function migrateQuiz(raw) {
  const out = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!Number.isInteger(v)) continue;
    if (k.startsWith("q")) { out[k] = v; continue; }
    const m = /^(\d+)-(\d+)-(\d+)$/.exec(k);
    if (!m) continue;
    const [, day, si, qi] = m.map(Number);
    const sec = DAYS[day]?.s[si];
    const qz = sec?.k === "quiz" ? sec.items[qi] : null;
    if (qz) out[quizKey(qz)] = v;
  }
  return out;
}
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY));
    if (s && Array.isArray(s.done)) {
      /* 逐字段归一化:旧版本或被改坏的存档不能让整页渲染失败 */
      return {
        done: [...new Set(s.done.filter((i) => Number.isInteger(i) && i >= 0 && i < DAYS.length))],
        lock: s.lock !== false,
        quiz: s.quiz && typeof s.quiz === "object" ? migrateQuiz(s.quiz) : {},
      };
    }
  } catch { /* 忽略损坏数据,使用默认状态 */ }
  return { done: [], lock: true, quiz: {} };
}
/* 隐私模式/禁用存储时 setItem 会抛错,不能让“完成今日学习”静默失败 */
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    toast("⚠️ 进度保存失败:浏览器禁用了本地存储");
    return false;
  }
}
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
  window.scrollTo({ top: 0, behavior: "instant" });
}

function showDay(i) {
  if (!unlocked(i)) { toast("先完成前面的天数,或在设置中关闭顺序解锁"); return; }
  view = "day"; curDay = i;
  $("homeView").hidden = true;
  $("dayView").hidden = false;
  $("btnBack").hidden = false;
  const d = DAYS[i];
  $("pageTitle").textContent = `Day ${i + 1} · ${d.t}`;
  $("pageSub").textContent = `第 ${i + 1} / ${DAYS.length} 天`;
  renderDay(i);
  window.scrollTo({ top: 0, behavior: "instant" });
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
  d.s.forEach((sec) => {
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
    else wrap.append(buildQuizSection(sec));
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

/* 名词词条:紧凑展开式(收起只占一行,高度随内容,无预留留白) */
function buildCards(sec) {
  const list = document.createElement("div");
  list.className = "terms";
  sec.items.forEach((c) => {
    const item = document.createElement("div");
    item.className = "term-item";
    const q = document.createElement("button");
    q.type = "button";
    q.className = "term-q";
    q.setAttribute("aria-expanded", "false");
    const t = document.createElement("span");
    t.className = "t";
    t.textContent = c.term;
    const reveal = document.createElement("span");
    reveal.className = "reveal";
    reveal.innerHTML = '答案 <span class="arrow" aria-hidden="true">▸</span>';
    q.append(t, reveal);
    const a = document.createElement("div");
    a.className = "term-a";
    const ai = document.createElement("div");
    ai.className = "term-a-inner";
    ai.textContent = c.ans;
    a.append(ai);
    item.append(q, a);
    list.append(item);
  });
  return list;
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

/* 测验小节:题目列表 + “重做本节测验”按钮(只清本节,不影响其它小节与天数进度) */
function buildQuizSection(sec) {
  const frag = document.createDocumentFragment();
  const list = document.createElement("div");
  list.className = "quiz-list";
  list.append(...buildQuiz(sec));
  const redo = document.createElement("button");
  redo.type = "button";
  redo.className = "btn-ghost btn-redo";
  redo.textContent = "重做本节测验";
  redo.disabled = !sec.items.some((qz) => state.quiz[quizKey(qz)] !== undefined);
  redo.addEventListener("click", () => {
    sec.items.forEach((qz) => { delete state.quiz[quizKey(qz)]; });
    save();
    list.replaceChildren(...buildQuiz(sec));
    redo.disabled = true;
    toast("已清空本节作答,可以重新作答");
  });
  frag.append(list, redo);
  return frag;
}

function buildQuiz(sec) {
  return sec.items.map((qz) => {
    const key = quizKey(qz);
    const answered = state.quiz[key] !== undefined;
    const box = document.createElement("div");
    box.className = "quiz" + (answered ? " answered" : "");
    box.dataset.key = key;
    box.dataset.ans = qz.ans; /* 判分直接读 DOM,不再靠位置反查题目 */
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
  const termq = e.target.closest(".term-q");
  if (termq) {
    const item = termq.closest(".term-item");
    const open = item.classList.toggle("open");
    termq.setAttribute("aria-expanded", String(open));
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
  const ans = Number(quizEl.dataset.ans);
  state.quiz[key] = oi;
  save();
  quizEl.querySelectorAll(".opt").forEach((o, i) => {
    if (i === ans) o.classList.add("correct");
    else if (i === oi) o.classList.add("wrong");
  });
  quizEl.classList.add("answered");
  const redo = quizEl.closest(".section")?.querySelector(".btn-redo");
  if (redo) redo.disabled = false;
  if (oi === ans) toast("回答正确!");
}

function completeDay(i) {
  if (!isDone(i)) {
    state.done.push(i);
    if (!save()) { state.done.pop(); return; }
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
$("btnReset").addEventListener("click", () => {
  resetDialog.returnValue = ""; /* 必须清掉上一次的返回值,否则取消/Esc 会再次误重置 */
  resetDialog.showModal();
});
$("resetCancel").addEventListener("click", () => resetDialog.close("cancel"));
resetDialog.addEventListener("close", () => {
  if (resetDialog.returnValue !== "confirm") return;
  state = { done: [], lock: state.lock, quiz: {} };
  save();
  if (view === "day") showHome(); else renderHome();
  toast("已重置全部进度");
});
$("resetConfirm").addEventListener("click", () => resetDialog.close("confirm"));

/* 键盘:左右切换天 */
document.addEventListener("keydown", (e) => {
  if (view !== "day" || resetDialog.open) return;
  if (e.altKey || e.ctrlKey || e.metaKey) return; /* 不抢浏览器的 Alt+← 后退等快捷键 */
  if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
  if (e.key === "ArrowLeft" && curDay > 0) showDay(curDay - 1);
  if (e.key === "ArrowRight" && curDay < DAYS.length - 1) showDay(curDay + 1);
});

showHome();
