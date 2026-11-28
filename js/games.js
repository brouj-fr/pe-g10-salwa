window.PEGames = (function(){
  const GAMES = [
    {id:"memory", title:"ذاكرة المهارات", desc:"اقلبي بطاقتين متطابقتين: اسم المهارة وصورتها.", icon:"icons/memory-cards.png"},
    {id:"match", title:"صلي المهارة بمفهومها", desc:"اسحبي أو اختاري المفهوم الصحيح لكل مهارة من الكتاب.", icon:"icons/match-board.png"},
    {id:"steps", title:"رتّبي الخطوات الفنية", desc:"رتّبي خطوات المهارة بالترتيب الصحيح من الدليل التعليمي.", icon:"icons/serve-seq.png"},
    {id:"errors", title:"الأخطاء الشائعة", desc:"حدّدي الخطأ الشائع في أداء المهارة.", icon:"icons/cards.png"},
    {id:"positions", title:"المراكز والدوران", desc:"ضعي كل مركز في مكانه على الملعب حسب الكتاب.", icon:"icons/court-dots.png"},
    {id:"quiz", title:"اختبار سريع", desc:"أسئلة من الكتاب مع الدرجة وإعادة المحاولة.", icon:"icons/quiz-badge.png"}
  ];

  function shuffle(a){ const b=a.slice(); for(let i=b.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [b[i],b[j]]=[b[j],b[i]]; } return b; }
  function $(s,r){ return (r||document).querySelector(s); }

  function shell(title, inner, extra=""){
    return `<div class="page-wrap"><div class="panel game-ui">
      <div class="kicker">الألعاب والاختبارات</div>
      <h1>${title}</h1>
      ${extra}
      <div id="gameRoot">${inner}</div>
      <div class="actions" style="margin-top:16px">
        <a class="btn ghost" href="#games">كل الألعاب</a>
        <a class="btn ghost" href="#home">الرئيسية</a>
      </div>
    </div></div>`;
  }

  function mount(root, id){
    if(!id){
      root.innerHTML = `<div class="page-wrap"><div class="panel">
        <div class="kicker">تدريب ممتع من الكتاب</div>
        <h1>الألعاب والاختبارات</h1>
        <p>كل المحتوى من دليل الكرة الطائرة. يمكن إعادة المحاولة في أي وقت.</p>
        <div class="grid-cards">
          ${GAMES.map(g=>`<a class="card" href="#games/${g.id}">
            <img class="thumb" src="assets/art/${g.icon}" alt="">
            <b>${g.title}</b><p>${g.desc}</p>
          </a>`).join("")}
        </div>
      </div></div>`;
      return;
    }
    const fn = {memory, match, steps, errors, positions, quiz}[id] || memory;
    fn(root);
  }

  /* Memory */
  function memory(root){
    const pairs = PE.skills.map(s=>({id:s.id, name:s.title, icon: (PE.visuals[s.id]&&PE.visuals[s.id].hero) || "icons/ball.png"}));
    const pick = shuffle(pairs).slice(0,6);
    let cards = [];
    pick.forEach(p=>{
      cards.push({key:p.id, kind:"name", label:p.name});
      cards.push({key:p.id, kind:"pic", label:p.name, icon:p.icon});
    });
    cards = shuffle(cards);
    let open=[], lock=false, found=0;
    root.innerHTML = shell("ذاكرة المهارات", `<p id="memStat">اقلبي بطاقتين.</p><div class="game-board mem" id="memBoard"></div>`);
    const board = $("#memBoard", root);
    cards.forEach((c,i)=>{
      const t = document.createElement("button");
      t.type="button"; t.className="tile"; t.dataset.i=i;
      t.innerHTML = `<span>?</span>`;
      t.onclick = () => flip(i,t);
      board.appendChild(t);
    });
    function flip(i,t){
      if(lock || t.classList.contains("ok") || t.classList.contains("on")) return;
      const c=cards[i];
      t.classList.add("on");
      t.innerHTML = c.kind==="pic" ? `<img src="assets/art/${c.icon}" alt="${c.label}">` : `<span>${c.label}</span>`;
      open.push({i,t,c});
      if(open.length===2){
        lock=true;
        const ok = open[0].c.key===open[1].c.key;
        setTimeout(()=>{
          if(ok){ open.forEach(o=>o.t.classList.add("ok")); found++; }
          else { open.forEach(o=>{ o.t.classList.remove("on"); o.t.innerHTML="<span>?</span>"; }); }
          open=[]; lock=false;
          if(found===pick.length) $("#memStat",root).innerHTML = `<span class="ok-msg">أحسنتِ! وجدتِ كل الأزواج.</span> <button class="btn" type="button" id="retry">إعادة المحاولة</button>`;
          const r=$("#retry",root); if(r) r.onclick=()=>memory(root);
        }, 700);
      }
    }
  }

  /* Match concept */
  function match(root){
    const items = shuffle(PE.skills).slice(0,6);
    const bank = shuffle(items.map(s=>s.concept));
    let score=0, done=0;
    root.innerHTML = shell("صلي المهارة بمفهومها", `
      <div id="matchArea"></div>`);
    const area = $("#matchArea", root);
    items.forEach((s,i)=>{
      const opts = `<select data-i="${i}">
        <option value="">— اختاري المفهوم —</option>
        ${bank.map((c,j)=>`<option value="${j}">${c}</option>`).join("")}
      </select>`;
      const row = document.createElement("div");
      row.className="box";
      const hero = (PE.visuals[s.id]&&PE.visuals[s.id].hero) || "seq/ready-3.jpg";
      row.innerHTML = `<div class="match-row"><img src="assets/art/${hero}" alt=""><div><b>${s.title}</b><div>${opts}</div><div class="res"></div></div></div>`;
      area.appendChild(row);
      row.querySelector("select").onchange = e=>{
        const val = bank[+e.target.value];
        const res = row.querySelector(".res");
        if(val===s.concept){ res.innerHTML='<span class="ok-msg">إجابة صحيحة</span>'; e.target.disabled=true; score++; }
        else res.innerHTML='<span class="no-msg">راجعي مفهوم المهارة في الكتاب</span>';
        done++;
        if(score===items.length){
          const d=document.createElement("p");
          d.className="score-banner";
          d.innerHTML=`تمام! ${score} / ${items.length} <button class="btn" type="button">إعادة المحاولة</button>`;
          d.querySelector("button").onclick=()=>match(root);
          area.appendChild(d);
        }
      };
    });
  }

  /* Order steps */
  function steps(root){
    const s = shuffle(PE.skills.filter(x=>x.steps.length>=4))[0];
    const vis = (PE.visuals[s.id]&&PE.visuals[s.id].steps) || s.steps.map((t,i)=>({cap:t,img:null,i}));
    const order = vis.map((st,i)=>({t:st.cap||s.steps[i], img:st.img, i}));
    let cur = shuffle(order);
    root.innerHTML = shell("رتّبي الخطوات الفنية", `
      <p>مهارة: <b>${s.title}</b> (ص ${s.page})</p>
      <p class="muted">اضغطي صورتين لتبديل مكانهما، حتى يصير ترتيب الخطوات صحيحًا.</p>
      <div id="stList" class="step-grid play"></div>
      <div class="actions"><button class="btn" type="button" id="stCheck">تحقّق</button></div>
      <p id="stRes"></p>`);
    const list = $("#stList", root);
    function paint(){
      list.innerHTML = cur.map((x,i)=>`<figure class="step-fig tile" data-i="${i}">${x.img?`<img src="assets/art/${x.img}" alt="">`:""}<figcaption>${x.t}</figcaption></figure>`).join("");
      let sel=null;
      list.querySelectorAll(".step-fig").forEach(el=>{
        el.onclick=()=>{
          const i=+el.dataset.i;
          if(sel===null){ sel=i; el.classList.add("on"); }
          else {
            [cur[sel],cur[i]]=[cur[i],cur[sel]];
            paint();
          }
        };
      });
    }
    paint();
    $("#stCheck",root).onclick=()=>{
      const ok = cur.every((x,i)=>x.i===i);
      $("#stRes",root).innerHTML = ok
        ? `<span class="ok-msg">ترتيب صحيح وفق الدليل التعليمي.</span>`
        : `<span class="no-msg">الترتيب غير مكتمل. راجع الخطوات في ص ${s.page}.</span> <button class="btn" type="button" id="stRetry">إعادة</button>`;
      const r=$("#stRetry",root); if(r) r.onclick=()=>steps(root);
    };
  }

  /* Common errors */
  function errors(root){
    const s = shuffle(PE.skills)[0];
    const allErr = PE.skills.flatMap(x=>x.errors);
    const wrong = shuffle(allErr.filter(e=>!s.errors.includes(e))).slice(0,2);
    const opts = shuffle([s.errors[0], ...wrong]);
    const hero = (PE.visuals[s.id]&&PE.visuals[s.id].hero) || "seq/ready-3.jpg";
    root.innerHTML = shell("الأخطاء الشائعة", `
      <p>ما الخطأ الشائع في مهارة <b>${s.title}</b> (ص ${s.page})؟</p>
      <img class="game-hero" src="assets/art/${hero}" alt="${s.title}">
      <div id="erOpts"></div>
      <p id="erRes"></p>`);
    const box=$("#erOpts",root);
    opts.forEach(o=>{
      const b=document.createElement("button");
      b.type="button"; b.className="q-opt"; b.textContent=o;
      b.onclick=()=>{
        const ok=s.errors.includes(o);
        b.classList.add(ok?"ok":"no");
        $("#erRes",root).innerHTML = ok
          ? `<span class="ok-msg">صحيح. من أخطاء الكتاب: ${s.errors.join("، ")}</span> <button class="btn" type="button" id="erN">سؤال آخر</button>`
          : `<span class="no-msg">ليست هذه. حاول مرة أخرى أو انتقلي لسؤال جديد.</span> <button class="btn" type="button" id="erN">سؤال آخر</button>`;
        $("#erN",root).onclick=()=>errors(root);
      };
      box.appendChild(b);
    });
  }

  /* Positions */
  function positions(root){
    const names = shuffle(PE.positions.slice());
    let left = names.map(p=>p.n);
    root.innerHTML = shell("المراكز والدوران", `
      <p>حسب الكتاب (ص 29): 1 خلفي أيمن، 2 أمامي أيمن، 3 أمامي أوسط، 4 أمامي أيسر، 5 خلفي أيسر، 6 خلفي أوسط.</p>
      <p>اختاري المركز من البنك ثم اضغطي خليته على ملعب سلوى (أسفل الشبكة).</p>
      <div id="posBank" class="actions"></div>
      <div class="rot-grid" id="posGrid" style="grid-template-areas:'a4 a3 a2' 'a5 a6 a1'">
        ${[4,3,2,5,6,1].map(n=>`<div class="rot-cell ${n<=4&&n>=2?'front':''}" data-n="${n}" style="grid-area:a${n}"><span class="n">${n}</span><span class="nm">؟</span></div>`).join("")}
      </div>
      <p id="posRes"></p>
      <p class="muted">بعد امتلاء الملعب يظهر زر الدوران لتجربة انتقال اللاعب من المركز 2 إلى 1.</p>`);
    const bank=$("#posBank",root);
    let sel=null, placed={};
    function paintBank(){
      bank.innerHTML = left.map(n=>{
        const p=PE.positions.find(x=>x.n===n);
        return `<button type="button" class="pill-btn" data-n="${n}">${n} — ${p.name}</button>`;
      }).join("");
      bank.querySelectorAll("button").forEach(b=>{
        b.onclick=()=>{ sel=+b.dataset.n; bank.querySelectorAll("button").forEach(x=>x.classList.remove("active")); b.classList.add("active"); };
      });
    }
    paintBank();
    root.querySelectorAll(".rot-cell").forEach(cell=>{
      cell.onclick=()=>{
        if(!sel) return;
        const need=+cell.dataset.n;
        if(sel===need){
          const p=PE.positions.find(x=>x.n===need);
          cell.querySelector(".nm").textContent=p.name;
          cell.classList.add("ok");
          placed[need]=true;
          left=left.filter(n=>n!==sel);
          sel=null; paintBank();
          if(Object.keys(placed).length===6){
            $("#posRes",root).innerHTML = `<span class="ok-msg">المراكز صحيحة.</span> <button class="btn" type="button" id="posRot">دوران باتجاه عقارب الساعة</button>`;
            $("#posRot",root).onclick=()=>{
              // 2->1, 3->2, 4->3, 5->4, 6->5, 1->6
              const map={2:1,3:2,4:3,5:4,6:5,1:6};
              const namesNow={};
              root.querySelectorAll(".rot-cell").forEach(c=>{ namesNow[+c.dataset.n]=c.querySelector(".nm").textContent; });
              // After rotation, the player who was in 2 is now in 1, etc.
              // Display: cell k should show the player who moved into k, i.e. who was in map-inverse
              const inv={1:2,2:3,3:4,4:5,5:6,6:1};
              root.querySelectorAll(".rot-cell").forEach(c=>{
                const k=+c.dataset.n;
                c.querySelector(".nm").textContent = namesNow[inv[k]];
              });
              $("#posRes",root).innerHTML = `<span class="ok-msg">بعد الدوران، اللاعبة المنتقلة من المركز 2 إلى المركز 1 هي التي ترسل.</span> <button class="btn" type="button" id="posRetry">إعادة</button>`;
              $("#posRetry",root).onclick=()=>positions(root);
            };
          }
        } else {
          cell.style.outline="2px solid #c42727";
          setTimeout(()=>cell.style.outline="", 500);
        }
      };
    });
  }

  /* Quiz with retry */
  function quiz(root){
    const qs = shuffle(PE.quizzes).slice(0,8);
    let i=0, score=0;
    function show(){
      if(i>=qs.length){
        root.innerHTML = shell("اختبار سريع", `
          <p class="score-banner">درجتك: ${score} / ${qs.length}</p>
          <p>${score>=6?"أداء ممتاز، راجعي فقط ما أخطأت فيه من صفحات الكتاب.":"راجعي الشروح وصفحات الكتاب المشار إليها، ثم أعيدي المحاولة."}</p>
          <button class="btn" type="button" id="qRetry">إعادة المحاولة</button>`);
        $("#qRetry",root).onclick=()=>quiz(root);
        return;
      }
      const q=qs[i];
      root.innerHTML = shell("اختبار سريع", `
        <p class="muted">السؤال ${i+1} من ${qs.length} · ${q.ref}</p>
        <h2 style="font-size:22px">${q.q}</h2>
        <div id="qOpts"></div>
        <p id="qRes"></p>`);
      const box=$("#qOpts",root);
      q.opts.forEach((t,idx)=>{
        const b=document.createElement("button");
        b.type="button"; b.className="q-opt"; b.textContent=t;
        b.onclick=()=>{
          box.querySelectorAll("button").forEach(x=>x.disabled=true);
          const ok=idx===q.a;
          b.classList.add(ok?"ok":"no");
          box.querySelectorAll("button")[q.a].classList.add("ok");
          if(ok) score++;
          $("#qRes",root).innerHTML = (ok?`<span class="ok-msg">إجابة صحيحة.</span>`:`<span class="no-msg">الإجابة من الكتاب: ${q.opts[q.a]} (${q.ref})</span>`)+
            ` <button class="btn" type="button" id="qNext">التالي</button>`;
          $("#qNext",root).onclick=()=>{ i++; show(); };
        };
        box.appendChild(b);
      });
    }
    show();
  }

  return {mount};
})();
