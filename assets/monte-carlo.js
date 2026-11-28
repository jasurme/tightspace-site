import { actionEpisodes, collectReturns, gridGoal, gridStart, learningCurve, returnsFor, seededRandom, stateEpisodes, trainGrid } from "./monte-carlo-core.js";

const find = (root, selector) => root.querySelector(selector);
const fmt = (value, digits = 3) => Number(value.toFixed(digits)).toLocaleString("en-US", { maximumFractionDigits: digits });
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const escape = value => String(value).replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const stats = values => `<dl class="stat-grid">${values.map(([label, value]) => `<div><dt>${escape(label)}</dt><dd>${escape(value)}</dd></div>`).join("")}</dl>`;
const table = (headers, rows, label) => `<div class="table-scroll" role="region" tabindex="0" aria-label="${escape(label)}"><table><thead><tr>${headers.map(text => `<th scope="col">${escape(text)}</th>`).join("")}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((cell, i) => i === 0 ? `<th scope="row">${escape(cell)}</th>` : `<td>${escape(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
const shell = document.querySelector("[data-course-lesson]");

function chart(canvas, series, label) {
  if (!canvas) return;
  canvas.setAttribute("aria-label", label);
  const width = Math.max(canvas.clientWidth, 240), height = 200, scale = Math.min(devicePixelRatio || 1, 2);
  canvas.width = width * scale;
  canvas.height = height * scale;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.scale(scale, scale);
  const style = getComputedStyle(canvas), all = series.flat();
  let low = Math.min(...all), high = Math.max(...all);
  if (low === high) { low--; high++; }
  const left = 45, top = 13, right = width - 14, bottom = height - 27;
  const x = (i, n) => left + (right - left) * i / Math.max(1, n - 1);
  const y = value => bottom - (bottom - top) * (value - low) / (high - low);
  context.font = "11px system-ui";
  context.textBaseline = "middle";
  context.fillStyle = style.getPropertyValue("--muted");
  context.strokeStyle = style.getPropertyValue("--border");
  for (let i = 0; i < 4; i++) {
    const tick = low + (high - low) * i / 3, row = y(tick);
    context.fillText(fmt(tick, 1), 5, row);
    context.beginPath(); context.moveTo(left, row); context.lineTo(right, row); context.stroke();
  }
  context.textAlign = "center";
  context.fillText("1", left, bottom + 13);
  if (series[0].length > 1) context.fillText(fmt(series[0].length), right - 2, bottom + 13);
  series.forEach((values, i) => {
    context.setLineDash(i ? [6, 4] : []);
    context.strokeStyle = context.fillStyle = style.getPropertyValue(i ? "--pink" : "--violet");
    context.lineWidth = 2;
    context.beginPath();
    values.forEach((value, j) => context[j ? "lineTo" : "moveTo"](x(j, values.length), y(value)));
    context.stroke();
    context.beginPath();
    context.arc(x(values.length - 1, values.length), y(values.at(-1)), 3, 0, 2 * Math.PI);
    context.fill();
  });
}

function gridHTML(values, label) {
  return `<ol class="grid-board" aria-label="${escape(label)}">${Array.from({ length: 16 }, (_, i) => {
    const value = values?.[i], color = value == null ? "" : ` style="--cell:color-mix(in srgb, var(--violet) ${Math.round(7 + Math.max(0, Math.min(1, (value + 10) / 10)) * 26)}%, var(--surface))"`;
    const kind = i === gridGoal ? "grid-goal" : i === gridStart ? "grid-start" : "";
    return `<li class="${kind}"${color}><small>(${Math.floor(i / 4)}, ${i % 4})</small>${i === gridGoal ? "Goal" : value == null ? (i === gridStart ? "Start" : "·") : escape(fmt(value, 2))}</li>`;
  }).join("")}</ol>`;
}

const renderers = {
  discount({ gamma }) {
    const values = Array.from({ length: 8 }, (_, t) => 10 * gamma ** t);
    return { series: [values], label: `Discounted contributions start at 10 and end at ${fmt(values.at(-1))} on step 8.`,
      html: stats([["First reward", 10], ["Eighth contribution", fmt(values.at(-1))], ["Discounted return", fmt(values.reduce((sum, value) => sum + value, 0))]]) };
  },
  returns({ gamma, rewards }) {
    const values = rewards.split(",").map(value => value.trim());
    if (values.length > 20 || values.some(value => !/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(value) || Math.abs(Number(value)) > 1000000)) {
      return { error: "Enter 1–20 comma-separated numbers between −1,000,000 and 1,000,000." };
    }
    const observed = values.map(Number), returns = returnsFor(observed, gamma);
    return { html: table(["Step t", "Next reward", "Return Gₜ"], [...observed.map((reward, i) => [i, fmt(reward), fmt(returns[i])]), [observed.length, "Terminal", 0]], "Discounted returns") };
  },
  sampling({ episodes, probability = .75, mode = "average", alpha = .2 }, { seed }) {
    const rng = seededRandom(seed), rewards = Array.from({ length: episodes }, () => rng() < probability ? 9 : -5);
    const expected = probability * 9 + (1 - probability) * -5, series = learningCurve(rewards, mode === "constant" ? alpha : undefined);
    const wins = rewards.filter(reward => reward === 9).length, estimate = series.at(-1);
    return { series: [series, rewards.map(() => expected)], label: `After ${episodes} episodes, the estimate is ${fmt(estimate)} and the true value is ${fmt(expected)}.`,
      html: stats([["Estimate", fmt(estimate)], ["True value", fmt(expected)], ["Absolute error", fmt(Math.abs(estimate - expected))], ["Successes / failures", `${wins} / ${episodes - wins}`]]) };
  },
  visits({ gamma, mode = "first", kind }, { step }) {
    const episodes = kind === "actions" ? actionEpisodes : stateEpisodes, current = episodes[step - 1];
    const samples = collectReturns(episodes.slice(0, step), gamma, mode === "first");
    const keys = kind === "actions" ? ["A · Advance", "A · Wait", "B · Deliver"] : ["A", "B", "C"];
    const flow = current ? `<ol class="flow" aria-label="Most recent episode">${current.map(([state, reward]) => `<li><span>${escape(state)} / ${fmt(reward)}</span></li>`).join("")}<li><span>Terminal</span></li></ol>` : "";
    return { html: `<p>Episodes processed <strong>${step} / ${episodes.length}</strong></p>${flow}${table([kind === "actions" ? "State and action" : "State", "Collected returns", "Count", "Estimate"], keys.map(key => {
      const values = samples.get(key) ?? [];
      return [key, values.map(value => fmt(value, 2)).join(", ") || "—", values.length, values.length ? fmt(mean(values), 2) : "—"];
    }), "Collected return samples")}`, max: episodes.length };
  },
  update({ old, target, alpha }) {
    const error = target - old;
    return { html: stats([["Prediction error", fmt(error)], ["Update", fmt(alpha * error)], ["New estimate", fmt(old + alpha * error)]]) };
  },
  weights({ alpha }) {
    const weights = Array.from({ length: 8 }, (_, k) => alpha * (1 - alpha) ** k);
    return { html: table(["Samples ago", "Weight"], weights.map((weight, k) => [k, `${fmt(100 * weight, 1)}%`]), "Exponential weights")
      + stats([["Earlier history or initial value", `${fmt(100 * (1 - alpha) ** 8, 1)}%`]]) };
  },
  adapt({ alpha }) {
    const rewards = Array.from({ length: 100 }, (_, i) => i < 50 ? 10 : 3);
    const average = learningCurve(rewards), constant = learningCurve(rewards, alpha);
    return { series: [constant, average], label: `The return drops from 10 to 3 after sample 50. After 100 samples the constant-rate estimate is ${fmt(constant.at(-1))} and the sample average is 6.5.`,
      html: stats([["Constant-rate estimate", fmt(constant.at(-1))], ["Sample average", fmt(average.at(-1))]]) };
  },
  incremental({ alpha }, { step }) {
    const rewards = [7, 9, 5, 6, 8, 10, 4, 9, 6, 8], selected = rewards.slice(0, step);
    const average = learningCurve(selected), constant = learningCurve(selected, alpha);
    return { html: `<p>Observed ${step} of ${rewards.length} returns.</p>${stats([["Sample average", fmt(average.at(-1) ?? 0)], ["Constant-rate estimate", fmt(constant.at(-1) ?? 0)]])}`
      + (step ? table(["Visit", "Return", "Sample average", "Constant α"], selected.map((reward, i) => [i + 1, reward, fmt(average[i]), fmt(constant[i])]), "Incremental estimate history") : ""), max: rewards.length };
  },
  policy({ forward, left }) {
    const right = Math.max(0, 1 - forward - left);
    const values = [["Forward", forward, 9], ["Left", left, 3], ["Right", right, -2]];
    return { html: table(["Action", "Probability", "Action value", "Contribution"], values.map(([action, p, q]) => [action, `${fmt(p * 100)}%`, q, fmt(p * q)]), "Policy-weighted action values")
      + stats([["State value", fmt(values.reduce((total, [, p, q]) => total + p * q, 0))]]) };
  },
  coverage({ epsilon, episodes }) {
    const probability = epsilon / 3, expected = probability * episodes;
    return { html: stats([["Greedy action probability", `${fmt(100 * (1 - epsilon + probability), 1)}%`], ["Each other action", `${fmt(100 * probability, 1)}%`], ["Expected visits to one other action", fmt(expected, 2)], ["Chance of zero visits", `${fmt(100 * (1 - probability) ** episodes, 2)}%`]]) };
  },
  importance({ target, behavior }) {
    const forward = target / behavior, back = (1 - target) / (1 - behavior);
    return { html: table(["Action", "Target π", "Behavior b", "Ratio π/b"], [["Forward", target, behavior, fmt(forward)], ["Backward", fmt(1 - target), fmt(1 - behavior), fmt(back)]], "Importance weights")
      + stats([["Behavior value", fmt(10 * behavior + 2 * (1 - behavior))], ["Reweighted value", fmt(10 * behavior * forward + 2 * (1 - behavior) * back)], ["Target value", fmt(10 * target + 2 * (1 - target))]]) };
  },
  trajectory({ ratio, length }) {
    const values = Array.from({ length }, (_, i) => (i + 1) * Math.log10(ratio)), weight = ratio ** length;
    const formatted = weight >= 0.001 && weight < 1e6 ? fmt(weight, 5) : weight.toExponential(3);
    return { series: [values], label: `Log base 10 of the cumulative importance weight after ${length} actions is ${fmt(values.at(-1))}.`,
      html: stats([["Trajectory weight", formatted], ["log₁₀ of weight", fmt(values.at(-1))]]) };
  },
  bias({ value }) {
    const td = -1 + .9 * value, bias = td - 3.5;
    return { html: table(["Property", "Monte Carlo", "TD(0)"], [["Expected target", 3.5, fmt(td)], ["Bias", 0, fmt(bias)], ["Variance", 20.25, 0], ["Mean squared error", 20.25, fmt(bias ** 2)]], "Bias and variance comparison") };
  },
  timing({ step }) {
    return { html: `<progress max="1000" value="${step}" aria-label="Episode progress"></progress>${stats([["Monte Carlo updates", fmt(step === 1000 ? 1000 : 0)], ["TD(0) updates", fmt(step)]])}` };
  },
  nstep({ horizon }) {
    const n = Number(horizon), reward = returnsFor([-1, -1, -1, 10].slice(0, n), .9)[0];
    const bootstrap = n === 4 ? 0 : .9 ** n * [3, 5, 7][n - 1];
    return { html: stats([["Reward component", fmt(reward)], ["Bootstrap component", fmt(bootstrap)], ["Learning target", fmt(reward + bootstrap)]]) };
  },
  grid({ mode }, state) {
    state.grid ??= trainGrid();
    return { html: gridHTML(state.grid[mode], "GridWorld state values by row and column") };
  },
  path({ steps }) {
    const goal = .9 ** (steps - 1) * 10, penalties = -10 * (1 - .9 ** (steps - 1));
    return { html: stats([["Movement penalties", fmt(penalties)], ["Goal reward", fmt(goal)], ["Total return", fmt(penalties + goal)]]) };
  }
};

function setupLab(lab) {
  const state = { step: 0, seed: 42 }, form = find(lab, "form");
  const result = find(lab, ".lab-results"), notice = find(lab, ".lab-status"), canvas = find(lab, "canvas");
  const button = find(lab, '[data-action="step"]'), controls = [...form.elements].filter(control => control.name);
  const render = () => {
    if (lab.closest("[hidden]")) return;
    const args = Object.fromEntries(controls.map(control => [control.name, control.type === "range" ? Number(control.value) : control.value]));
    if (lab.dataset.lab === "sampling" && form.elements.alpha) {
      form.elements.alpha.closest("label").hidden = args.mode !== "constant";
    }
    if (lab.dataset.lab === "policy") {
      form.elements.left.max = (1 - args.forward).toFixed(2);
      args.left = Number(form.elements.left.value);
    }
    for (const control of controls) {
      const output = find(lab, `[data-value="${control.name}"]`);
      if (output) output.textContent = control.dataset.percent !== undefined ? `${fmt(args[control.name] * 100)}%` : fmt(args[control.name]);
    }
    const { html, error, series, label, max } = renderers[lab.dataset.lab](args, state);
    result.innerHTML = html ?? "";
    notice.textContent = error ?? "";
    notice.classList.toggle("lab-error", Boolean(error));
    form.elements.rewards?.setAttribute("aria-invalid", String(Boolean(error)));
    if (series) chart(canvas, series, label);
    if (button) {
      button.disabled = state.step >= max;
      button.textContent = button.disabled ? (lab.dataset.lab === "visits" ? "All episodes processed" : "All returns observed") : `${button.dataset.label} ${state.step + 1}`;
    }
  };
  form.addEventListener("submit", event => { event.preventDefault(); render(); });
  form.addEventListener("input", render);
  lab.querySelectorAll("[data-action]").forEach(control => control.addEventListener("click", () => {
    if (control.dataset.action === "step") state.step++;
    if (control.dataset.action === "reset") state.step = 0;
    if (control.dataset.action === "resample") state.seed++;
    render();
  }));
  if (canvas) {
    if ("ResizeObserver" in window) new ResizeObserver(render).observe(canvas);
    new MutationObserver(render).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  }
  lab.addEventListener("course:reveal", render);
  render();
}

function load(key) {
  try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}

function setupGates() {
  const forms = [...document.querySelectorAll("[data-checkpoint]")];
  if (!forms.length) return;
  const storageKey = `tightspace-course-v1-${shell.dataset.courseLesson}`;
  const saved = load(storageKey);
  let completed = Number.isInteger(saved) && saved >= 0 && saved <= forms.length ? saved : 0;
  const panels = [...document.querySelectorAll("[data-lesson-panel]")];

  const update = () => {
    panels.forEach((panel, index) => {
      const reveal = panel.hidden && index <= completed;
      panel.hidden = index > completed;
      if (reveal) panel.querySelectorAll("[data-lab]").forEach(lab => lab.dispatchEvent(new Event("course:reveal")));
    });
    document.querySelectorAll("[data-required-checkpoints]").forEach(link => {
      link.hidden = Number(link.dataset.requiredCheckpoints) > completed;
    });
    forms.forEach((form, i) => {
      form.hidden = i < completed;
      find(form.parentElement, ".checkpoint-complete").hidden = i >= completed;
    });
  };

  let blockedTarget;
  function checkHash() {
    blockedTarget = undefined;
    if (!location.hash) return;
    let id;
    try { id = decodeURIComponent(location.hash.slice(1)); } catch { return; }
    const target = document.getElementById(id), panel = target?.closest("[data-lesson-panel]");
    if (target && panel?.hidden) {
      blockedTarget = target;
      forms[completed]?.parentElement.scrollIntoView();
    } else if (target) {
      target.scrollIntoView();
    }
  }

  forms.forEach((form, index) => {
    find(form, 'button[type="submit"]').disabled = false;
    form.addEventListener("input", event => {
      if (event.target instanceof HTMLTextAreaElement) event.target.setCustomValidity("");
    });
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (index !== completed || !form.reportValidity()) return;
      const empty = [...form.querySelectorAll("textarea")].find(field => !field.value.trim());
      if (empty) {
        empty.setCustomValidity("Write a response before continuing.");
        empty.reportValidity();
        return;
      }
      completed++;
      form.reset();
      save(storageKey, completed);
      update();
      const next = panels[completed];
      const heading = next.querySelector("h2, h3") ?? next;
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
      if (blockedTarget) checkHash();
      else heading.scrollIntoView({ block: "start" });
    });
  });
  window.addEventListener("hashchange", checkHash);
  update();
  checkHash();
}

function setupQuiz(quiz) {
  const questions = [...quiz.querySelectorAll("fieldset")], button = find(quiz, "button"), notice = find(quiz, ".quiz-score");
  quiz.addEventListener("input", () => {
    const answered = quiz.querySelectorAll("input:checked").length;
    button.disabled = answered !== questions.length;
    notice.textContent = `${answered} of ${questions.length} answered`;
    questions.forEach(question => { find(question, "[data-answer-result]").hidden = true; });
  });
  quiz.addEventListener("submit", event => {
    event.preventDefault();
    if (button.disabled) return;
    let correct = 0;
    for (const question of questions) {
      const right = find(question, "input:checked").value === question.dataset.correct;
      const feedback = find(question, "[data-answer-result]");
      feedback.hidden = false;
      feedback.dataset.right = right;
      feedback.textContent = right ? "Correct." : `Review this one. Answer: ${find(question, `input[value="${question.dataset.correct}"]`).parentElement.textContent.trim()}`;
      correct += Number(right);
    }
    notice.textContent = `${correct} of ${questions.length} correct`;
  });
}

document.querySelectorAll(".lab").forEach(setupLab);
setupGates();
document.querySelectorAll(".quiz").forEach(setupQuiz);
document.querySelectorAll("[data-checklist]").forEach(list => {
  const key = "tightspace-course-experiments", items = [...list.querySelectorAll("input")], saved = load(key);
  const update = () => {
    const checked = items.map(item => item.checked);
    find(list, "output").textContent = `${checked.filter(Boolean).length} / ${items.length} completed`;
    save(key, checked);
  };
  if (Array.isArray(saved)) items.forEach((item, index) => { item.checked = saved[index] === true; });
  list.addEventListener("input", update);
  update();
});
document.querySelectorAll(".code-block").forEach(block => {
  const button = find(block, "button");
  if (!navigator.clipboard?.writeText) return;
  button.hidden = false;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(find(block, "code").textContent);
      button.textContent = "Copied";
    } catch { button.textContent = "Select and copy code"; }
  });
});
