/* تحدي الاستقبال */
(function(){
  const P = PESim, clamp = P.clamp, lerp = P.lerp;
  P.GAMES.push({
    id:"receive", title:"تحدي الاستقبال", short:"تمرير الكرات الساقطة نحو المُعدّة", art:["receive",20], art2:["set",18],
    goal:"تمرير أكبر عدد من الكرات الساقطة نحو المُعدّة دون أن تلمس الكرة الأرض.",
    how:["تحريك اللاعبة المستقبِلة يمينًا ويسارًا بالسحب باللمس أو بالفأرة أو بالسهمين ← →.",
         "الكرة التي تلمس ساعدَي اللاعبة تنطلق نحو المُعدّة. كلما كان اللمس في منتصف اللاعبة كانت النقاط أعلى.",
         "لكل لعبة 3 فرص: كل كرة تسقط على الأرض تُنقص فرصة. السرعة تزداد مع التقدم، والتمريرات المتتالية تضاعف النقاط."],
    create(api){
      let W=0,H=0, px=0, tx=0, balls=[], pops=[], t=0, spawn=0, lives=3, passes=0, combo=0, keys={l:false,r:false}, bump=0, setT=0, shake=0, perfect=0, flash=[];
      const geo = () => { const gy = H*0.84, ch = clamp(Math.min(H*0.36,W*0.46),80,300); return {gy, ch, sx:W*0.82, rr:clamp(H*0.034,11,26), left:W*0.07, right:W*0.64}; };
      const hud = () => api.setExtra("الفرص: <strong class='lv'>"+"♥".repeat(lives)+"<span style='opacity:.25'>"+"♥".repeat(3-lives)+"</span></strong>");
      function reset(){ const g=geo(); px=tx=(g.left+g.right)/2; balls=[]; pops=[]; t=0; spawn=.6; lives=3; passes=0; combo=0; bump=0; setT=0; shake=0; hud(); }
      function level(){ return 1+Math.floor(passes/6); }
      function addBall(){
        const g=geo(), lv=level(); const x = lerp(g.left,g.right,Math.random());
        balls.push({x, y:-g.rr, vy:H*(0.30+0.05*(lv-1)), st:"fall", rot:0, t:0});
      }
      function pop(x,y,txt,col){ pops.push({x,y,txt,col,t:0}); }
      function bumpBall(b,g){
        const q = 1-Math.abs(b.x-px)/(g.ch*0.30);          // 1 = centre of the forearms
        const tier = q>.7?3:(q>.35?2:1);
        b.st="pass"; b.t=0; b.x0=b.x; b.y0=b.y; b.q=tier; bump=.38; api.sfx("hit");
        if(tier===3){ combo++; pop(b.x,b.y-30,"ممتاز","#1c9b5b"); }
        else if(tier===2){ combo++; pop(b.x,b.y-30,"جيد","#2f6dff"); }
        else { combo=0; pop(b.x,b.y-30,"لمسة ضعيفة","#c45e24"); }
      }
      function update(dt){
        const g=geo(); t+=dt; const lv=level();
        // movement: pointer target + keys
        const sp = W*(1.5+0.1*lv);
        if(keys.l) tx -= sp*dt*0.9; if(keys.r) tx += sp*dt*0.9;
        tx = clamp(tx,g.left,g.right);
        const d = tx-px, step = sp*dt; px += Math.abs(d)<step ? d : Math.sign(d)*step;
        // spawning
        spawn -= dt;
        const maxB = 1+Math.floor(lv/3);
        if(spawn<=0 && balls.filter(b=>b.st==="fall").length<maxB){ addBall(); spawn = Math.max(.65, 1.7-.14*(lv-1)); }
        for(const b of balls){
          b.t+=dt; b.rot += dt*3;
          if(b.st==="fall"){
            b.vy += H*0.18*dt; b.y += b.vy*dt;
            const hand = g.gy - g.ch*0.48;
            if(b.y>=hand && b.y<=g.gy-g.ch*0.1 && Math.abs(b.x-px)<g.ch*0.30) bumpBall(b,g);
            else if(b.y>=g.gy-g.rr){
              b.st="dead"; lives--; combo=0; api.sfx("bad"); shake = api.reduce?0:.25; pop(b.x,g.gy-20,"سقطت","#c42727"); hud();
              if(lives<=0) api.later(()=>api.end("انتهت الفرص"),500);
            }
          } else if(b.st==="pass"){
            const T=.75, k=clamp(b.t/T,0,1), tx2=g.sx-g.ch*0.12, ty2=g.gy-g.ch*1.12;
            b.x=lerp(b.x0,tx2,k); b.y=lerp(b.y0,ty2,k)-Math.sin(Math.PI*k)*H*0.30;
            if(k>=1){
              b.st="set"; b.t=0; setT=.45; api.sfx("hit");
              passes++; const mult=1+Math.floor(combo/5), pts=b.q*mult; api.setScore(api.score+pts);
              pop(b.x,b.y-20,"+"+pts+(mult>1?" ×"+mult:""),"#1c9b5b"); if(b.q>=2) api.sfx("good");
              if(passes%6===0) pop(W/2,H*0.25,"المستوى "+level(),"#2f6dff");
            }
          } else if(b.st==="set"){ b.y -= H*1.0*dt; b.x += W*0.06*dt; if(b.y<-50) b.st="dead"; }
        }
        balls = balls.filter(b=>b.st!=="dead");
        bump=Math.max(0,bump-dt); setT=Math.max(0,setT-dt); shake=Math.max(0,shake-dt);
        pops.forEach(p=>p.t+=dt); pops = pops.filter(p=>p.t<1);
      }
      function draw(ctx,w,h){
        const g=geo(); W=w;H=h;
        ctx.save();
        if(shake>0) ctx.translate((Math.random()-.5)*8,(Math.random()-.5)*8);
        P.gym(ctx,w,h,g.gy);
        // net on the right
        const nx=w*0.935; ctx.fillStyle="#e9eef6"; ctx.fillRect(nx-3,g.gy-g.ch*1.45,6,g.ch*1.45);
        ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=1.4;
        for(let y=g.gy-g.ch*1.4;y<g.gy;y+=14){ ctx.beginPath(); ctx.moveTo(nx,y); ctx.lineTo(w,y); ctx.stroke(); }
        for(let x=nx;x<w;x+=14){ ctx.beginPath(); ctx.moveTo(x,g.gy-g.ch*1.4); ctx.lineTo(x,g.gy); ctx.stroke(); }
        // target ring above the setter
        ctx.strokeStyle="rgba(240,196,58,.95)"; ctx.setLineDash([6,5]); ctx.lineWidth=3; ctx.beginPath(); ctx.arc(g.sx-g.ch*0.12,g.gy-g.ch*1.12,g.rr*1.8,0,7); ctx.stroke(); ctx.setLineDash([]);
        // landing shadows
        balls.forEach(b=>{ if(b.st==="fall"){ ctx.fillStyle="rgba(0,0,0,.18)"; const k=clamp(b.y/g.gy,0,1); ctx.beginPath(); ctx.ellipse(b.x,g.gy+4,g.rr*(.6+k*.7),g.rr*.22,0,0,7); ctx.fill(); } });
        // setter
        const sf = setT>0 ? (setT>.22?18:20) : 0;
        P.sprite(ctx,"set",sf,g.sx,g.gy,g.ch*0.98);
        // receiver
        const near = balls.some(b=>b.st==="fall" && b.y>g.gy-g.ch*1.5 && Math.abs(b.x-px)<g.ch*0.9);
        let clip="ready", f=8;
        if(bump>0){ clip="receive"; f=[24,22,20,18,16][Math.min(4,Math.floor((1-bump/.38)*5))]; }
        else if(near){ clip="receive"; f=4; }
        else if(!api.reduce){ f=[4,6,8,10,12,10,8,6][Math.floor(t*8)%8]; }
        P.sprite(ctx,clip,f,px,g.gy,g.ch, {flip:false});
        // balls
        balls.forEach(b=>P.ball(ctx,b.x,b.y,g.rr,b.rot));
        // popups
        ctx.textAlign="center"; ctx.font="800 "+Math.round(clamp(H*0.045,16,28))+"px Tajawal,Cairo,sans-serif";
        pops.forEach(p=>{ ctx.globalAlpha=1-p.t; ctx.fillStyle=p.col; ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.strokeText(p.txt,p.x,p.y-p.t*40); ctx.fillText(p.txt,p.x,p.y-p.t*40); });
        ctx.globalAlpha=1;
        // combo
        if(combo>=2 && api.phase()==="play"){ ctx.textAlign="left"; ctx.fillStyle="#16315c"; ctx.font="800 "+Math.round(clamp(H*0.04,14,22))+"px Tajawal,Cairo,sans-serif"; ctx.fillText("تتابع ×"+combo,12,H-10); }
        ctx.restore();
      }
      function pointer(type,x){ if(type==="down"||type==="move") tx=x; }
      function key(k,down){ if(k==="ArrowLeft"||k==="a"||k==="A") keys.l=down; if(k==="ArrowRight"||k==="d"||k==="D") keys.r=down; }
      return {reset, update, draw, pointer, key, resize(w,h){W=w;H=h; const g=geo(); px=tx=clamp(px||tx,g.left,g.right)||(g.left+g.right)/2;},
        _state(){ return {balls, px, tx, lives, passes, combo}; }, _setTx(x){ tx=x; } };
    }
  });
})();
