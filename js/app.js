/* تطبيق مخزن المعدات الرياضية — ثانوية سلوى */
(function(){
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const app = $("#app");
  const nav = $("#nav");
  const brandTitle = $("#brandTitle");
  const brandSub = $("#brandSub");

  const MAIN_NAV = [
    {hash:"#book", label:"الكتاب التفاعلي"},
    {hash:"#moves", label:"شرح الحركات"},
    {hash:"#sim", label:"محاكاة المباراة"},
    {hash:"#games", label:"الألعاب"},
    {hash:"#worksheets", label:"أوراق العمل"}
  ];

  const MOVE_LINK = {u2:"ready", u3:"serve_under", u4:"block1", u5:"sidestep"};
  function parseHash(){
    const h = (location.hash || "#home").replace(/^#/, "");
    const [page, ...rest] = h.split("/");
    return {page: page || "home", rest};
  }

  function setBrand(title, sub){
    brandTitle.textContent = title;
    brandSub.textContent = sub || "ثانوية سلوى — نظام المسارات";
  }

  function renderNav(active, mode){
    if(mode === "sim"){
      const tabs = [
        {hash:"#sim", label:"مباراة كاملة", id:"full"},
        {hash:"#sim/serve", label:"تدريب الإرسال", id:"serve"},
        {hash:"#sim/block", label:"حائط الصد", id:"block"},
        {hash:"#sim/rotation", label:"مراكز الدوران", id:"rotation"}
      ];
      const cur = location.hash || "#sim";
      nav.innerHTML =
        `<a class="ico-btn" href="#home" title="الرئيسية">⌂</a>` +
        `<button class="ico-btn muted" type="button" title="بدون صوت" aria-label="بدون صوت">🔇</button>` +
        tabs.map(t => `<a href="${t.hash}" class="${(cur===t.hash || (t.hash==="#sim" && (cur==="#sim"||cur==="#sim/full"))) ? "active":""}">${t.label}</a>`).join("");
      return;
    }
    nav.innerHTML = MAIN_NAV.map(n =>
      `<a href="${n.hash}" class="${active===n.hash.slice(1) ? "active":""}">${n.label}</a>`
    ).join("") +
    `<button type="button" class="pill-btn" id="boardBtn" title="وضع السبورة">وضع السبورة</button>`;
    const b = $("#boardBtn");
    if(b){
      if(document.body.classList.contains("board")) b.classList.add("active");
      b.onclick = () => {
        document.body.classList.toggle("board");
        b.classList.toggle("active", document.body.classList.contains("board"));
      };
    }
  }

  /* ---------- HOME ---------- */
  function renderHome(){
    setBrand("التربية البدنية — مخزن المعدات الرياضية", "ثانوية سلوى — نظام المسارات");
    renderNav("home");
    app.innerHTML = `
      <section class="home">
        <img class="home-bg" src="assets/art/home.jpg" alt="مخزن المعدات الرياضية المشمس">
        <div class="hotspots">
          ${PE.units.map(u => `
            <a class="hotspot" href="#unit/${u.id}" style="left:${u.x};top:${u.y}">
              <span>${u.title}</span>
              <span class="num">${u.num}</span>
              <i class="pin" style="left:70%;top:100%;margin-top:6px"></i>
            </a>`).join("")}
        </div>
      </section>`;
  }

  /* ---------- UNIT LESSON ---------- */
  function renderUnit(id){
    const u = PE.units.find(x => x.id===id) || PE.units[0];
    setBrand(u.title, "التربية البدنية — نظام المسارات");
    renderNav("book");
    const skills = PE.skills.filter(s => s.unit===u.id);
    let body = "";
    if(u.id==="u1"){
      body = visualStrip(PE.visuals.history) +
        `<details class="book-text" open><summary>النص من الكتاب</summary>` +
        PE.history.paras.map(p=>`<p>${p}</p>`).join("") +
        `<div class="box"><h3>محطات مهمة</h3><ul>${PE.history.facts.map(f=>`<li><b>${f.q}:</b> ${f.a}</li>`).join("")}</ul></div></details>`;
    } else if(u.id==="u5"){
      body = visualStrip(PE.visuals.rules) +
        `<details class="book-text"><summary>النص من الكتاب</summary>` +
        PE.rules.map(r => `<div class="box"><h3>${r.title}</h3>${r.paras.map(p=>`<p>${p}</p>`).join("")}</div>`).join("") +
        `</details>`;
    } else {
      body = skills.map(s => renderSkill(s)).join("");
    }
    const pageBtns = (u.pages||[]).map(p => `<a class="btn ghost" href="#book/${p}">صفحة ${p}</a>`).join("");
    app.innerHTML = `
      <div class="page-wrap">
        <div class="panel">
          <div class="kicker">الوحدة ${u.num} · الدليل التعليمي للكرة الطائرة</div>
          <h1>${u.title}</h1>
          <p class="muted">من كتاب التربية البدنية PE 101 — الصفحات ${u.pages.join("، ")}</p>
          ${body}
          <div class="actions">
            ${MOVE_LINK[u.id] ? `<a class="btn" href="#moves/${MOVE_LINK[u.id]}">عرض الحركة بالسكرول</a>` : ""}
            ${pageBtns}
            <a class="btn ghost" href="#maps">الخريطة التفاعلية</a>
            <a class="btn ghost" href="#home">عودة للمخزن</a>
          </div>
        </div>
      </div>`;
  }

  function visualStrip(items){
    if(!items||!items.length) return "";
    return `<div class="step-grid">${items.map((st,i)=>`
      <figure class="step-fig">
        <img src="assets/art/${st.img}" alt="${st.cap||""}">
        <figcaption><span class="step-n">${i+1}</span> ${st.cap||""}</figcaption>
      </figure>`).join("")}</div>`;
  }

  function renderSkill(s){
    const v = (PE.visuals && PE.visuals[s.id]) || {steps:[]};
    return `
      <article class="skill-lesson" id="sk-${s.id}">
        <h2>${s.n}. ${s.title} <span class="muted">ص ${s.page}</span></h2>
        <div class="step-grid">
          ${(v.steps||[]).map((st,i)=>`
            <figure class="step-fig">
              <img src="assets/art/${st.img}" alt="${st.cap}">
              <figcaption><span class="step-n">${i+1}</span> ${st.cap}</figcaption>
            </figure>`).join("")}
        </div>
        <div class="err-list">${s.errors.map(x=>`<span class="err-chip">× ${x}</span>`).join("")}</div>
        <details class="book-text">
          <summary>النص من الكتاب</summary>
          <p><b>مفهوم المهارة:</b> ${s.concept}</p>
          <h3>أهمية المهارة</h3>
          <ul>${s.importance.map(x=>`<li>${x}</li>`).join("")}</ul>
          <h3>الخطوات الفنية</h3>
          <ol>${s.steps.map(x=>`<li>${x}</li>`).join("")}</ol>
          <p><b>التسلسل:</b> ${s.sequence}</p>
          <div class="tip"><b>تذكّر:</b> ${s.tip}</div>
        </details>
      </article>`;
  }

  /* ---------- BOOK ---------- */
  let bookPage = 18;
  function renderBook(goto){
    setBrand("الكتاب التفاعلي", "التربية البدنية — PE 101");
    renderNav("book");
    const n = Math.min(PE.bookPages, Math.max(1, parseInt(goto||bookPage,10)||1));
    bookPage = n;
    app.innerHTML = `
      <div class="book-wrap">
        <div class="book-tools no-print">
          <button type="button" id="bpPrev">السابق</button>
          <label>صفحة <input id="bpNum" type="number" min="1" max="${PE.bookPages}" value="${n}"> / ${PE.bookPages}</label>
          <button type="button" id="bpNext">التالي</button>
          <a class="btn" href="#lessons" style="background:#3a4554">الشروح والملخصات</a>
          <a class="btn" href="#maps" style="background:#3a4554">الخريطة</a>
        </div>
        <div class="book-view"><img id="bpImg" src="assets/pages/p${String(n).padStart(2,"0")}.jpg" alt="صفحة ${n} من الكتاب"></div>
      </div>`;
    const go = p => { location.hash = "#book/"+p; };
    $("#bpPrev").onclick = () => go(Math.max(1, n-1));
    $("#bpNext").onclick = () => go(Math.min(PE.bookPages, n+1));
    $("#bpNum").onchange = e => go(e.target.value);
  }

  /* ---------- LESSONS INDEX ---------- */
  function renderLessons(){
    setBrand("شروح الدروس والملخصات", "من كتاب التربية البدنية");
    renderNav("book");
    app.innerHTML = `
      <div class="page-wrap">
        <div class="panel">
          <div class="kicker">شرح الكتاب</div>
          <h1>وحدات الكرة الطائرة</h1>
          <p>الشروح مأخوذة من الدليل التعليمي للكرة الطائرة في كتاب التربية البدنية PE 101.</p>
          <div class="grid-cards">
            ${PE.units.map(u => `
              <a class="card vis-card" href="#unit/${u.id}">
                <img class="card-thumb" src="assets/art/seq/${({u1:"hist-3",u2:"ready-3",u3:"spike-3",u4:"block-4",u5:"pos-6"})[u.id]}.jpg" alt="">
                <span class="kicker">${u.num}</span>
                <b>${u.title}</b>
                <p>الصفحات ${u.pages.join("، ")}</p>
              </a>`).join("")}
          </div>
          <div class="actions"><a class="btn" href="#moves">شرح الحركات بالسكرول</a><a class="btn ghost" href="#home">الرئيسية</a></div>
        </div>
      </div>`;
  }

  /* ---------- MAPS ---------- */
  function renderMaps(){
    setBrand("الخرائط التفاعلية", "التربية البدنية — نظام المسارات");
    renderNav("book");
    const pins = [
      {id:"u1", left:"22%", top:"70%", title:"تاريخ النشأة"},
      {id:"u2", left:"20%", top:"40%", title:"المهارات الأساسية"},
      {id:"u3", left:"72%", top:"26%", title:"الإرسال والضرب الساحق"},
      {id:"u4", left:"78%", top:"48%", title:"الدفاع وحائط الصد"},
      {id:"u5", left:"72%", top:"72%", title:"القانون والقواعد"}
    ];
    app.innerHTML = `
      <div class="page-wrap plain">
        <div class="panel">
          <div class="kicker">خريطة الوحدات</div>
          <h1>تجوّلي في الملعب التعليمي</h1>
          <p>اضغطي على المحطة لفتح درس الوحدة وصفحات الكتاب.</p>
          <div class="map-view">
            <img class="bg" src="assets/art/maps.jpg" alt="خريطة الملعب التعليمي">
            ${pins.map((p,i) => {
              const u = PE.units[i];
              return `<button type="button" class="map-pin" data-u="${u.id}" style="left:${p.left};top:${p.top}"><span>${u.title}</span><span class="num">${u.num}</span></button>`;
            }).join("")}
          </div>
          <div class="map-pop" id="mapPop" hidden></div>
          <div class="actions"><a class="btn ghost" href="#home">عودة للمخزن</a></div>
        </div>
      </div>`;
    app.querySelectorAll(".map-pin").forEach(btn=>{
      btn.onclick = ()=>{
        const u = PE.units.find(x=>x.id===btn.dataset.u);
        const pics = u.id==="u1" ? PE.visuals.history
          : u.id==="u5" ? PE.visuals.rules
          : PE.skills.filter(s=>s.unit===u.id).map(s=>({img:PE.visuals[s.id].hero, cap:s.title}));
        const pop = $("#mapPop");
        pop.hidden = false;
        pop.innerHTML = `<div class="map-pop-card">
          <button type="button" class="map-pop-x" id="mapPopX">إغلاق</button>
          <h2>${u.title}</h2>
          <div class="step-grid mini">${pics.slice(0,4).map(st=>`<figure class="step-fig"><img src="assets/art/${st.img}" alt=""><figcaption>${st.cap||""}</figcaption></figure>`).join("")}</div>
          <div class="actions"><a class="btn" href="#unit/${u.id}">فتح الدرس</a><a class="btn ghost" href="#book/${u.pages[0]}">صفحة الكتاب</a></div>
        </div>`;
        $("#mapPopX").onclick=()=>{ pop.hidden=true; };
      };
    });
  }

  /* ---------- WORKSHEETS ---------- */
  function shuffle(arr){
    const a = arr.slice();
    for(let i=a.length-1;i>0;i--){
      const j = Math.floor(Math.random()*(i+1));
      [a[i],a[j]] = [a[j],a[i]];
    }
    return a;
  }

  function prepWorksheet(w){
    if(w.type==="mcq"){
      return w.items.map(it => {
        const opts = it.opts.map((t,i)=>({t,i}));
        const sh = shuffle(opts);
        return {q:it.q, opts:sh, a: it.a, correctText: it.opts[it.a]};
      });
    }
    if(w.type==="tf") return w.items.slice();
    if(w.type==="match"){
      const rights = shuffle(w.items.map(it=>it.a));
      return {pairs:w.items, bank:rights};
    }
    return w.items.slice();
  }

  function renderWorksheets(id){
    setBrand("أوراق العمل", "ثانوية سلوى — نظام المسارات");
    renderNav("worksheets");
    if(!id){
      app.innerHTML = `
        <div class="page-wrap">
          <div class="panel">
            <div class="kicker">للطباعة أو الحل على الشاشة</div>
            <h1>أوراق العمل</h1>
            <p>كل ورقة تظهر بنسختين في صفحة A4 واحدة وبينهما خط القص. الخيارات تُبعثر تلقائيًا.</p>
            <div class="ws-list">
              ${PE.worksheets.map(w => `
                <a class="card" href="#worksheets/${w.id}">
                  <b>${w.title}</b>
                  <p>من ${w.source}</p>
                </a>`).join("")}
            </div>
          </div>
        </div>`;
      return;
    }
    const w = PE.worksheets.find(x=>x.id===id) || PE.worksheets[0];
    const data = prepWorksheet(w);
    const copy = (suffix) => renderWsCopy(w, data, suffix);
    app.innerHTML = `
      <div class="page-wrap plain">
        <div class="ws-toolbar no-print">
            <button class="btn" type="button" onclick="window.print()">طباعة الورقة</button>
            <a class="btn ghost" href="#worksheets">كل الأوراق</a>
        </div>
        <div class="ws-sheet">
          ${copy("أ")}
          <div class="cut-line">✂ خط القص</div>
          ${copy("ب")}
        </div>
      </div>`;
    bindWs(w, data);
  }

  function renderWsCopy(w, data, suffix){
    const head = `
      <div class="ws-head">
        <img src="assets/img/logo.png" alt="شعار ثانوية سلوى">
        <div>
          <b>ثانوية سلوى — نظام المسارات</b><br>
          <span>${w.title} · ${w.source}</span>
        </div>
      </div>
      <div class="ws-fields">
        الاسم: <span></span>
        الصف: <span></span>
        التاريخ: <span></span>
      </div>`;
    let body = "";
    const visRow = `<div class="ws-vis">${(PE.visuals.rules||[]).slice(0,0).map(()=>"").join("")}</div>`;
    if(w.type==="mcq"){
      body = `<div class="ws-vis">
        <img src="assets/art/seq/hist-1.jpg" alt="">
        <img src="assets/art/seq/hist-3.jpg" alt="">
      </div>` + data.map((it,i)=>`
        <p><b>${i+1}.</b> ${it.q}</p>
        <div>${it.opts.map((o,j)=>`<label class="q-opt" data-q="${i}" data-i="${o.i}"><input type="radio" name="q${suffix}${i}"> ${["أ","ب","ج"][j]}) ${o.t}</label>`).join("")}</div>
      `).join("");
    } else if(w.type==="tf"){
      body = `<div class="ws-vis">
        <img src="assets/art/seq/ready-3.jpg" alt="">
        <img src="assets/art/seq/block-4.jpg" alt="">
        <img src="assets/art/seq/defense-3.jpg" alt="">
      </div>` + data.map((it,i)=>`
        <p><b>${i+1}.</b> ${it.q}
          <label><input type="radio" name="tf${suffix}${i}" data-q="${i}" data-v="1"> صح</label>
          <label><input type="radio" name="tf${suffix}${i}" data-q="${i}" data-v="0"> خطأ</label>
        </p>`).join("");
    } else if(w.type==="match"){
      const skillImgs = { "وقفة الاستعداد":"seq/ready-3.jpg", "الاستقبال من أسفل بالساعدين":"seq/receive-4.jpg",
        "التمرير من أعلى (الإعداد)":"seq/set-3.jpg", "الإرسال من أسفل":"seq/serve_under-3.jpg",
        "الإرسال من أعلى":"seq/serve_over-4.jpg", "الضربة الهجومية من المنطقة (الأمامية - الخلفية)":"seq/spike-3.jpg",
        "حائط الصد":"seq/block-4.jpg", "الدفاع عن الملعب":"seq/defense-3.jpg" };
      body = `<p>صِلي كل صورة بمهارتها (الخيارات مبعثرة):</p>` +
        data.pairs.map((it,i)=>{
          const src = skillImgs[it.q] || skillImgs[it.a] || "seq/ready-3.jpg";
          return `<p class="ws-match-row"><img src="assets/art/${src}" alt=""><b>${i+1}.</b> ${it.q} …………</p>`;
        }).join("") +
        `<p><b>بنك الكلمات:</b> ${data.bank.map(x=>`«${x}»`).join(" — ")}</p>`;
    } else {
      body = `<div class="ws-vis">
        <img src="assets/art/seq/pos-6.jpg" alt="">
        <img src="assets/art/seq/pos-rot.jpg" alt="">
      </div>` + data.map((it,i)=>`<p><b>${i+1}.</b> ${it.q} <span style="border-bottom:1px dotted #333;min-width:160px;display:inline-block"></span></p>`).join("");
    }
    return `<section class="ws-copy" data-copy="${suffix}">${head}${body}
      <p class="muted" style="font-size:13px;margin-top:8px">إعداد: أ. بروج م. شعيب — ثانوية سلوى - نظام المسارات</p>
    </section>`;
  }

  function bindWs(w, data){
    if(w.type==="mcq"){
      $$(".q-opt").forEach(el=>{
        el.onclick = () => {
          const q = +el.dataset.q, i = +el.dataset.i;
          const group = $$(`.q-opt[data-q="${q}"]`, el.closest(".ws-copy"));
          group.forEach(g=>g.classList.remove("ok","no"));
          el.classList.add(i===data[q].a ? "ok":"no");
        };
      });
    }
  }

  /* ---------- ROUTER ---------- */
  function route(){
    const {page, rest} = parseHash();
    if(window.PEMoves) PEMoves.stop();
    if(page==="home" || page===""){ renderHome(); return; }
    if(page==="unit"){ renderUnit(rest[0]); return; }
    if(page==="book"){ renderBook(rest[0]); return; }
    if(page==="moves"){
      setBrand("شرح الحركات والوقفات", "التربية البدنية — نظام المسارات");
      renderNav("moves");
      if(window.PEMoves) PEMoves.mount(app, rest[0]);
      return;
    }
    if(page==="lessons"){ renderLessons(); return; }
    if(page==="maps"){ renderMaps(); return; }
    if(page==="worksheets"){ renderWorksheets(rest[0]); return; }
    if(page==="sim"){
      setBrand("محاكاة مباراة الكرة الطائرة", "التربية البدنية — نظام المسارات");
      renderNav("sim","sim");
      const mode = rest[0] || "full";
      if(window.PESim) PESim.mount(app, mode);
      return;
    }
    if(page==="games"){
      setBrand("الألعاب والاختبارات", "التربية البدنية — نظام المسارات");
      renderNav("games");
      if(window.PEGames) PEGames.mount(app, rest[0]);
      return;
    }
    renderHome();
  }

  window.addEventListener("hashchange", route);
  if(!location.hash) location.hash = "#home";
  else route();
})();
