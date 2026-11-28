/* محاكاة مباراة الكرة الطائرة — سلوى (أزرق) ضد حولي (برتقالي) */
window.PESim = (function(){
  const POSES = {ready:"ready", pass:"receive", set:"set", serve:"serve_oh",
    serve_under:"pass", spike:"spike", block:"block", dig:"dig", jump:"jump"};

  // Court percent positions inside the court image (0-100 of the stage).
  // Salwa (near/blue, attacking up): front row at top of blue half, back at bottom.
  // Their right = screen right: 4 left, 3 mid, 2 right (front); 5 left, 6 mid, 1 right (back).
  // Hawalli (far/orange, facing us): their right = screen left: 2 left, 3 mid, 4 right (front/near net);
  // 1 left, 6 mid, 5 right (back/top).
  const LAYOUT = {
    salwa: { // y larger = closer to camera; 3 front / 3 back inside the court
      4:{x:28,y:58}, 3:{x:50,y:56}, 2:{x:72,y:58},
      5:{x:26,y:80}, 6:{x:50,y:82}, 1:{x:74,y:80}
    },
    haw: {
      2:{x:32,y:42}, 3:{x:50,y:41}, 4:{x:68,y:42},
      1:{x:36,y:27}, 6:{x:50,y:25}, 5:{x:64,y:27}
    }
  };

  function el(html){ const t=document.createElement("div"); t.innerHTML=html.trim(); return t.firstChild; }

  function mount(root, mode){
    mode = mode || "full";
    const state = {
      mode,
      score:{salwa:0, haw:0},
      set:1,
      serving:"salwa",
      phase:"serve", // serve, receive, set, spike, block, point
      skill: mode==="block" ? "block" : (mode==="serve" ? "serve" : "serve"),
      power: 70,
      angle: 50,
      rot:{salwa:[1,2,3,4,5,6], haw:[1,2,3,4,5,6]}, // current occupant by slot? we'll store position numbers as they stand
      // actually store array of player-slot mapping: positions 1-6 for each team
      anim:null,
      locked:false, played:false
    };
    // For rotation mode we start in standard order
    root.innerHTML = "";
    const wrap = el(`<div class="sim-wrap"></div>`);
    const instr = el(`<div class="instr"><p id="simMsg"></p><button class="btn-go" type="button" id="simGo">تنفيذ الضربة</button></div>`);
    const body = el(`<div class="sim-body"></div>`);

    body.innerHTML = `
      <div>
        <div class="side-card" id="scoreCard">
          <h3>لوحة النتيجة</h3>
          <div class="score-row salwa"><i class="bar b"></i><span class="pill"><span class="val" id="scSalwa">0</span><span class="name">فريق سلوى</span></span></div>
          <div class="score-row haw"><i class="bar o"></i><span class="pill"><span class="val" id="scHaw">0</span><span class="name">فريق حولي</span></span></div>
          <span class="set-pill">الشوط <span id="scSet">1</span></span>
        </div>
        <div class="side-card" style="margin-top:12px" id="gaugeCard">
          <h3>مؤشر الضربة</h3>
          <div class="gauge-wrap">
            <div class="gauge">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle cx="60" cy="60" r="48" fill="none" stroke="#edf0f5" stroke-width="12"/>
                <circle id="gArc" cx="60" cy="60" r="48" fill="none" stroke="#2f6dff" stroke-width="12"
                  stroke-linecap="round" stroke-dasharray="301.6" stroke-dashoffset="90"/>
              </svg>
              <div class="val"><b id="gPow">70%</b><span>القوة</span></div>
            </div>
            <div class="angle-lbl">زاوية <span id="gAng">50</span>°</div>
            <input id="powRange" type="range" min="20" max="100" value="70" style="width:100%;accent-color:#2f6dff;margin-top:8px">
            <input id="angRange" type="range" min="20" max="80" value="50" style="width:100%;accent-color:#e8783a">
          </div>
        </div>
      </div>
      <div class="court-box">
        <div class="court-stage" id="stage">
          <img class="court-bg" src="assets/art/court-play.png" alt="ملعب الكرة الطائرة">
          <div class="team-lbl haw">فريق حولي</div>
          <div class="team-lbl salwa">فريق سلوى</div>
          <canvas id="simCv" width="1280" height="720" style="touch-action:none"></canvas>
          <img class="next-pointer" id="ptr" src="assets/art/icons/pointer.png" alt="" hidden>
        </div>
      </div>
      <div>
        <div class="side-card" id="basketCard">
          <h3>سلة المهارات</h3>
          <div class="skill-list" id="skillList"></div>
        </div>
      </div>`;

    wrap.appendChild(instr);
    wrap.appendChild(body);
    root.appendChild(wrap);

    // Rotation-only tweaks
    if(mode==="rotation"){
      instr.querySelector("#simGo").textContent = "دوران باتجاه عقارب الساعة";
      body.querySelector("#gaugeCard").style.display = "none";
    }

    const cv = body.querySelector("#simCv");
    const ctx = cv.getContext("2d");
    const imgs = {atlas: load("assets/art/players.png"), ball: load("assets/art/icons/ball.png")};
    const CELL = 160;

    function load(src){ const i=new Image(); i.src=src; return i; }

    function sprite(team, pose, idx){
      // atlas: row0 salwa ready 0-5, row1 haw ready, row2 salwa skills, row3 haw skills
      const skills = ["pass","set","receive","serve_oh","spike","block","dig","jump"];
      let r,c;
      if(pose==="ready"){ r = team==="salwa"?0:1; c = idx%6; }
      else {
        r = team==="salwa"?2:3;
        const map = {pass:0, set:1, receive:2, serve_oh:3, spike:4, block:5, dig:6, jump:7, serve:3};
        c = map[pose] ?? 0;
      }
      return {r,c};
    }

    // 6 players per team, face index 0-5
    const players = [];
    function resetPlayers(){
      players.length = 0;
      for(const team of ["salwa","haw"]){
        for(let pos=1; pos<=6; pos++){
          players.push({
            team, pos, face: (team==="salwa"?pos-1:(pos+1)%6),
            pose:"ready", x:0, y:0, z:0, scale:1
          });
        }
      }
      place();
    }
    function place(){
      players.forEach(p=>{
        const L = p.team==="salwa" ? LAYOUT.salwa : LAYOUT.haw;
        const s = L[p.pos];
        p.x = s.x; p.y = s.y;
        const back = (p.pos===1 || p.pos===5 || p.pos===6);
        if(p.team==="salwa") p.scale = back ? 0.80 : 0.74;
        else p.scale = back ? 0.62 : 0.70;
      });
    }

    const skillList = body.querySelector("#skillList");
    skillList.innerHTML = PE.skillBasket.map(s => `
      <button type="button" class="skill-btn" data-id="${s.id}">
        <span class="hint-dot"></span>
        <span>${s.name}</span>
        <span class="ico"><img src="assets/art/${s.icon}" alt=""></span>
      </button>`).join("");

    function selectSkill(id, user){
      state.skill = id;
      skillList.querySelectorAll(".skill-btn").forEach(b=>{
        b.classList.toggle("active", b.dataset.id===id);
        b.classList.remove("hint");
      });
      // After a skill is chosen, point at the execute button — beside it, not on the label
      placePointerOnGo();
    }
    skillList.addEventListener("click", e=>{
      const b = e.target.closest(".skill-btn");
      if(b) selectSkill(b.dataset.id, true);
    });

    function setGauge(p,a){
      state.power = +p; state.angle = +a;
      $("#gPow", body).textContent = state.power + "%";
      $("#gAng", body).textContent = String(state.angle);
      const circ = 2*Math.PI*48;
      const off = circ * (1 - state.power/100);
      $("#gArc", body).style.strokeDashoffset = off;
    }
    body.querySelector("#powRange").oninput = e => setGauge(e.target.value, state.angle);
    body.querySelector("#angRange").oninput = e => setGauge(state.power, e.target.value);
    setGauge(70,50);

    function msg(t){ wrap.querySelector("#simMsg").textContent = t; }
    function placePointer(el, mode){
      const ptr = wrap.querySelector("#ptr");
      if(!ptr || !el) return;
      ptr.hidden = false;
      ptr.classList.add("show");
      ptr.style.position = "absolute";
      el.style.position = "relative";
      if(ptr.parentElement !== el) el.appendChild(ptr);
      ptr.style.right = "auto";
      ptr.style.transform = "";
      if(mode==="above"){
        // sit to the left of the hinted skill, rotated to point at it (won't cover names)
        ptr.style.left = "-42px";
        ptr.style.top = "50%";
        ptr.classList.remove("point-at-btn");
        ptr.classList.add("point-at-skill");
      } else {
        ptr.classList.remove("point-at-skill");

        // sit to the right of تنفيذ الضربة, rotated to point at the button, never covering the text
        ptr.style.left = "calc(100% + 8px)";
        ptr.style.top = "50%";
        ptr.classList.add("point-at-btn");
      }
    }
    function placePointerOnGo(){
      const go = wrap.querySelector("#simGo");
      placePointer(go, "beside");
    }
    function hintSkill(id){
      skillList.querySelectorAll(".skill-btn").forEach(b=>b.classList.toggle("hint", b.dataset.id===id));
      const btn = skillList.querySelector(`.skill-btn[data-id="${id}"]`);
      if(btn) placePointer(btn, "above");
    }
    function updateScore(){
      body.querySelector("#scSalwa").textContent = String(state.score.salwa);
      body.querySelector("#scHaw").textContent = String(state.score.haw);
      body.querySelector("#scSet").textContent = String(state.set);
    }

    const ball = {x:50, y:82, vis:false, path:null, t:0, target:null};

    function drawTarget(tx, ty){
      const w=cv.width, h=cv.height;
      const x=tx/100*w, y=ty/100*h;
      ctx.save();
      ctx.strokeStyle="#f0c43a"; ctx.fillStyle="rgba(240,196,58,0.15)";
      ctx.lineWidth=3;
      ctx.setLineDash([7,6]);
      ctx.beginPath(); ctx.arc(x,y,28,0,Math.PI*2); ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(x,y,16,0,Math.PI*2); ctx.stroke();
      ctx.beginPath(); ctx.arc(x,y,5,0,Math.PI*2); ctx.fillStyle="#f0c43a"; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x-34,y); ctx.lineTo(x+34,y); ctx.moveTo(x,y-34); ctx.lineTo(x,y+34); ctx.stroke();
      ctx.restore();
    }
    function drawPath(path){
      if(!path) return;
      const w=cv.width, h=cv.height;
      const x0=path.x0/100*w, y0=path.y0/100*h, x1=path.x1/100*w, y1=path.y1/100*h;
      const mx=(x0+x1)/2, my=(y0+y1)/2 - (path.arc||12)/100*h*2.2;
      ctx.save();
      ctx.strokeStyle="#f0c43a"; ctx.lineWidth=3; ctx.setLineDash([10,8]); ctx.lineCap="round";
      ctx.beginPath(); ctx.moveTo(x0,y0); ctx.quadraticCurveTo(mx,my,x1,y1); ctx.stroke();
      ctx.restore();
    }
    function draw(){
      const w=cv.width, h=cv.height;
      ctx.clearRect(0,0,w,h);
      if(ball.path) drawPath(ball.path);
      if(ball.target) drawTarget(ball.target.x, ball.target.y);
      // draw players back-to-front (smaller y first)
      const list = players.slice().sort((a,b)=>a.y-b.y);
      if(imgs.atlas.complete){
        list.forEach(p=>{
          const {r,c} = sprite(p.team, p.pose, p.face);
          const px = p.x/100*w, py = p.y/100*h;
          const sc = p.scale * (p.pose==="spike" || p.pose==="block" ? 1.08 : 1);
          const dw = 160*sc, dh = 200*sc;
          // contact shadow under the feet
          ctx.save();
          ctx.fillStyle = "rgba(30,20,10,0.28)";
          ctx.beginPath();
          ctx.ellipse(px, py+2, dw*0.30, Math.max(5, dh*0.07), 0, 0, Math.PI*2);
          ctx.fill();
          ctx.restore();
          ctx.drawImage(imgs.atlas, c*CELL, r*CELL, CELL, CELL, px-dw/2, py-dh*0.92 + (p.z||0), dw, dh);
          // number badge at the feet
          const col = p.team==="salwa" ? "#2f6dff" : "#e8783a";
          const rad = p.team==="salwa" ? 11 : 9;
          const bx = px, by = py + 4;
          ctx.beginPath();
          ctx.arc(bx, by, rad, 0, Math.PI*2);
          ctx.fillStyle = col; ctx.fill();
          ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
          ctx.fillStyle = "#fff";
          ctx.font = "bold " + (rad+4) + "px Tajawal,sans-serif";
          ctx.textAlign = "center"; ctx.textBaseline = "middle";
          ctx.fillText(String(p.pos), bx, by+1);
        });
      }
      if(ball.vis && imgs.ball.complete){
        const bx=ball.x/100*w, by=ball.y/100*h;
        ctx.drawImage(imgs.ball, bx-22, by-22, 44, 44);
      }
    }

    function animateTo(p, pose, dur=400){
      p.pose = pose;
    }

    function flyBall(x0,y0,x1,y1,dur, arc, done){
      ball.vis = true; ball.t=0;
      ball.path = {x0,y0,x1,y1,arc:arc||12};
      ball.target = {x:x1,y:y1};
      const t0 = performance.now();
      function step(now){
        const k = Math.min(1, (now-t0)/dur);
        ball.x = x0 + (x1-x0)*k;
        ball.y = y0 + (y1-y0)*k - Math.sin(k*Math.PI)*(arc||12);
        draw();
        if(k<1) requestAnimationFrame(step);
        else { if(done) done(); }
      }
      requestAnimationFrame(step);
    }

    function inRange(){
      // good serve/spike if power 45-90 and angle 35-70
      return state.power>=45 && state.power<=90 && state.angle>=35 && state.angle<=70;
    }

    function find(team, pos){ return players.find(p=>p.team===team && p.pos===pos); }

    function resetPoses(){ players.forEach(p=>{ p.pose="ready"; p.z=0; }); }

    function startPhase(){
      resetPoses();
      ball.vis=false;
      if(mode==="rotation"){
        msg("مراكز الفريقين حسب الكتاب: 1 خلفي أيمن، 2 أمامي أيمن، 3 أمامي أوسط، 4 أمامي أيسر، 5 خلفي أيسر، 6 خلفي أوسط. اضغطي «دوران» عندما يفوز المستقبل بالتداول.");
        hintSkill("");
        draw(); return;
      }
      if(mode==="serve"){
        state.phase="serve";
        selectSkill("serve");
        hintSkill("serve");
        const srv = find("salwa", 1);
        if(srv) srv.pose="serve_oh";
        msg("دور فريق سلوى (الأزرق): اختاري «إرسال» من السلة، اضبطي القوة والزاوية، ثم اضغطي تنفيذ الضربة من خلف خط النهاية.");
        draw(); return;
      }
      if(mode==="block"){
        state.phase="block";
        selectSkill("block");
        hintSkill("block");
        msg("دور فريق سلوى (الأزرق): لاعبة حولي ستنفّذ ضربة هجومية. اختاري «حائط الصد» وارتقي في التوقيت المناسب عند تنفيذ الضربة.");
        draw(); return;
      }
      // full match — opening tableau matches the approved reference (spike in progress)
      if(!state.played){
        state.phase="spike";
        state.serving="haw"; // receiving team (Salwa) is attacking
        state.played=true;
        selectSkill("spike");
        const att = find("salwa", 3) || find("salwa", 4);
        if(att){ att.pose="spike"; att.z=-30; att.scale = 0.86; }
        ["2","3"].forEach(n=>{
          const b = find("haw", +n);
          if(b){ b.pose="block"; b.z=-16; }
        });
        const haw4 = find("haw", 4); if(haw4) haw4.pose="ready";
        ball.vis=true;
        ball.x = att? att.x+6 : 54; ball.y = att? att.y-16 : 40;
        ball.target = {x:66, y:26};
        ball.path = {x0: att?att.x-2:48, y0: att?(att.y-2):56, x1:66, y1:26, arc:14};
        setGauge(78, 54);
        msg("دور فريق سلوى (الأزرق): اسحبي الكرة أو اضغطي لتنفيذ ضربة ساحقة فوق الشبكة!");
        draw(); return;
      }
      state.phase="serve";
      selectSkill("serve");
      hintSkill("serve");
      const team = state.serving==="salwa" ? "فريق سلوى (الأزرق)" : "فريق حولي (البرتقالي)";
      msg(`دور ${team}: اختاري «إرسال» من سلة المهارات، اضبطي مؤشر القوة والزاوية، ثم اضغطي تنفيذ الضربة.`);
      draw();
    }

    function award(team, text){
      state.score[team]++;
      updateScore();
      const winAt = 8;
      if(state.score.salwa>=winAt && state.score.salwa-state.score.haw>=2 ||
         state.score.haw>=winAt && state.score.haw-state.score.salwa>=2){
        msg((team==="salwa"?"فازت سلوى":"فازت حولي") + " بالشوط (في الحصة نلعب إلى 8 نقاط بفارق نقطتين، والرسمي في الكتاب 25 نقطة).");
        state.score={salwa:0,haw:0}; state.set++;
        updateScore();
        setTimeout(startPhase, 1600);
        return;
      }
      // rotation if receiving team won
      if(team !== state.serving){
        rotate(team);
        state.serving = team;
        msg((text||"نقطة!") + " فاز الفريق المستقبل بالتداول، فيدور مركزًا واحدًا باتجاه عقارب الساعة، وينتقل اللاعب من المركز 2 إلى 1 ليرسل.");
      } else {
        msg((text||"نقطة!") + " الإرسال يبقى مع نفس الفريق.");
      }
      setTimeout(startPhase, 1400);
    }

    function rotate(team){
      // each player pos: 1<-2<-3<-4<-5<-6<-1  (clockwise as in the book: from 2 to 1 serves)
      players.filter(p=>p.team===team).forEach(p=>{
        const map={2:1,3:2,4:3,5:4,6:5,1:6};
        p.pos = map[p.pos];
      });
      place();
    }

    function doServe(){
      const team = mode==="full" ? state.serving : "salwa";
      const other = team==="salwa"?"haw":"salwa";
      const srv = find(team, 1);
      if(srv) srv.pose="serve_oh";
      const ok = inRange();
      const x0 = srv?srv.x:50, y0 = srv?srv.y-6:80;
      const x1 = ok ? 40+Math.random()*20 : (state.angle<35?20:80);
      const y1 = ok ? (team==="salwa"?28:70) : (state.power<45?48:10);
      flyBall(x0,y0,x1,y1, 700, 18, ()=>{
        if(!ok){
          if(mode==="serve"){ msg("الإرسال خارج أو في الشبكة. بحسب الكتاب: قفي خلف خط النهاية، اقذفي الكرة بارتفاع مناسب، ومدّي الذراع الضاربة لضربها في أعلى نقطة. حاولي مرة أخرى."); startPhase(); }
          else award(other, "إرسال فاشل.");
          return;
        }
        if(mode==="serve"){ msg("إرسال ناجح! تجاوزت الكرة الشبكة ووصلت إلى ملعب المنافس. كرري التمرين لتثبيت المهارة."); state.score.salwa++; updateScore(); startPhase(); return; }
        // continue rally: receive
        state.phase="receive";
        const rec = find(other, 5) || find(other, 6);
        if(rec) rec.pose="receive";
        selectSkill("pass"); hintSkill("pass");
        msg(`استقبلت الكرة. دور ${other==="salwa"?"سلوى":"حولي"}: اختاري «تمرير» (الاستقبال من أسفل بالساعدين) ثم نفّذي.`);
        ball.x=rec?rec.x:50; ball.y=rec?rec.y-8:30;
        draw();
        state.locked=false;
      });
    }

    function doPass(){
      const team = state.serving==="salwa"?"haw":"salwa"; // receiving team
      const setter = find(team, 3);
      const rec = players.find(p=>p.team===team && p.pose==="receive") || find(team,6);
      if(rec) rec.pose="receive";
      const x0=ball.x,y0=ball.y, x1=setter?setter.x:50, y1=setter?setter.y-8: (team==="salwa"?70:30);
      flyBall(x0,y0,x1,y1,550,10,()=>{
        if(setter) setter.pose="set";
        state.phase="set";
        selectSkill("set"); hintSkill("set");
        msg("الكرة عند المعدّة. اختاري «إعداد» (التمرير من أعلى) لتجهيز الضربة الهجومية.");
        state.locked=false; draw();
      });
    }

    function doSet(){
      const team = state.serving==="salwa"?"haw":"salwa";
      const att = find(team, 4) || find(team,2);
      const setter = find(team, 3);
      if(setter) setter.pose="set";
      flyBall(ball.x,ball.y, att?att.x:30, att?att.y-10: (team==="salwa"?60:36), 500, 14, ()=>{
        if(att) att.pose="spike";
        state.phase="spike";
        selectSkill("spike"); hintSkill("spike");
        msg("الإعداد جاهز. اختاري «ضرب ساحق» واضغطي تنفيذ الضربة لتوجيه الكرة بقوة نحو ملعب المنافس.");
        state.locked=false; draw();
      });
    }

    function doSpike(){
      const team = state.phase==="block" ? "haw" : (state.serving==="salwa"?"haw":"salwa");
      const other = team==="salwa"?"haw":"salwa";
      const att = players.find(p=>p.team===team && (p.pos===4||p.pos===2)) || find(team,4);
      if(att){ att.pose="spike"; att.z = -18; }
      const ok = inRange();
      const x1 = ok? 40+Math.random()*20 : 85;
      const y1 = ok? (team==="salwa"?22:78) : 50;
      flyBall(att?att.x:50, (att?att.y:50)-12, x1,y1, 600, 8, ()=>{
        if(att) att.z=0;
        if(mode==="block"){ // wait, if user already chose to block we handle in doBlock
          if(state.didBlock){ return; }
        }
        if(!ok){ award(other, "الضربة خرجت أو لمست الشبكة."); }
        else award(team, "ضربة ساحقة ناجحة!");
        state.locked=false;
      });
    }

    function doBlock(){
      const blockers = players.filter(p=>p.team==="salwa" && (p.pos===2||p.pos===3||p.pos===4));
      blockers.forEach(p=>{ p.pose="block"; p.z=-16; });
      // attacker haw
      const att = find("haw",4)||find("haw",3);
      if(att){ att.pose="spike"; att.z=-16; }
      const success = state.power>=50; // timing approximated by power meter as "readiness"
      flyBall(att?att.x:50,(att?att.y:36)-8, success? 40: 50, success? 30: 78, 550, 6, ()=>{
        blockers.forEach(p=>p.z=0); if(att) att.z=0;
        if(mode==="block"){
          msg(success? "صد ناجح! مددت الذراعين أعلى الشبكة دون لمسها، وارتقيت في التوقيت المناسب." : "الصد لم يكتمل. تذكّري: راقبي المهاجم، ارتقي عموديًا، ومدّي الذراعين والكفين أعلى الشبكة دون لمسها.");
          if(success){ state.score.salwa++; updateScore(); }
          setTimeout(startPhase, 1400);
        } else {
          award(success?"salwa":"haw", success?"حائط صد ناجح.":"تجاوزت الكرة حائط الصد.");
        }
        state.locked=false; draw();
      });
    }

    wrap.querySelector("#simGo").onclick = ()=>{
      if(state.locked) return;
      if(mode==="rotation"){
        rotate("salwa"); rotate("haw");
        msg("دار الفريقان مركزًا واحدًا باتجاه عقارب الساعة. اللاعبة المنتقلة من المركز 2 إلى المركز 1 هي التي ترسل.");
        draw(); return;
      }
      const need = {serve:"serve", receive:"pass", set:"set", spike:"spike", block:"block"}[state.phase];
      if(need && state.skill!==need){
        msg("اختاري المهارة المطلوبة من سلة المهارات أولًا (المؤشر الذهبي يدلّك عليها).");
        hintSkill(need);
        return;
      }
      state.locked=true;
      if(state.phase==="serve") doServe();
      else if(state.phase==="receive") doPass();
      else if(state.phase==="set") doSet();
      else if(state.phase==="spike") doSpike();
      else if(state.phase==="block") doBlock();
      else { state.locked=false; }
    };

    // click on court also executes (as the ref says اسحبي الكرة أو اضغطي)
    cv.style.touchAction="none";
    cv.addEventListener("pointerdown", e=>{
      if(mode==="rotation") return;
      wrap.querySelector("#simGo").click();
    });

    resetPlayers();
    updateScore();
    startPhase();
    const kick = () => { if(imgs.atlas.complete && imgs.ball.complete) draw(); else setTimeout(kick, 80); };
    kick();

    return state;
  }

  function $(s,r){ return r.querySelector(s); }

  return {mount};
})();
