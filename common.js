/* 共享模块:进度存取、解锁判断、toast 与内容渲染(首页与每日页共用) */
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
/* 隐私模式/禁用存储时 setItem 会抛错,不能让"完成今日学习"静默失败 */
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    return true;
  } catch {
    toast("⚠️ 进度保存失败:浏览器禁用了本地存储");
    return false;
  }
}
/* 重置进度(let 导出绑定只能在模块内重新赋值,外部经此函数触发) */
function resetState() { state = { done: [], lock: state.lock, quiz: {} }; }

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

/* 每天对应的学习日期:Day 1 = 2026-12-11(周五),连续顺推至 Day 15 = 2026-12-25 */
const COURSE_START = new Date(2026, 11, 11);
function dayDate(i) {
  const d = new Date(COURSE_START);
  d.setDate(d.getDate() + i);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    full: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    short: `${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    week: `周${"日一二三四五六"[d.getDay()]}`,
  };
}

/* ---------- 顶栏进度环(首页与每日页共用) ---------- */
function renderRing() {
  const pct = Math.round((state.done.length / DAYS.length) * 100);
  $("ringText").textContent = `${pct}%`;
  $("progressRing").setAttribute("aria-label", `总进度 ${pct}%`);
  $("ringFg").style.strokeDashoffset = String(100 - pct);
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

/* ---------- 内容构建(每日页) ---------- */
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

/* 测验小节:题目列表 + "重做本节测验"按钮(只清本节,不影响其它小节与天数进度) */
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

/* ---------- 事件委托(每日页内容区,每页只绑一次) ---------- */
function bindSections(container) {
  container.addEventListener("click", (e) => {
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
}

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

export { DAYS, $, state, save, resetState, isDone, todayIdx, unlocked, renderRing, toast, dayDate, buildCards, buildQA, buildQuizSection, bindSections };
