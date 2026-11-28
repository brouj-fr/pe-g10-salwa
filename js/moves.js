/* شرح الحركات والوقفات — سكرول يحرّك مقاطع الدروس إطارًا بإطار (GSAP ScrollTrigger) */
window.PEMoves = (function(){
  const N_FRAMES = 30;
  const $ = (s, r) => (r||document).querySelector(s);
  const reduce = () => window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  let cleanup = null;

  function scenes(){
    const sk = id => PE.skills.find(s => s.id===id);
    const st = id => PE.visuals[id].steps.map(x => x.cap);
    const S = [];
    // range: the frames of the clip that really show the movement (the tail where the player just stands again is left out)
    const ZOOM = {ready:1, receive:1, set:1, serve_under:1, serve_over:1, defense:1};
    const add = (id, clip, title, sub, steps, page, chip, range) => S.push({id, clip, title, sub, steps, page, chip:chip||title, range:range||[0,29], zoom:!!ZOOM[clip]});
    add("ready","ready", sk("ready").title, "", st("ready"), sk("ready").page, null, [0,16]);
    add("sidestep","sidestep", PE.visuals.rules[2].cap, "", [PE.visuals.rules[2].cap], 31, null, [0,29]);
    add("receive","receive", sk("receive").title, "", st("receive"), sk("receive").page, null, [0,24]);
    add("set","set", sk("set").title, "", st("set"), sk("set").page, null, [0,24]);
    add("serve_under","serve_under", sk("serve_under").title, "", st("serve_under"), sk("serve_under").page, null, [0,24]);
    add("serve_over","serve_over", sk("serve_over").title, "", st("serve_over"), sk("serve_over").page, null, [0,26]);
    add("spike1","spike_front", "الضربة الهجومية من المنطقة الأمامية", "", st("spike"), sk("spike").page, "الضربة الهجومية — الأمامية", [0,26]);
    add("spike2","spike_back_a", "الضربة الهجومية من المنطقة الخلفية", "", st("spike"), sk("spike").page, "الضربة الهجومية — الخلفية", [0,26]);
    add("block1","block_b", sk("block").title, "", st("block"), sk("block").page, null, [0,26]);
    add("defense","defense", sk("defense").title, "", st("defense").slice(0,3), sk("defense").page, null, [0,26]);
    return S;
  }

  function loadScript(src){
    return new Promise((res, rej) => {
      if(document.querySelector(`script[data-v="${src}"]`)) return res();
      const s = document.createElement("script"); s.src = src; s.dataset.v = src; s.onload = res; s.onerror = rej; document.head.appendChild(s);
    });
  }

  function mount(root, startId){
    if(cleanup) cleanup();
    document.body.classList.add("storymode");
    const S = scenes();
    const RM = reduce();
    root.innerHTML = `
      <div class="mv" id="mv">
        <section class="mv-intro">
          <div class="mv-intro-in">
            <div class="kicker">التربية البدنية · الكرة الطائرة</div>
            <h1>شرح الحركات والوقفات</h1>
            <p>كل حركة تتحرك مع التمرير للأسفل، خطوة بخطوة، مع شرح كل خطوة من الكتاب.</p>
            <div class="mv-chips">${S.map((s,i)=>`<a href="#moves/${s.id}" data-go="${s.id}"><i>${i+1}</i>${s.chip}${s.sub?` <small>${s.sub}</small>`:""}</a>`).join("")}</div>
            <div class="mv-down" aria-hidden="true">▾</div>
          </div>
        </section>
        ${S.map((s,i)=>`
        <section class="mv-scene" id="mv-${s.id}" data-i="${i}" style="--dist:${s.steps.length>1?250:190}vh">
          <div class="mv-stage">
            <canvas class="mv-bg" width="48" height="27"></canvas>
            <div class="mv-fade">
              <canvas class="mv-cv"></canvas>
              <div class="mv-top">
                <span class="mv-count">${i+1} / ${S.length}</span>
                <b>${s.title}</b>${s.sub?`<span class="mv-sub">${s.sub}</span>`:""}
              </div>
              <div class="mv-panel">
                <div class="mv-dots">${s.steps.length>1?s.steps.map(()=>`<i><u></u></i>`).join(""):""}</div>
                <div class="mv-cap"><span class="mv-n">1</span><p>${s.steps[0]}</p></div>
                ${s.steps.length>1?`<div class="mv-of">الخطوة <b>1</b> من ${s.steps.length}</div>`:""}
              </div>
            </div>
          </div>
        </section>`).join("")}
        <section class="mv-end">
          <h2>انتهى شرح الحركات</h2>
          <div class="actions">
            <a class="btn" href="#moves" data-top="1">العودة لأول الشرح</a>
            <a class="btn ghost" href="#lessons">الشروح والملخصات</a>
            <a class="btn ghost" href="#home">عودة للمخزن</a>
          </div>
        </section>
      </div>`;

    const topbar = $("#topbar");
    const setHH = () => document.documentElement.style.setProperty("--hh", (topbar?topbar.offsetHeight:60)+"px");
    setHH(); window.addEventListener("resize", setHH);

    /* ----- frames (lazy, at most 3 scenes in memory) ----- */
    const state = S.map(() => ({frames:null, loaded:0}));
    const lru = [];
    function ensure(i){
      if(i<0 || i>=S.length) return;
      const st = state[i];
      const k = lru.indexOf(i); if(k>=0) lru.splice(k,1); lru.push(i);
      while(lru.length>3){ const old = lru.shift(); state[old].frames = null; state[old].loaded = 0; }
      if(st.frames) return;
      st.frames = new Array(N_FRAMES);
      const order = [0]; for(let f=29; f>0; f-=1) order.push(f===29?29:f); // first, last, then rest
      const R = S[i].range, seq = [R[0],R[1],Math.round((R[0]+R[1])/2)].concat([...Array(R[1]-R[0]+1).keys()].map(k=>R[0]+k));
      const seen = new Set();
      seq.forEach(f => { if(seen.has(f)) return; seen.add(f);
        const im = new Image(); im.decoding = "async";
        im.onload = () => { if(state[i].frames){ state[i].frames[f] = im; state[i].loaded++; dirty[i] = true; kick(); } };
        im.src = `assets/moves/${S[i].clip}-${String(f).padStart(2,"0")}.webp`;
      });
    }
    function frameAt(i, f){
      const fr = state[i].frames; if(!fr) return null;
      if(fr[f]) return fr[f];
      for(let d=1; d<N_FRAMES; d++){ if(fr[f-d]) return fr[f-d]; if(fr[f+d]) return fr[f+d]; }
      return null;
    }

    /* ----- per-scene view ----- */
    const V = S.map((s,i) => {
      const sec = $("#mv-"+s.id, root);
      return {sec, cv:$(".mv-cv",sec), bg:$(".mv-bg",sec), fade:$(".mv-fade",sec), cap:$(".mv-cap p",sec), n:$(".mv-n",sec),
        dots:[...sec.querySelectorAll(".mv-dots i u")], of:$(".mv-of b",sec), tgt:0, cur:0, step:-1, w:0, h:0, active:false};
    });
    const dirty = {};
    function size(v){
      const r = v.cv.getBoundingClientRect(); if(!r.width) return;
      const dpr = Math.min(window.devicePixelRatio||1, 1.5);
      v.w = Math.round(r.width*dpr); v.h = Math.round(r.height*dpr);
      if(v.cv.width!==v.w || v.cv.height!==v.h){ v.cv.width = v.w; v.cv.height = v.h; }
    }
    function draw(i){
      const v = V[i], s = S[i]; size(v);
      if(!v.w) return;
      const clipP = Math.min(1, Math.max(0, (v.cur-0.05)/0.88));
      const R = s.range, f = R[0] + clipP*(R[1]-R[0]), a = Math.floor(f), t = f-a, b = Math.min(R[1], a+1);
      const A = frameAt(i,a), B = frameAt(i,b);
      const ctx = v.cv.getContext("2d"); ctx.clearRect(0,0,v.w,v.h);
      if(!A) return;
      const ar = 16/9, sr = v.w/v.h;
      let dw, dh;
      if(sr >= 1.45){ if(sr>ar){ dw=v.w; dh=v.w/ar; } else { dh=v.h; dw=v.h*ar; } }   // wide stage: fill
      else { dw=v.w; dh=v.w/ar; }                                                          // portrait: fit width
      const dx=(v.w-dw)/2, dy=(v.h-dh)/2;
      const crop = sr < 1.45 && s.zoom;   // portrait close-ups: zoomed window on the centre of the clip
      let win;
      if(crop){ const wh = v.h*0.6, sc = Math.max(wh/360, v.w/640), sw = v.w/sc, sh = Math.min(360, wh/sc);
        win = [(640-sw)/2, 0, sw, sh, 0, (v.h-wh)/2 - v.h*0.02, v.w, sh*sc]; }
      const put = im => crop ? ctx.drawImage(im, win[0],win[1],win[2],win[3],win[4],win[5],win[6],win[7]) : ctx.drawImage(im, dx, dy, dw, dh);
      ctx.globalAlpha = 1; put(A);
      if(B && B!==A && t>0.02){ ctx.globalAlpha = t; put(B); ctx.globalAlpha = 1; }
      const bc = v.bg.getContext("2d"); bc.drawImage(A, 0, 0, 48, 27);
      if(B && B!==A && t>0.02){ bc.globalAlpha = t; bc.drawImage(B,0,0,48,27); bc.globalAlpha = 1; }
      // text + progress
      const n = s.steps.length, si = Math.min(n-1, Math.floor(clipP*n*0.9999));
      if(si!==v.step){ v.step = si; v.cap.textContent = s.steps[si]; v.n.textContent = si+1; if(v.of) v.of.textContent = si+1; v.cap.parentNode.classList.remove("swap"); void v.cap.offsetWidth; v.cap.parentNode.classList.add("swap"); }
      v.dots.forEach((u,k) => { u.style.width = Math.max(0, Math.min(1, clipP*n - k))*100 + "%"; });
      v.fade.style.opacity = RM ? 1 : Math.min(1, v.cur/0.04, (1-v.cur)/0.04 + 0.0001);
    }

    let raf = 0, running = false;
    function tick(){
      let moving = false;
      V.forEach((v,i) => {
        if(!v.active && !dirty[i]) return;
        const d = v.tgt - v.cur;
        if(RM || Math.abs(d) < 0.0006){ if(v.cur!==v.tgt){ v.cur = v.tgt; dirty[i] = true; } }
        else { v.cur += d*0.22; dirty[i] = true; moving = true; }
        if(dirty[i]){ draw(i); dirty[i] = false; }
      });
      raf = (moving || V.some((v,i)=>dirty[i])) ? requestAnimationFrame(tick) : (running=false, 0);
    }
    function kick(){ if(!running){ running = true; raf = requestAnimationFrame(tick); } }

    /* ----- ScrollTrigger ----- */
    const triggers = [];
    let ro = null;
    Promise.all([loadScript("js/vendor/gsap.min.js")]).then(() => loadScript("js/vendor/ScrollTrigger.min.js")).then(() => {
      if(!document.body.classList.contains("storymode")) return;
      gsap.registerPlugin(ScrollTrigger);
      ScrollTrigger.config({ignoreMobileResize:true});
      const hh = () => (topbar?topbar.offsetHeight:60);
      S.forEach((s,i) => {
        const v = V[i];
        triggers.push(ScrollTrigger.create({
          trigger:v.sec, start:() => "top "+hh()+"px", end:"bottom bottom", invalidateOnRefresh:true,
          onUpdate: self => { v.tgt = self.progress; dirty[i] = true; kick(); },
          onToggle: self => { v.active = self.isActive; if(self.isActive){ ensure(i); ensure(i+1); ensure(i-1); dirty[i]=true; kick(); } },
          onRefresh: self => { v.tgt = self.progress; dirty[i] = true; }
        }));
        // preload poster frames shortly before a scene comes on screen
        triggers.push(ScrollTrigger.create({trigger:v.sec, start:"top bottom+=100%", end:"bottom top-=50%",
          onToggle: self => { if(self.isActive){ ensure(i); } }}));
      });
      ScrollTrigger.refresh();
      if(startId && S.some(s=>s.id===startId)) goTo(startId, true);
    });

    function goTo(id, instant){
      const el = $("#mv-"+id, root); if(!el) return;
      const y = el.getBoundingClientRect().top + window.scrollY - (topbar?topbar.offsetHeight:60) + 2;
      window.scrollTo({top:y, behavior: (instant||RM) ? "auto" : "smooth"});
    }
    root.addEventListener("click", e => {
      const a = e.target.closest("a[data-go]");
      if(a){ e.preventDefault(); goTo(a.dataset.go); history.replaceState(null,"","#moves/"+a.dataset.go); }
      const t = e.target.closest("a[data-top]");
      if(t){ e.preventDefault(); window.scrollTo({top:0, behavior: RM?"auto":"smooth"}); }
    });
    ensure(0);

    window.scrollTo(0,0);
    cleanup = () => {
      cancelAnimationFrame(raf); running = false;
      triggers.forEach(t => t.kill());
      window.removeEventListener("resize", setHH);
      document.body.classList.remove("storymode");
      document.documentElement.style.removeProperty("--hh");
      state.forEach(s => s.frames = null);
      cleanup = null;
    };
  }
  function stop(){ if(cleanup) cleanup(); }
  return {mount, stop};
})();
