/* قناصة الإرسال والساحق */
(function(){
  const P = PESim, clamp = P.clamp, lerp = P.lerp;
  P.GAMES.push({
    id:"sniper", title:"قناصة الإرسال والساحق", short:"توجيه الزاوية وإيقاف مؤشر القوة في الأخضر", art:["spike_front",14], art2:null,
    goal:"إصابة أكبر عدد من الأهداف في ملعب المنافس خلال 60 ثانية.",
    how:["توجيه الزاوية بسحب الإصبع أو تحريك الفأرة أو بالسهمين ← →. العلامة الصفراء تبيّن موضع الكرة لو تم الضرب الآن.",
         "الضغط على «ضرب» (أو المسافة) يوقف مؤشر القوة. داخل المنطقة الخضراء تتجاوز الكرة الشبكة وحائط الصد، وفي الأخضر الأعلى تهبط أبعد.",
         "وضع «إرسال» كرة عالية تتجاوز الصد دائمًا. وضع «ضرب ساحق» أسرع ونقاطه مضاعفة، لكن الصد المرتفع يوقف الكرة إن مرّت من أمامه.",
         "الأهداف الأبعد أصغر ونقاطها أعلى، والإصابات المتتالية تزيد المضاعف حتى ×3."],
    create(api){
      let W=0,H=0, aim=0, mode="serve", T=60, t=0, pw=0, pdir=1, cool=0, shot=null, tg=[], pops=[], combo=0, keys={l:false,r:false}, anim=0, animClip="serve_over", lastSec=60, cvT=0;
      const ZONE = {serve:[.52,.86], spike:[.60,.80]};
      const SPEED = {serve:.9, spike:1.35};
      const geo = () => {
        const yF=H*0.07, yN=H*0.40, yB=H*0.84, cwMax=Math.min(W*0.86,H*1.3), cx=W/2;
        const cw = y => cwMax*(0.60+0.40*clamp((y-yF)/(yB-yF),0,1));
        return {yF,yN,yB,cx,cw,ch:clamp(H*0.30,70,260), gy:H*0.985};
      };
      const depthY = (v,g) => lerp(g.yN+(g.yB-g.yN)*0.06, g.yF+(g.yN-g.yF)*0.10, v);   // v 0 near net … 1 far baseline
      const lanePos = (u,y,g) => g.cx + u*g.cw(y)/2*0.92;
      const wall = {x:0, up:false, rise:0, t:0};
      function mkTarget(i){
        const v = [0.25,0.6,0.92][i] + (Math.random()-.5)*0.1;
        return {u:(Math.random()*1.6-0.8), v, dir:Math.random()<.5?-1:1, sp:.18+Math.random()*.2+i*.08, pts:[1,2,3][i], fl:0};
      }
      const hud = () => api.setExtra("الوقت: <strong>"+Math.ceil(T)+"</strong>" + (combo>=2?" · ×"+Math.min(3,1+Math.floor(combo/2)):""));
      function reset(){ aim=0; T=60; t=0; pw=0; pdir=1; cool=0; shot=null; pops=[]; combo=0; tg=[mkTarget(0),mkTarget(1),mkTarget(2)]; wall.t=0; anim=0; lastSec=60; hud(); setMode(mode); }
      function setMode(m){
        mode=m;
        const b = api.ctl.querySelectorAll(".mode button"); b.forEach(x=>x.classList.toggle("on",x.dataset.m===m));
        const z=ZONE[m]; const gz=api.ctl.querySelector(".zone"); if(gz){ gz.style.left=(z[0]*100)+"%"; gz.style.width=((z[1]-z[0])*100)+"%"; }
      }
      api.ctl.innerHTML = `<div class="sn-ctl">
        <div class="mode"><button type="button" data-m="serve">إرسال</button><button type="button" data-m="spike">ضرب ساحق</button></div>
        <div class="meter" aria-label="مؤشر القوة"><i class="zone"></i><i class="mk"></i></div>
        <button type="button" class="ga-btn fire" id="snFire">ضرب</button></div>`;
      const mk = api.ctl.querySelector(".mk");
      api.ctl.querySelectorAll(".mode button").forEach(b => b.onclick = () => { if(!shot) setMode(b.dataset.m); });
      const fireBtn = api.ctl.querySelector("#snFire");
      fireBtn.addEventListener("pointerdown", e => { e.preventDefault(); fire(); });
      setMode("serve");

      function fire(){
        if(api.phase()!=="play" || cool>0 || shot) return;
        const g=geo(), z=ZONE[mode]; const u = aim*0.92;
        let kind;
        if(pw<z[0]) kind="net"; else if(pw>z[1]) kind="out"; else kind="ok";
        const v = kind==="ok" ? (pw-z[0])/(z[1]-z[0]) : (kind==="out"?1.12:0);
        const ly = kind==="ok" ? depthY(v,g) : (kind==="out"? g.yF-H*0.05 : g.yN+4);
        const lx = lanePos(u, kind==="net"?g.yN:ly, g);
        // blocked? (smash only, wall up, passing in front of the blockers)
        const xNet = lanePos(u,g.yN,g);
        let blocked = false;
        if(kind==="ok" && mode==="spike" && wall.rise>0.5 && Math.abs(xNet-wall.x) < g.cw(g.yN)*0.12) blocked = true;
        const Tf = mode==="spike" ? .55 : .9;
        shot = {kind, blocked, t:0, T:Tf, lx, ly, xNet, x0:g.cx, y0:g.gy-g.ch*0.95, u};
        cool = 1.0; anim = 1; animClip = mode==="spike" ? "spike_front" : "serve_over"; api.sfx("hit");
      }
      function resolve(){
        const g=geo(); const s=shot; shot=null;
        if(s.kind==="net"){ pop(s.lx,g.yN-10,"شبكة","#c42727"); miss(); return; }
        if(s.kind==="out"){ pop(s.lx,g.yF+20,"خارج","#c42727"); miss(); return; }
        if(s.blocked){ pop(s.xNet,g.yN-20,"صدّ!","#c42727"); miss(); return; }
        // hit test against targets (their positions now)
        let hit=null, bd=1e9;
        tg.forEach(o=>{ const y=depthY(o.v,g), x=lanePos(o.u,y,g), r=tr(o,g); const d=Math.hypot((s.lx-x),(s.ly-y)*1.7); if(d<r*1.25 && d<bd){ bd=d; hit=o; } });
        if(hit){
          combo++; const mult=Math.min(3,1+Math.floor(combo/2)), base=hit.pts*(mode==="spike"?2:1), pts=base*mult;
          api.setScore(api.score+pts); api.sfx("good"); pop(s.lx,s.ly-10,"+"+pts+(mult>1?" ×"+mult:""),"#1c9b5b");
          const i=tg.indexOf(hit); hit.fl=.35; const nt=mkTarget(i); api.later(()=>{ tg[i]=nt; },350);
        } else { pop(s.lx,s.ly,"أخطأت الهدف","#c45e24"); miss(); }
      }
      function miss(){ combo=0; api.sfx("bad"); hud(); }
      const tr = (o,g) => { const y=depthY(o.v,g); return clamp(H*0.05,14,34)*(0.55+0.45*(y-g.yF)/(g.yB-g.yF))*(1.35-o.v*0.55); };
      function pop(x,y,txt,col){ pops.push({x,y,txt,col,t:0}); }

      function update(dt){
        const g=geo(); t+=dt; T-=dt; if(T<=0){ T=0; hud(); api.end("انتهى الوقت"); return; }
        if(Math.ceil(T)!==lastSec){ lastSec=Math.ceil(T); hud(); if(T<=5) api.sfx("tick"); }
        // aim keys
        if(keys.l) aim -= dt*1.3; if(keys.r) aim += dt*1.3; aim = clamp(aim,-1,1);
        // meter
        const sp = SPEED[mode]; pw += pdir*sp*dt; if(pw>=1){pw=1;pdir=-1;} if(pw<=0){pw=0;pdir=1;}
        mk.style.left = (pw*100)+"%";
        cool=Math.max(0,cool-dt);
        // blockers
        wall.t += dt; const cyc = mode==="spike"?2.2:2.8; wall.up = (wall.t%cyc) > cyc*0.45;
        wall.rise = lerp(wall.rise, wall.up?1:0, clamp(dt*8,0,1));
        wall.x = g.cx + Math.sin(wall.t*0.7)*g.cw(g.yN)*0.30;
        // targets
        tg.forEach(o=>{ o.u += o.dir*o.sp*dt; if(o.u>0.85){o.u=0.85;o.dir=-1;} if(o.u<-0.85){o.u=-0.85;o.dir=1;} o.fl=Math.max(0,o.fl-dt); });
        // shot flight
        if(shot){ shot.t += dt; if(shot.t>=shot.T) resolve(); }
        if(anim>0) anim=Math.max(0,anim-dt*(mode==="spike"?1.7:1.4));
        pops.forEach(p=>p.t+=dt); pops=pops.filter(p=>p.t<1.1);
      }
      function court(ctx,g){
        // surroundings
        ctx.fillStyle="#c9894a"; ctx.fillRect(0,0,W,H);
        const wg=ctx.createLinearGradient(0,0,0,H); wg.addColorStop(0,"#d9a566"); wg.addColorStop(1,"#bf8244"); ctx.fillStyle=wg; ctx.fillRect(0,0,W,H);
        const poly=(y1,y2,col)=>{ ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(g.cx-g.cw(y1)/2,y1); ctx.lineTo(g.cx+g.cw(y1)/2,y1); ctx.lineTo(g.cx+g.cw(y2)/2,y2); ctx.lineTo(g.cx-g.cw(y2)/2,y2); ctx.closePath(); ctx.fill(); };
        poly(g.yF,g.yN,"#e98a5d"); poly(g.yN,g.yB,"#4d8fe6");
        ctx.strokeStyle="rgba(255,255,255,.95)"; ctx.lineWidth=3;
        [[g.yF],[g.yB]].forEach(([y])=>{ ctx.beginPath(); ctx.moveTo(g.cx-g.cw(y)/2,y); ctx.lineTo(g.cx+g.cw(y)/2,y); ctx.stroke(); });
        ctx.beginPath(); ctx.moveTo(g.cx-g.cw(g.yF)/2,g.yF); ctx.lineTo(g.cx-g.cw(g.yB)/2,g.yB); ctx.moveTo(g.cx+g.cw(g.yF)/2,g.yF); ctx.lineTo(g.cx+g.cw(g.yB)/2,g.yB); ctx.stroke();
        const y3=lerp(g.yN,g.yB,.30), y3b=lerp(g.yN,g.yF,.30); ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(g.cx-g.cw(y3)/2,y3); ctx.lineTo(g.cx+g.cw(y3)/2,y3); ctx.moveTo(g.cx-g.cw(y3b)/2,y3b); ctx.lineTo(g.cx+g.cw(y3b)/2,y3b); ctx.stroke();
      }
      function net(ctx,g){
        const nw=g.cw(g.yN)+24, x0=g.cx-nw/2, top=g.yN-g.ch*0.40, bot=g.yN;
        ctx.fillStyle="rgba(255,255,255,.22)"; ctx.fillRect(x0,top,nw,bot-top);
        ctx.strokeStyle="rgba(255,255,255,.7)"; ctx.lineWidth=1;
        for(let y=top;y<=bot;y+=9){ ctx.beginPath(); ctx.moveTo(x0,y); ctx.lineTo(x0+nw,y); ctx.stroke(); }
        for(let x=x0;x<=x0+nw;x+=9){ ctx.beginPath(); ctx.moveTo(x,top); ctx.lineTo(x,bot); ctx.stroke(); }
        ctx.fillStyle="#fff"; ctx.fillRect(x0,top-3,nw,5);
        ctx.fillStyle="#2f6dff"; ctx.fillRect(x0-6,top-8,8,bot-top+8); ctx.fillRect(x0+nw-2,top-8,8,bot-top+8);
      }
      function draw(ctx,w,h){
        W=w;H=h; const g=geo();
        court(ctx,g);
        // targets
        const sorted = tg.slice().sort((a,b)=>a.v-b.v);
        tg.forEach(o=>{
          const y=depthY(o.v,g), x=lanePos(o.u,y,g), r=tr(o,g)*(o.fl>0?1+o.fl*1.2:1);
          ctx.globalAlpha = o.fl>0?o.fl/.35:1;
          [[1,"#fff"],[.72,"#c42727"],[.44,"#fff"],[.2,"#c42727"]].forEach(([k,c])=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.ellipse(x,y,r*k,r*k*0.6,0,0,7); ctx.fill(); });
          ctx.globalAlpha=1; ctx.fillStyle="#16315c"; ctx.font="800 "+Math.round(r*0.9)+"px Tajawal,sans-serif"; ctx.textAlign="center"; ctx.fillText(o.pts,x,y-r*0.7);
        });
        // aim lane + reticle
        const z=ZONE[mode], inz = pw>=z[0]&&pw<=z[1];
        const u=aim*0.92; ctx.setLineDash([8,8]); ctx.strokeStyle="rgba(255,255,255,.75)"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(g.cx,g.gy-g.ch*0.9); ctx.lineTo(lanePos(u,g.yN,g),g.yN); ctx.lineTo(lanePos(u,g.yF,g),g.yF); ctx.stroke(); ctx.setLineDash([]);
        const v = inz ? (pw-z[0])/(z[1]-z[0]) : (pw>z[1]?1.12:0);
        const ry = inz ? depthY(v,g) : (pw>z[1]? g.yF-H*0.03 : g.yN+6), rx = lanePos(u,ry,g);
        ctx.strokeStyle = inz?"#ffd633":"#ff5a4f"; ctx.lineWidth=3;
        if(inz){ ctx.beginPath(); ctx.ellipse(rx,ry,15,9,0,0,7); ctx.stroke(); ctx.beginPath(); ctx.moveTo(rx-22,ry); ctx.lineTo(rx+22,ry); ctx.moveTo(rx,ry-13); ctx.lineTo(rx,ry+13); ctx.stroke(); }
        else { ctx.beginPath(); ctx.moveTo(rx-10,ry-10); ctx.lineTo(rx+10,ry+10); ctx.moveTo(rx+10,ry-10); ctx.lineTo(rx-10,ry+10); ctx.stroke(); }
        // block wall (opponent colour = tinted copy of the cut-out)
        const bh=g.ch*0.50, up=wall.rise;
        const bf = up>0.5?12:0;
        [-1,1].forEach(sgn=>{ const bx=wall.x+sgn*bh*0.32; P.sprite(ctx,"block_b",bf,bx,g.yN+4-up*H*0.045,bh,{tint:"hue-rotate(170deg) saturate(1.1)"}); });
        net(ctx,g);
        // server / hitter
        let clip=animClip, f;
        if(anim>0){ const k=1-anim; const fr=P.SPM[clip].f; f=fr[Math.min(fr.length-1,Math.floor(k*fr.length))]; }
        else { clip="ready"; f=api.reduce?8:[4,6,8,10,12,10,8,6][Math.floor(t*6)%8]; }
        P.sprite(ctx,clip,f,g.cx,g.gy,g.ch*(clip==="spike_front"?1:1.0));
        // ball in flight
        if(shot){
          const k=clamp(shot.t/shot.T,0,1), arc=(mode==="spike"?H*0.10:H*0.30);
          let x,y,s=1;
          if(shot.kind==="net"||shot.blocked){
            const nx=shot.kind==="net"?lanePos(shot.u,g.yN,g):shot.xNet, ty=g.yN-g.ch*0.18;
            if(k<.55){ const q=k/.55; x=lerp(shot.x0,nx,q); y=lerp(shot.y0,ty,q)-Math.sin(Math.PI*q)*arc*0.4; }
            else { const q=(k-.55)/.45; x=nx+(shot.x0-nx)*q*0.25; y=lerp(ty,g.yB-H*0.04,q*q); }
          } else { x=lerp(shot.x0,shot.lx,k); y=lerp(shot.y0,shot.ly,k)-Math.sin(Math.PI*k)*arc; s=lerp(1,0.55,k); }
          P.ball(ctx,x,y,clamp(H*0.032,11,22)*s,t*9);
        }
        // popups
        ctx.textAlign="center"; ctx.font="800 "+Math.round(clamp(H*0.05,16,30))+"px Tajawal,Cairo,sans-serif";
        pops.forEach(p=>{ ctx.globalAlpha=clamp(1.1-p.t,0,1); ctx.fillStyle=p.col; ctx.strokeStyle="#fff"; ctx.lineWidth=4; ctx.strokeText(p.txt,p.x,p.y-p.t*38); ctx.fillText(p.txt,p.x,p.y-p.t*38); });
        ctx.globalAlpha=1;
        // labels
        ctx.font="800 "+Math.round(clamp(H*0.032,12,16))+"px Tajawal,Cairo,sans-serif"; ctx.fillStyle="rgba(22,49,92,.85)"; ctx.textAlign="left"; ctx.fillText("ملعب المنافس",10,18);
      }
      function pointer(type,x){ if(type==="down"||type==="move"){ const g=geo(); aim = clamp((x-g.cx)/(g.cw(g.yB)*0.46),-1,1); } }
      function key(k,down){
        if(k==="ArrowLeft"||k==="a"||k==="A") keys.l=down; if(k==="ArrowRight"||k==="d"||k==="D") keys.r=down;
        if(down && (k===" "||k==="Enter"||k==="ArrowUp")) fire();
      }
      return {reset,update,draw,pointer,key,resize(w,h){W=w;H=h;}, destroy(){}, _fireAt(p,a,m){ if(m) setMode(m); aim=a; pw=p; cool=0; shot=null; fire(); }, _state(){return {tg,wall,shot,combo,T};}};
    }
  });
})();
