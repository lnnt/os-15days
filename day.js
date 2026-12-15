import { buildIllustration } from "./illustrations.js";
import { buildGuide } from "./guides.js";
/* 每日页:渲染当天内容、完成与前后天导航(day-N.html 通过 body data-day 指定天数) */
import { DAYS, $, state, save, isDone, unlocked, renderRing, toast, dayDate, buildCards, buildQA, buildQuizSection, bindSections } from "./common.js";

const i = Number(document.body.dataset.day) - 1;

renderRing();

/* ---------- 渲染当天 ---------- */
function renderDay() {
  const d = DAYS[i];
  const dd = dayDate(i);
  $("dayBadge").textContent = `D${i + 1}`;
  $("dayTitle").textContent = d.t;
  $("dayGoal").textContent = d.g;

  /* 日期行:标题与目标之间显式标出该天对应的日历日期(pageshow 重渲染时复用同一元素) */
  let dateLine = document.querySelector(".day-date");
  if (!dateLine) {
    dateLine = document.createElement("p");
    dateLine.className = "day-date";
    $("dayGoal").before(dateLine);
  }
  dateLine.textContent = `${dd.full} · ${dd.week}`;

  const frag = document.createDocumentFragment();
  frag.append(buildGuide(i + 1));
  d.s.forEach((sec, index) => {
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
    if (index === 0) frag.append(buildIllustration(i + 1));
  });
  $("daySections").replaceChildren(frag);

  /* 完成按钮 */
  const btn = $("btnComplete");
  btn.textContent = isDone(i) ? "今日已完成 ✓" : "完成今日学习 ✓";
  btn.disabled = isDone(i);

  /* 上/下一天:真实链接,交给浏览器原生导航与历史 */
  const nav = $("dayNav");
  nav.replaceChildren();
  if (i > 0) {
    const prev = navLink(`day-${i}.html`, `← Day ${i}`);
    prev.setAttribute("aria-label", "上一天");
    nav.append(prev);
  }
  if (i < DAYS.length - 1) {
    const next = navLink(`day-${i + 2}.html`, `Day ${i + 2} →`);
    if (!unlocked(i + 1)) next.setAttribute("aria-disabled", "true");
    next.setAttribute("aria-label", "下一天");
    nav.append(next);
  }
}

function navLink(href, label) {
  const a = document.createElement("a");
  a.href = href;
  a.textContent = label;
  return a;
}

function completeDay() {
  if (!isDone(i)) {
    state.done.push(i);
    if (!save()) { state.done.pop(); return; }
    toast(`🎉 Day ${i + 1} 完成!进度已保存`);
  }
  /* 稍作停留让完成反馈可见,再进入下一天或回首页 */
  setTimeout(() => {
    if (i < DAYS.length - 1) location.href = `day-${i + 2}.html`;
    else location.href = "index.html";
  }, 500);
}

/* 锁定兜底:直接用 URL 访问未解锁的天时显示占位视图 */
function refresh() {
  if (!unlocked(i)) {
    $("dayView").hidden = true;
    $("lockedTitle").textContent = `Day ${i + 1} 尚未解锁`;
    $("lockedView").hidden = false;
    return;
  }
  $("lockedView").hidden = true;
  $("dayView").hidden = false;
  renderDay();
}

refresh();
bindSections($("daySections")); /* 内容区事件委托只绑一次 */
$("btnComplete").addEventListener("click", completeDay);

/* 未解锁的下一天链接:拦截跳转,提示后留在当前页 */
$("dayNav").addEventListener("click", (e) => {
  const link = e.target.closest('.day-nav a[aria-disabled="true"]');
  if (link) {
    e.preventDefault();
    toast("先完成前面的天数,或在首页设置中关闭顺序解锁");
  }
});

/* 键盘:左右切换天(不抢浏览器的 Alt+← 后退等快捷键) */
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
  if (e.key === "ArrowLeft" && i > 0) location.href = `day-${i}.html`;
  if (e.key === "ArrowRight" && i < DAYS.length - 1) {
    if (unlocked(i + 1)) location.href = `day-${i + 2}.html`;
    else toast("先完成前面的天数,或在首页设置中关闭顺序解锁");
  }
});

/* bfcache 恢复(浏览器后退)时进度可能已在其它页面更新,重新渲染 */
window.addEventListener("pageshow", (e) => { if (e.persisted) refresh(); });
