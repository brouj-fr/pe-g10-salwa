/* لغز الدوران والمراكز */
(function(){
  const P = PESim;
  const NEXT = {1:6, 6:5, 5:4, 4:3, 3:2, 2:1};              // الدوران باتجاه عقارب الساعة: 2←3←4←5←6←1
  const SLOT = {4:[22,56], 3:[50,56], 2:[78,56], 5:[22,93], 6:[50,93], 1:[78,93]};   // x%, y% (feet)
  const LET = ["أ","ب","ج","د","هـ","و"];
  const COL = ["#e0a100","#2f6dff","#1c9b5b","#c45e24","#8a4fd6","#d6457a"];
  const shuf = a => { const b=a.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } return b; };
  const rot = L => { const n=L.slice(); for(let p=1;p<=6;p++) n[NEXT[p]-1]=L[p-1]; return n; };   // L[pos-1] = player id
  const where = (L,id) => L.indexOf(id)+1;
  const LEVELS = ["من يرسل؟","أين تقف المُعدّة؟","دوران بأقل عدد","ترتيب الدوران"];

  P.GAMES.push({
    id:"rotation", title:"لغز الدوران والمراكز", short:"اختيار وتبديل المراكز الستة باتجاه عقارب الساعة", art:["ready",8], art2:["set",18], dom:true,
    goal:"حل 12 تحديًا تكتيكيًا على المراكز الستة في 4 مستويات.",
    how:["الدوران يكون باتجاه عقارب الساعة: كل لاعب ينتقل مركزًا واحدًا (2 ← 1 ← 6 ← 5 ← 4 ← 3 ← 2)، واللاعب المنتقل من 2 إلى 1 هو الذي يرسل.",
         "المستوى 1: لمس اللاعب الذي سيرسل. المستوى 2: لمس المركز الذي ستقف فيه المُعدّة ★. المستوى 3: الضغط على «دوران» بأقل عدد من المرات. المستوى 4: تبديل لاعبَين (باللمس المتتابع أو بالسحب) ليطابق الترتيب المعروض.",
         "الإجابة الصحيحة من أول محاولة تعطي 10 نقاط، وتتابع الإجابات الصحيحة يضيف مكافأة."],
    create(api){
      const dom = api.dom;
      let L=[], r=0, rounds=[], streak=0, sel=null, locked=false, spec=null, presses=0, swaps=0, tk={}, bw=0;
      const dw = n => n===1?"دورة واحدة":n===2?"دورتان":n+" دورات";
      dom.innerHTML = `<div class="rt">
        <div class="rt-q"><span class="rt-lv"></span><p class="rt-text"></p><div class="rt-mini" hidden></div></div>
        <div class="rt-wrap"><div class="rt-board" id="rtB">
          <svg class="rt-court" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            <rect width="100" height="100" fill="#4d8fe6"/><rect width="100" height="40" fill="#e98a5d" opacity="0"/>
            <rect x="0" y="0" width="100" height="8" fill="#c9894a"/>
            <rect x="2" y="9" width="96" height="88" fill="none" stroke="#fff" stroke-width=".8"/>
            <line x1="2" y1="40" x2="98" y2="40" stroke="#fff" stroke-width=".7"/>
            <rect x="0" y="5" width="100" height="5" fill="rgba(255,255,255,.55)"/><rect x="0" y="4" width="100" height="1.4" fill="#fff"/>
          </svg>
          <div class="rt-slots"></div><div class="rt-toks"></div>
          </div><div class="rt-fb" aria-live="polite"></div></div></div>`;
      const board = dom.querySelector("#rtB"), slots = dom.querySelector(".rt-slots"), toks = dom.querySelector(".rt-toks"), qText = dom.querySelector(".rt-text"), lvEl = dom.querySelector(".rt-lv"), fb = dom.querySelector(".rt-fb"), miniEl = dom.querySelector(".rt-mini"), wrap = dom.querySelector(".rt-wrap");
      api.ctl.innerHTML = `<div class="rt-ctl"><button type="button" class="ga-btn" id="rtRot" hidden>دوران ↻</button><button type="button" class="ga-btn alt" id="rtNext" hidden>التحدي التالي ›</button></div>`;
      const bRot = api.ctl.querySelector("#rtRot"), bNext = api.ctl.querySelector("#rtNext");
      for(let p=1;p<=6;p++){ const b=document.createElement("button"); b.type="button"; b.className="rt-slot"; b.dataset.p=p; b.style.left=SLOT[p][0]+"%"; b.style.top=SLOT[p][1]+"%"; b.innerHTML=`<i>${p}</i>`; b.setAttribute("aria-label","المركز "+p); slots.appendChild(b); }
      for(let id=0;id<6;id++){ const d=document.createElement("button"); d.type="button"; d.className="rt-tk"+(id===0?" setter":""); d.dataset.id=id; d.style.setProperty("--c",COL[id]);
        d.innerHTML=`<img alt="" draggable="false" src="assets/sp/ready/08.webp"><b>${LET[id]}</b>${id===0?"<s>★</s>":""}`; d.setAttribute("aria-label", id===0?"المُعدّة ★":"اللاعب "+LET[id]); toks.appendChild(d); tk[id]=d; }

      function place(){ L.forEach((id,i)=>{ const p=i+1; tk[id].style.left=SLOT[p][0]+"%"; tk[id].style.top=SLOT[p][1]+"%"; tk[id].dataset.pos=p; }); }
      function drawMini(target){
        miniEl.hidden = !target; if(!target) return;
        miniEl.innerHTML = `<small>الترتيب الصحيح<br>(المركز 4-3-2 أمامًا و5-6-1 خلفًا)</small><div>` + [4,3,2,5,6,1].map(p=>`<span style="--c:${COL[target[p-1]]}">${LET[target[p-1]]}${target[p-1]===0?"★":""}</span>`).join("") + `</div>`;
      }
      function setFb(kind,txt){ fb.className="rt-fb "+(kind||""); fb.textContent = txt||""; }
      function build(){
        const R=[];
        for(let lv=0;lv<4;lv++) for(let k=0;k<3;k++) R.push({lv});
        return R;
      }
      function newRound(){
        locked=false; sel=null; presses=0; swaps=0; setFb(); bNext.hidden=true; bRot.hidden=true;
        tk && Object.values(tk).forEach(t=>{ t.classList.remove("sel","ok","no"); });
        slots.querySelectorAll(".rt-slot").forEach(s=>s.classList.remove("ok","no","hint"));
        slots.classList.remove("on"); toks.classList.remove("on"); drawMini(null);
        const R=rounds[r]; spec={type:["serve","where","rotate","swap"][R.lv], lv:R.lv};
        lvEl.textContent = `المستوى ${R.lv+1}/4 · ${LEVELS[R.lv]} · التحدي ${(r%3)+1}/3`;
        api.setExtra(`التحدي <strong>${r+1}</strong>/12`);
        L = shuf([0,1,2,3,4,5]);
        if(spec.type==="serve"){
          qText.textContent = "فاز الفريق المستقبِل بالنقطة فاستردّ الإرسال ودار مركزًا واحدًا باتجاه عقارب الساعة. من اللاعب الذي سيرسل؟";
          toks.classList.add("on");
        } else if(spec.type==="where"){
          spec.n = 1+Math.floor(Math.random()*4);
          qText.textContent = `المُعدّة ★ تقف الآن في المركز ${where(L,0)}. بعد ${spec.n===1?"دورة واحدة":spec.n===2?"دورتين":spec.n+" دورات"} باتجاه عقارب الساعة، في أي مركز ستقف؟`;
          slots.classList.add("on");
        } else if(spec.type==="rotate"){
          const cur=where(L,0); let t; do{ t=1+Math.floor(Math.random()*6); }while(t===cur);
          spec.t=t; let q=cur,m=0; while(q!==t){ q=NEXT[q]; m++; } spec.min=m;
          qText.textContent = `المطلوب: نقل المُعدّة ★ من المركز ${cur} إلى المركز ${t} بالضغط على «دوران» بأقل عدد من المرات.`;
          bRot.hidden=false; slots.querySelector(`.rt-slot[data-p="${t}"]`).classList.add("hint");
        } else {
          const T = rot(L); spec.target=T; const B=T.slice(); let a=Math.floor(Math.random()*6), b; do{ b=Math.floor(Math.random()*6); }while(b===a); [B[a],B[b]]=[B[b],B[a]]; L=B;
          qText.textContent = "لاعبان تبادلا مكانيهما بالخطأ. تبديل لاعبَين (باللمس المتتابع أو بالسحب) يعيد الفريق إلى الترتيب الصحيح بعد دوران واحد (3 محاولات كحد أقصى).";
          drawMini(T); toks.classList.add("on");
        }
        place();
      }
      function award(pts,msg){
        locked=true; streak++; const bonus = Math.min(10,2*(streak-1)); api.setScore(api.score+pts+bonus);
        api.sfx("good"); setFb("ok", msg+" +"+(pts+bonus)+(bonus?" (مكافأة التتابع "+bonus+")":""));
        after();
      }
      function fail(msg){ locked=true; streak=0; api.sfx("bad"); setFb("no", msg); after(); }
      function after(){ bNext.hidden=false; bRot.hidden=true; bNext.textContent = r>=11 ? "النتيجة النهائية ›" : "التحدي التالي ›"; bNext.focus && bNext.focus({preventScroll:true}); }
      function doRotate(times,done){
        let i=0; const step=()=>{ L=rot(L); place(); api.sfx("hit"); if(++i<times) api.later(step,api.reduce?10:520); else if(done) api.later(done,api.reduce?10:300); };
        step();
      }
      function answerServe(id){
        if(locked) return; const who = L[1];              // L[pos-1]: position 2 is index 1
        tk[id].classList.add(id===who?"ok":"no"); tk[who].classList.add("ok");
        if(id===who) award(10,"صحيح! اللاعب في المركز 2 ينتقل إلى المركز 1 ويرسل."); else fail("اللاعب الذي في المركز 2 هو الذي ينتقل إلى المركز 1 ويرسل.");
        doRotate(1);
      }
      function answerWhere(p){
        if(locked) return; let q=where(L,0), chain=[q]; for(let i=0;i<spec.n;i++){ q=NEXT[q]; chain.push(q); }
        const ok = p===q; slots.querySelector(`.rt-slot[data-p="${q}"]`).classList.add("ok"); if(!ok) slots.querySelector(`.rt-slot[data-p="${p}"]`).classList.add("no");
        const path = chain.join(" ← ");
        if(ok) award(10,"صحيح! المسار: "+path+"."); else fail("المسار الصحيح: "+path+".");
        doRotate(spec.n);
      }
      function pressRotate(){
        if(locked) return; presses++; L=rot(L); place(); api.sfx("hit");
        if(where(L,0)===spec.t){ const extra=presses-spec.min; const pts=Math.max(3,10-3*extra); slots.querySelector(`.rt-slot[data-p="${spec.t}"]`).classList.add("ok");
          if(extra===0) award(pts,"ممتاز! "+dw(presses)+" هي الأقل."); else { locked=true; streak=0; api.setScore(api.score+pts); api.sfx("good"); setFb("ok","وصلت المُعدّة بعد "+dw(presses)+"، والأقل "+dw(spec.min)+". +"+pts); after(); } }
      }
      function same(a,b){ return a.every((v,i)=>v===b[i]); }
      function swapIds(a,b){ const i=L.indexOf(a), j=L.indexOf(b); [L[i],L[j]]=[L[j],L[i]]; place(); api.sfx("hit"); swaps++;
        if(same(L,spec.target)){ const pts=Math.max(3,10-3*(swaps-1)); if(swaps===1) award(pts,"صحيح! تطابق الترتيب."); else { locked=true; streak=0; api.setScore(api.score+pts); api.sfx("good"); setFb("ok","تطابق الترتيب بعد "+swaps+" تبديلات. +"+pts); after(); } }
        else if(swaps>=3){ L=spec.target.slice(); place(); fail("انتهت المحاولات. هذا هو الترتيب الصحيح بعد دوران واحد."); } }
      function tokTap(id){
        if(locked) return;
        if(spec.type==="serve") return answerServe(id);
        if(spec.type==="swap"){
          if(sel===null){ sel=id; tk[id].classList.add("sel"); }
          else if(sel===id){ tk[id].classList.remove("sel"); sel=null; }
          else { const a=sel; tk[a].classList.remove("sel"); sel=null; swapIds(a,id); }
        }
      }
      // pointer: tap or drag from one token onto another
      let downId=null;
      toks.addEventListener("pointerdown", e=>{ const t=e.target.closest(".rt-tk"); if(!t||locked) return; downId=+t.dataset.id; if(spec.type==="swap" && sel===null){ sel=downId; tk[downId].classList.add("sel"); downId="drag"+downId; } e.preventDefault(); });
      const onWinUp = e=>{
        if(downId===null) return; const was=downId; downId=null;
        const el=document.elementFromPoint(e.clientX,e.clientY); const t=el&&el.closest&&el.closest(".rt-tk"); if(!t||locked) return;
        const id=+t.dataset.id;
        if(typeof was==="string"){ const from=+was.slice(4); if(id!==from){ tk[from].classList.remove("sel"); sel=null; swapIds(from,id);} /* same token: stays selected (tap) */ }
        else tokTap(id);
      };
      window.addEventListener("pointerup", onWinUp);
      slots.addEventListener("click", e=>{ const s=e.target.closest(".rt-slot"); if(s && spec.type==="where") answerWhere(+s.dataset.p); });
      bRot.onclick = pressRotate;
      bNext.onclick = () => { if(r>=11){ api.end("اكتملت التحديات"); return; } r++; newRound(); };

      function layout(){
        const rc = wrap.getBoundingClientRect(); const availH = rc.height - (fb.offsetHeight||0) - 4, availW = rc.width;
        bw = Math.max(120, Math.min(availW, availH*1.3)); board.style.width = bw+"px"; board.style.height = (bw/1.3)+"px";
        board.style.setProperty("--u", (bw/1.3/100)+"px");
      }
      return { reset(){ r=0; streak=0; rounds=build(); layout(); newRound(); },
        resize(){ layout(); },
        key(k,down){ if(!down) return; if(k==="Enter"||k===" "){ if(!bNext.hidden) bNext.click(); else if(!bRot.hidden) bRot.click(); } if(k==="ArrowRight"&&!bRot.hidden) bRot.click(); },
        update(){}, destroy(){ window.removeEventListener('pointerup', onWinUp); }, _state(){ return {L,spec,r,streak,locked}; }, _tok:tokTap, _slot:answerWhere, _rot:pressRotate, _next(){bNext.click();}, _swap:swapIds };
    }
  });
})();
