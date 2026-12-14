/* 首页:进度总览、每日卡片、设置与重置(index.html 专用) */
import { DAYS, $, state, save, resetState, isDone, todayIdx, unlocked, renderRing, toast, dayDate } from "./common.js";

function renderHome() {
  renderRing();
  const done = state.done.length;
  const t = todayIdx();
  $("statsBar").innerHTML =
    `<div class="stat"><b>${done}</b><span>已完成天数</span></div>` +
    `<div class="stat"><b>${DAYS.length - done}</b><span>剩余天数</span></div>` +
    `<div class="stat"><b>Day ${t + 1}</b><span>今日推荐 · ${dayDate(t).short}</span></div>`;

  $("dayGrid").replaceChildren(
    ...DAYS.map((d, i) => {
      const link = document.createElement("a");
      link.href = `day-${i + 1}.html`;
      link.className = [
        "day-card",
        isDone(i) ? "done" : "",
        i === t && !isDone(i) ? "today" : "",
        unlocked(i) ? "" : "locked",
      ].join(" ").trim();
      const stateTxt = isDone(i) ? "✓ 已完成" : unlocked(i) ? "可学习" : "🔒 未解锁";
      const showTag = i === t && !isDone(i);
      if (!unlocked(i)) link.setAttribute("aria-disabled", "true");
      link.setAttribute("aria-label", `第 ${i + 1} 天 ${d.t},${stateTxt}`);
      link.innerHTML =
        (showTag ? '<span class="tag-today">今天</span>' : "") +
        `<span class="dnum">DAY ${i + 1} · ${dayDate(i).short}</span>` +
        `<span class="dtitle"></span>` +
        `<span class="dstate">${stateTxt}</span>`;
      link.querySelector(".dtitle").textContent = d.t;
      return link;
    }),
  );
  $("lockToggle").checked = !!state.lock;
}

/* 未解锁卡片拦截跳转(即便被绕过,每日页也有锁定占位兜底) */
$("dayGrid").addEventListener("click", (e) => {
  const card = e.target.closest('.day-card[aria-disabled="true"]');
  if (card) {
    e.preventDefault();
    toast("先完成前面的天数,或在设置中关闭顺序解锁");
  }
});

$("lockToggle").addEventListener("change", (e) => {
  state.lock = e.target.checked;
  save();
  renderHome();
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
  resetState();
  save();
  renderHome();
  toast("已重置全部进度");
});
$("resetConfirm").addEventListener("click", () => resetDialog.close("confirm"));

renderHome();

/* bfcache 恢复(浏览器后退)时进度可能已在每日页更新,重新渲染 */
window.addEventListener("pageshow", (e) => { if (e.persisted) renderHome(); });
