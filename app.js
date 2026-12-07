(() => {
  const $ = (id) => document.getElementById(id);
  const state = { units: {}, previews: {}, currentKey: "neutralization", idx: 0, score: 0, missed: [] };

  function show(viewId) {
    ["viewIntro", "viewQuiz", "viewResult"].forEach((id) => {
      $(id).classList.toggle("hidden", id !== viewId);
    });
  }

  function renderPreview(key) {
    const pv = state.previews[key] || Object.values(state.previews)[0];
    if (!pv) return;
    $("pvTag").textContent = pv.label;
    $("pvDiff").textContent = pv.problem_no;
    $("pvSourceMeta").textContent = `${pv.source_pdf} · p.${pv.source_page}`;
    $("pvImage").src = pv.image;
    $("pvImage").alt = `${pv.label} (${pv.problem_no})`;
  }

  function renderTabs() {
    const wrap = $("unitTabs");
    wrap.innerHTML = "";
    Object.values(state.units).forEach((u) => {
      const btn = document.createElement("button");
      btn.className = "unit-tab" + (u.key === state.currentKey ? " active" : "");
      btn.textContent = `#${u.dm_keyword} · ${u.title}`;
      btn.onclick = () => selectUnit(u.key);
      wrap.appendChild(btn);
    });
  }

  function selectUnit(key) {
    if (!state.units[key]) key = Object.keys(state.units)[0];
    state.currentKey = key;
    const u = state.units[key];
    const url = new URL(window.location.href);
    url.searchParams.set("unit", key);
    window.history.replaceState({}, "", url);

    $("unitBadge").textContent = `댓글 '${u.dm_keyword}' 전용`;
    $("introSub").textContent = u.subtitle;
    $("introTitle").textContent = u.title;
    $("introHook").textContent = u.hook;
    renderTabs();
    renderPreview(key);
    show("viewIntro");
  }

  function startQuiz() {
    state.idx = 0;
    state.score = 0;
    state.missed = [];
    show("viewQuiz");
    renderQuestion();
  }

  function renderQuestion() {
    const u = state.units[state.currentKey];
    const q = u.questions[state.idx];
    const total = u.questions.length;
    $("qCounter").textContent = `${state.idx + 1} / ${total}`;
    $("qTag").textContent = `${q.id} · ${String(q.severity || "high").toUpperCase()}`;
    $("qProgress").style.width = `${Math.round(((state.idx + 1) / total) * 100)}%`;
    $("qStatement").textContent = q.statement;
    $("answerBtns").classList.remove("hidden");
    $("feedbackBox").classList.add("hidden");
  }

  function answer(userSaysTrue) {
    const u = state.units[state.currentKey];
    const q = u.questions[state.idx];
    const correct = userSaysTrue === q.is_true;
    if (correct) {
      state.score += 1;
    } else {
      state.missed.push(q);
    }
    $("answerBtns").classList.add("hidden");
    const titleEl = $("fbTitle");
    titleEl.className = "fb-title " + (correct ? "ok" : "bad");
    titleEl.textContent = correct
      ? "✅ 정확합니다! 함정을 피해 갔습니다."
      : "❌ 바로 이 함정에 걸렸습니다!";
    $("fbExplain").textContent = q.correct_model;
    $("fbEvidence").textContent = q.evidence ? `📚 근거: ${q.evidence}` : "";
    $("btnNext").textContent = state.idx + 1 < u.questions.length ? "다음 문제 →" : "내 오개념 리포트 보기 →";
    $("feedbackBox").classList.remove("hidden");
  }

  function renderResult() {
    const u = state.units[state.currentKey];
    const total = u.questions.length;
    $("scoreNum").textContent = String(state.score);
    if (state.score === total) {
      $("scoreMsg").textContent = "완벽합니다! 이 단원 핵심 함정 5개를 모두 뚫었습니다. 오른쪽 같은 Qbank 실전 문항으로 1등급을 굳혀 보세요.";
    } else if (state.score >= 3) {
      $("scoreMsg").textContent = `아쉽습니다! ${total - state.score}개의 치명적 함정이 남아 있습니다. 시험장에서 딱 이 지점에서 감점됩니다.`;
    } else {
      $("scoreMsg").textContent = `주의! 고1 80%가 빠지는 핵심 오개념 ${total - state.score}개에 걸렸습니다. 아래 처방부터 바로 잡으세요.`;
    }

    const box = $("missedSection");
    box.innerHTML = "";
    if (state.missed.length === 0) {
      box.innerHTML = '<div class="missed-item" style="border-color:rgba(34,197,94,.4)"><div class="missed-id" style="color:#86efac">ALL CLEAR</div><p class="missed-right">틀린 오개념이 없습니다. 아래 무료 Qbank 변형 10문제로 실전 감각을 점검하세요.</p></div>';
    } else {
      state.missed.forEach((m) => {
        const div = document.createElement("div");
        div.className = "missed-item";
        div.innerHTML = `<div class="missed-id">취약 함정 · ${m.id}</div><p class="missed-wrong">❌ ${m.wrong_belief}</p><p class="missed-right">✅ ${m.correct_model}</p>`;
        box.appendChild(div);
      });
    }

    $("ctaTitle").textContent = u.cta_title;
    $("leadDone").classList.add("hidden");
    $("leadContact").value = "";
    show("viewResult");
  }

  async function init() {
    const [unitsRes, prevRes] = await Promise.all([
      fetch("./data/units.json"),
      fetch("./public/qbank_previews/manifest.json"),
    ]);
    const unitsJson = await unitsRes.json();
    state.units = unitsJson.units || {};
    state.previews = prevRes.ok ? await prevRes.json() : {};

    const params = new URLSearchParams(window.location.search);
    const reqKey = params.get("unit") || "neutralization";
    selectUnit(reqKey);

    $("btnStart").onclick = startQuiz;
    document.querySelectorAll("#answerBtns button").forEach((btn) => {
      btn.onclick = () => answer(btn.dataset.ans === "true");
    });
    $("btnNext").onclick = () => {
      const u = state.units[state.currentKey];
      if (state.idx + 1 < u.questions.length) {
        state.idx += 1;
        renderQuestion();
      } else {
        renderResult();
      }
    };
    $("btnRetry").onclick = startQuiz;
    $("btnOther").onclick = () => show("viewIntro");
    $("leadForm").onsubmit = (e) => {
      e.preventDefault();
      const contact = $("leadContact").value.trim();
      if (!contact) return;
      const u = state.units[state.currentKey];
      const leads = JSON.parse(localStorage.getItem("eden_funnel_leads") || "[]");
      leads.push({ unit: u.key, contact, score: state.score, ts: new Date().toISOString() });
      localStorage.setItem("eden_funnel_leads", JSON.stringify(leads));
      $("leadDone").textContent = `✅ 접수 완료 (${contact})! 실제 배포 시 외부 폼/카카오 채널/결제 링크를 연결하면 즉시 자동 발송됩니다.`;
      $("leadDone").classList.remove("hidden");
    };
  }

  init().catch((err) => {
    $("introTitle").textContent = "데이터 로딩 오류";
    $("introHook").textContent = String(err);
  });
})();
