/* ألعاب الكرة الطائرة — 3 ألعاب: تحدي الاستقبال، قناصة الإرسال والساحق، لغز الدوران والمراكز.
   الرسومات: لقطات من ملفات الـ GIF المرفوعة (مقصوصة بلا خلفية) + ملعب مرسوم بأسلوب مسطّح. */
window.PESim = (function(){
  const $ = (s, r) => (r||document).querySelector(s);
  const clamp = (v,a,b) => Math.max(a, Math.min(b,v));
  const lerp = (a,b,t) => a+(b-a)*t;
  const RM = () => !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  const store = (k,v) => { try{ if(v===undefined) return localStorage.getItem(k); localStorage.setItem(k,String(v)); }catch(e){ return null; } };
  const hsGet = g => +(store("pe_hs_"+g)||0);

  /* ---------- sprites cut from the GIF frames ---------- */
  const SPM = {
    ready:{w:169,h:335,stand:328,f:[4,6,8,10,12]},
    receive:{w:232,h:338,stand:317,f:[0,2,4,6,8,10,12,14,16,18,20,22,24]},
    set:{w:196,h:340,stand:292,f:[0,18,20]},
    serve_over:{w:194,h:303,stand:292,f:[8,10,12,14,16,18,20,22]},
    spike_front:{w:166,h:303,stand:225,f:[0,2,4,6,8,10,12,14,16,18,20,22,24,26]},
    block_b:{w:190,h:354,stand:280,f:[0,4,8,10,12,22,26]}
  };
  const IM = {};
  const pad = n => String(n).padStart(2,"0");
  function preload(){
    Object.keys(SPM).forEach(c => SPM[c].f.forEach(f => { const k=c+f; if(!IM[k]){ const i=new Image(); i.src=`assets/sp/${c}/${pad(f)}.webp`; IM[k]=i; } }));
    if(!IM.ball){ const b=new Image(); b.src="assets/art/icons/ball.png"; IM.ball=b; }
  }
  /* draw a sprite: feet centre (cx,gy), the standing character is charH px tall */
  function sprite(ctx, clip, f, cx, gy, charH, o){
    o = o||{};
    const m = SPM[clip], img = IM[clip+f]; if(!img || !img.complete || !img.naturalWidth) return;
    const k = charH/m.stand, dw = m.w*k, dh = m.h*k;
    ctx.save();
    if(o.alpha!==undefined) ctx.globalAlpha = o.alpha;
    if(o.tint) ctx.filter = o.tint;
    if(o.flip){ ctx.translate(cx,0); ctx.scale(-1,1); ctx.drawImage(img, -dw/2, gy-dh, dw, dh); }
    else ctx.drawImage(img, cx-dw/2, gy-dh, dw, dh);
    ctx.restore();
    return {dw,dh};
  }
  function ball(ctx,x,y,r,rot){
    const b = IM.ball; ctx.save(); ctx.translate(x,y); ctx.rotate(rot||0);
    if(b && b.complete && b.naturalWidth) ctx.drawImage(b,-r,-r,r*2,r*2);
    else { ctx.fillStyle="#f6d44b"; ctx.beginPath(); ctx.arc(0,0,r,0,7); ctx.fill(); }
    ctx.restore();
  }

  /* ---------- sound (WebAudio synth) ---------- */
  const Snd = {
    ctx:null, muted: store("pe_mute")==="1",
    init(){ try{ if(!this.ctx) this.ctx = new (window.AudioContext||window.webkitAudioContext)(); if(this.ctx.state==="suspended") this.ctx.resume(); }catch(e){} },
    env(g,t0,d,v){ g.gain.setValueAtTime(.0001,t0); g.gain.exponentialRampToValueAtTime(v,t0+.015); g.gain.exponentialRampToValueAtTime(.0001,t0+d); },
    tone(f,t0,d,type,v,f2){ const c=this.ctx; if(!c) return; const o=c.createOscillator(), g=c.createGain(); o.type=type||"sine";
      o.frequency.setValueAtTime(f,t0); if(f2) o.frequency.exponentialRampToValueAtTime(f2,t0+d); o.connect(g); g.connect(c.destination); this.env(g,t0,d,v||.2); o.start(t0); o.stop(t0+d+.02); },
    noise(t0,d,v,lp){ const c=this.ctx; if(!c) return; const n=Math.floor(c.sampleRate*d), buf=c.createBuffer(1,n,c.sampleRate), a=buf.getChannelData(0);
      for(let i=0;i<n;i++) a[i]=(Math.random()*2-1)*(1-i/n); const s=c.createBufferSource(); s.buffer=buf; const fl=c.createBiquadFilter(); fl.type="lowpass"; fl.frequency.value=lp||900;
      const g=c.createGain(); s.connect(fl); fl.connect(g); g.connect(c.destination); this.env(g,t0,d,v||.35); s.start(t0); },
    play(kind){
      if(this.muted) return; this.init(); const c=this.ctx; if(!c) return; const t=c.currentTime;
      if(kind==="hit"){ this.noise(t,.12,.45,700); this.tone(150,t,.12,"sine",.35,60); }
      else if(kind==="whistle"){ this.tone(2300,t,.18,"sine",.12,2700); this.tone(2650,t+.2,.22,"sine",.12,2300); }
      else if(kind==="good"){ [523,659,784,1047].forEach((f,i)=>this.tone(f,t+i*.07,.18,"triangle",.18)); }
      else if(kind==="bad"){ this.tone(300,t,.28,"sawtooth",.14,110); this.noise(t,.18,.2,400); }
      else if(kind==="tick"){ this.tone(900,t,.05,"square",.06); }
    },
    toggle(){ this.muted = !this.muted; store("pe_mute", this.muted?"1":"0"); }
  };

  /* ---------- shell (hud, overlays, loop, input) ---------- */
  let stopFn = null;
  function stop(){ if(stopFn) stopFn(); }

  function hub(root){
    const G = GAMES;
    root.innerHTML = `
    <div class="ga ga-hub">
      <div class="ga-hubhead"><h1>ألعاب الكرة الطائرة</h1><p>3 ألعاب سريعة من دروس المهارات. الأعلى نتيجةً يُحفظ تلقائيًا على هذا الجهاز.</p></div>
      <div class="ga-cards">
        ${G.map(g=>`<a class="ga-card ${g.id}" href="#sim/${g.id}">
          <div class="ga-art"><img alt="" src="assets/sp/${g.art[0]}/${pad(g.art[1])}.webp" draggable="false">${g.art2?`<img class="b" alt="" src="assets/sp/${g.art2[0]}/${pad(g.art2[1])}.webp" draggable="false">`:""}<i class="ball"></i></div>
          <div class="ga-txt"><b>${g.title}</b><span>${g.short}</span><em>الأعلى: <strong>${hsGet(g.id)}</strong></em></div>
          <u>ابدأ</u></a>`).join("")}
      </div>
    </div>`;
    stopFn = () => { stopFn = null; };
  }

  function mount(root, mode){
    stop(); document.body.classList.add("gamemode"); preload();
    const G = GAMES.find(g => g.id===mode);
    if(!G){ hub(root); return; }
    root.innerHTML = `
    <div class="ga">
      <div class="ga-hud">
        <a class="ga-back" href="#sim" aria-label="كل الألعاب">‹ الألعاب</a>
        <b class="ga-title">${G.title}</b>
        <span class="ga-chip">النقاط <strong id="gaScore">0</strong></span>
        <span class="ga-chip">الأعلى <strong id="gaBest">${hsGet(G.id)}</strong></span>
        <span class="ga-chip ga-extra" id="gaExtra"></span>
        <span class="ga-sp"></span>
        <button type="button" class="ga-ib" id="gaPause" aria-label="إيقاف مؤقت">⏸</button>
        <button type="button" class="ga-ib" id="gaRestart" aria-label="إعادة اللعبة">↻</button>
        <button type="button" class="ga-ib" id="gaSnd" aria-label="الصوت">${Snd.muted?"🔇":"🔊"}</button>
      </div>
      <div class="ga-stage" id="gaStage">${G.dom?`<div class="ga-dom" id="gaDom"></div>`:`<canvas id="gaCv"></canvas>`}<div class="ga-ov" id="gaOv"></div></div>
      <div class="ga-ctl" id="gaCtl"></div>
    </div>`;
    const st = $("#gaStage",root), cv = $("#gaCv",root), ov = $("#gaOv",root), ctl = $("#gaCtl",root);
    const ctx = cv ? cv.getContext("2d") : null;
    const reduce = RM();
    let phase = "start", raf = 0, last = 0, W = 0, H = 0, score = 0, ctrl = null, dead = false;
    const timers = new Set();
    const later = (fn,ms) => { const id=setTimeout(()=>{timers.delete(id);fn();},ms); timers.add(id); return id; };

    const api = {
      reduce, ctx, stage:st, ctl, dom:$("#gaDom",root), sfx:k=>Snd.play(k), later,
      get w(){return W;}, get h(){return H;},
      setScore(n){ score = n; $("#gaScore",root).textContent = n; },
      get score(){ return score; },
      setExtra(html){ $("#gaExtra",root).innerHTML = html; },
      end(title){ finish(title); },
      phase(){ return phase; }
    };
    function overlay(html){ ov.innerHTML = html; ov.className = "ga-ov show"; }
    function hideOv(){ ov.className = "ga-ov"; ov.innerHTML = ""; }
    function startScreen(){
      phase = "start";
      overlay(`<div class="ga-card2"><h2>${G.title}</h2>
        <p class="goal"><b>الهدف:</b> ${G.goal}</p>
        <ul class="how">${G.how.map(x=>`<li>${x}</li>`).join("")}</ul>
        <p class="best">الأعلى: <b>${hsGet(G.id)}</b></p>
        <button type="button" class="ga-btn" id="gaGo">بدء اللعب</button></div>`);
      $("#gaGo",root).onclick = () => { Snd.init(); begin(); };
    }
    function begin(){
      hideOv(); api.setScore(0); ctrl.reset(); phase = "play"; Snd.play("whistle"); last = performance.now();
      $("#gaPause",root).textContent = "⏸";
    }
    function pause(on){
      if(phase!=="play" && phase!=="pause") return;
      if(on===undefined) on = phase==="play";
      if(on){ phase = "pause"; $("#gaPause",root).textContent = "▶";
        overlay(`<div class="ga-card2"><h2>إيقاف مؤقت</h2><div class="row"><button type="button" class="ga-btn" id="gaResume">متابعة</button><button type="button" class="ga-btn alt" id="gaAgain">إعادة اللعبة</button></div></div>`);
        $("#gaResume",root).onclick = () => pause(false); $("#gaAgain",root).onclick = () => begin(); }
      else { phase = "play"; hideOv(); $("#gaPause",root).textContent = "⏸"; last = performance.now(); }
    }
    function finish(title){
      if(phase==="over") return; phase = "over";
      const best = hsGet(G.id), rec = score>best;
      if(rec){ store("pe_hs_"+G.id, score); $("#gaBest",root).textContent = score; }
      Snd.play(rec?"good":"bad");
      overlay(`<div class="ga-card2"><h2>${title||"انتهت اللعبة"}</h2>
        <p class="big">النقاط: <b>${score}</b></p>
        <p class="best">${rec?"رقم قياسي جديد!":"الأعلى: <b>"+best+"</b>"}</p>
        <div class="row"><button type="button" class="ga-btn" id="gaAgain">إعادة اللعب</button><a class="ga-btn alt" href="#sim">كل الألعاب</a></div></div>`);
      $("#gaAgain",root).onclick = () => begin();
    }

    function resize(){
      const r = st.getBoundingClientRect(); W = Math.max(1,Math.round(r.width)); H = Math.max(1,Math.round(r.height));
      if(cv){ const d = Math.min(window.devicePixelRatio||1, 2); cv.width = W*d; cv.height = H*d; cv.style.width = W+"px"; cv.style.height = H+"px"; ctx.setTransform(d,0,0,d,0,0); }
      if(ctrl && ctrl.resize) ctrl.resize(W,H);
    }
    const ro = new ResizeObserver(resize); ro.observe(st);
    function frame(now){
      if(dead) return; raf = requestAnimationFrame(frame);
      const dt = Math.min(.05, (now-last)/1000); last = now;
      if(phase==="play" && ctrl.update) ctrl.update(dt);
      if(ctx && ctrl.draw) ctrl.draw(ctx, W, H);
    }
    /* input */
    const rel = e => { const r = st.getBoundingClientRect(); return {x:e.clientX-r.left, y:e.clientY-r.top}; };
    const onDown = e => { if(ctrl.pointer && phase==="play"){ const p=rel(e); try{ st.setPointerCapture(e.pointerId); }catch(_){} ctrl.pointer("down",p.x,p.y,e); } };
    const onMove = e => { if(ctrl.pointer && phase==="play"){ const p=rel(e); ctrl.pointer("move",p.x,p.y,e); } };
    const onUp = e => { if(ctrl.pointer && phase==="play"){ const p=rel(e); ctrl.pointer("up",p.x,p.y,e); } };
    if(cv){ st.addEventListener("pointerdown",onDown); st.addEventListener("pointermove",onMove); st.addEventListener("pointerup",onUp); st.addEventListener("pointercancel",onUp); }
    const keyset = new Set(["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"," ","Enter","a","d","A","D"]);
    const onKey = down => e => {
      if(e.key==="Escape" || e.key==="p" || e.key==="P"){ if(down) pause(); return; }
      if(phase!=="play") { if(down && phase==="start" && (e.key==="Enter"||e.key===" ")){ e.preventDefault(); Snd.init(); begin(); } return; }
      if(keyset.has(e.key)){ e.preventDefault(); if(ctrl.key) ctrl.key(e.key, down); }
    };
    const kd = onKey(true), ku = onKey(false);
    document.addEventListener("keydown",kd); document.addEventListener("keyup",ku);
    $("#gaPause",root).onclick = () => pause();
    $("#gaRestart",root).onclick = () => { if(phase==="start"){ Snd.init(); } begin(); };
    $("#gaSnd",root).onclick = e => { Snd.toggle(); e.currentTarget.textContent = Snd.muted?"🔇":"🔊"; Snd.play("tick"); };
    const onVis = () => { if(document.hidden && phase==="play") pause(true); };
    document.addEventListener("visibilitychange", onVis);

    ctrl = G.create(api);
    resize(); startScreen();
    if(ctx){ last = performance.now(); raf = requestAnimationFrame(frame); }
    stopFn = () => {
      dead = true; cancelAnimationFrame(raf); ro.disconnect(); timers.forEach(clearTimeout);
      document.removeEventListener("keydown",kd); document.removeEventListener("keyup",ku); document.removeEventListener("visibilitychange",onVis);
      if(ctrl && ctrl.destroy) ctrl.destroy();
      document.body.classList.remove("gamemode"); stopFn = null;
    };
    window.__ga = {api, get ctrl(){return ctrl;}, begin, pause, get phase(){return phase;}};
  }

  /* ---------- background art (flat gym) ---------- */
  function gym(ctx,w,h,floorY){
    const g = ctx.createLinearGradient(0,0,0,floorY); g.addColorStop(0,"#dfeaf7"); g.addColorStop(1,"#f6efe2");
    ctx.fillStyle = g; ctx.fillRect(0,0,w,floorY);
    ctx.fillStyle = "#3a6fd1"; ctx.fillRect(0,floorY-h*0.16,w,h*0.16);               // blue wall band
    ctx.fillStyle = "rgba(255,255,255,.55)";                                            // windows
    const ww = w/7; for(let i=0;i<6;i++){ ctx.fillRect(i*ww+ww*0.25, h*0.07, ww*0.5, h*0.16); }
    ctx.fillStyle = "#c9894a"; ctx.fillRect(0,floorY,w,h-floorY);                       // wood floor
    ctx.fillStyle = "rgba(255,255,255,.18)"; for(let y=floorY+6;y<h;y+=Math.max(10,h*0.04)) ctx.fillRect(0,y,w,2);
  }

  const GAMES = [];
  return {mount, stop, GAMES, SPM, sprite, ball, Snd, gym, clamp, lerp, hsGet, store, RM, pad};
})();
