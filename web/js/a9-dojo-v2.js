(function (global) {

  'use strict';

  var SRS_KEY = 'investlearning_a9_srs_v1';

  function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}

  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}

  function computeNextSrs(state,rating,nowMs){

    var s=Object.assign({ease:2.5,intervalDays:0,reps:0,lapses:0,dueMs:nowMs},state||{});

    var day=86400000;

    if(rating==='forgot'){s.lapses++;s.reps=0;s.intervalDays=1;s.ease=Math.max(1.3,s.ease-0.2);}

    else if(rating==='hard'){s.reps++;s.intervalDays=s.intervalDays?Math.max(2,Math.round(s.intervalDays*1.2)):2;s.ease=Math.max(1.3,s.ease-0.05);}

    else{s.reps++;s.intervalDays=s.reps===1?3:s.reps===2?7:Math.round((s.intervalDays||7)*s.ease);s.ease=Math.min(2.8,s.ease+0.05);}

    s.dueMs=nowMs+s.intervalDays*day;return s;

  }

  function evaluateToy(toy,values){

    var sliders=(toy&&toy.sliders)||[],score=0,max=0;

    sliders.forEach(function(sl){

      var v=values&&values[sl.id]!=null?Number(values[sl.id]):Number(sl.default||0);

      var span=(Number(sl.max)-Number(sl.min))||1,norm=(v-Number(sl.min))/span,w=Number(sl.weight==null?1:sl.weight);

      score+=(norm*2-1)*w;max+=Math.abs(w);

    });

    var index=max?clamp(score/max,-1,1):0;

    return {index:index,percent:Math.round((index+1)*50),state:index>0.25?'顺风':index<-0.25?'逆风警戒':'中性'};

  }

  function getDueCards(store,nowMs){

    return Object.keys(store||{}).filter(function(id){return !store[id].dueMs||store[id].dueMs<=nowMs;})

      .map(function(id){return Object.assign({id:id},store[id]);});

  }

  function loadSrs(){try{return JSON.parse(localStorage.getItem(SRS_KEY)||'{}');}catch(e){return {};}}

  function saveSrs(s){try{localStorage.setItem(SRS_KEY,JSON.stringify(s));}catch(e){}}

  var css='.a9v2{font-family:Georgia,"Songti SC",serif;color:#2B2620;background:#FBF8F3;box-sizing:border-box;max-width:100%}'

    +'.a9v2 *{box-sizing:border-box}.a9v2-card{background:#fff;border:1px solid #E7DCCB;border-radius:14px;padding:18px;margin:14px 0;box-shadow:0 2px 10px rgba(90,70,40,.06)}'

    +'.a9v2-hook{border-left:5px solid #CC5A36;font-size:22px;line-height:1.5;font-weight:700}.a9v2-scene{font-size:18px;line-height:1.9}'

    +'.a9v2-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}.a9v2-flip{cursor:pointer;text-align:center;padding:16px;border:1px dashed #486A7D;border-radius:12px;background:#F3EFE6}'

    +'.a9v2-mnemonic{background:#5F7355;color:#fff;font-size:20px;text-align:center;border-radius:12px;padding:16px;letter-spacing:2px}'

    +'.a9v2-btn{border:1px solid #CC5A36;background:#fff;color:#CC5A36;border-radius:999px;padding:8px 14px;margin:4px;cursor:pointer;font-size:15px}'

    +'.a9v2-btn:hover{background:#CC5A36;color:#fff}.a9v2 input[type=range]{width:100%;accent-color:#CC5A36;height:32px}'

    +'.a9v2-meter{height:14px;background:#EDE4D3;border-radius:99px;overflow:hidden}.a9v2-meter i{display:block;height:100%;background:#5F7355;transition:width .25s}'

    +'.a9v2-comic{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.a9v2-bubble{background:#fff;border:2px solid #2B2620;border-radius:14px;padding:12px;font-size:16px;line-height:1.6}'

    +'.a9v2-tag{display:inline-block;background:#486A7D;color:#fff;border-radius:99px;padding:2px 10px;font-size:12px;margin:2px}'

    +'@media(max-width:600px){.a9v2-comic{grid-template-columns:1fr}.a9v2-hook{font-size:19px}}';

  function ensureStyle(){if(typeof document==='undefined'||document.getElementById('a9v2-style'))return;

    var st=document.createElement('style');st.id='a9v2-style';st.textContent=css;document.head.appendChild(st);}

  function buildComicHtml(comic,media){

    if(!comic||!Array.isArray(comic.panels)||comic.panels.length!==3)return '';

    var img=media&&media.comic?'<img alt="" style="width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:12px" src="'+esc(media.comic)+'">':'';

    return '<section class="a9v2 a9v2-card"><h3>'+esc(comic.title||'一图秒懂')+'</h3>'+img

      +'<div class="a9v2-comic">'+comic.panels.map(function(p,i){

        return '<div class="a9v2-bubble"><span class="a9v2-tag">第'+(i+1)+'格</span><span class="a9v2-tag">'+esc(p.speaker)+'</span>'

        +'<span class="a9v2-tag">'+esc(p.mood)+'</span><p>“'+esc(p.bubble)+'”</p></div>';}).join('')

      +'</div><p>'+esc(comic.caption||'')+'</p></section>';

  }

  function toyVisual(kind,r,values){

    var p=r.percent;

    if(kind==='curve_bend'){var y1=90-p*0.6,y2=60,y3=30+p*0.5;

      return '<svg viewBox="0 0 300 120" style="width:100%"><path d="M10 '+y1+' Q150 '+y2+' 290 '+y3+'" fill="none" stroke="'+(y3>y1?'#B23A2E':'#5F7355')+'" stroke-width="4"/></svg>';}

    if(kind==='quadrant_clock'){var x=20+p*2.6,y=110-p*0.9;

      return '<svg viewBox="0 0 300 130" style="width:100%"><rect x="150" y="5" width="145" height="60" fill="#E4EBDD"/><rect x="5" y="65" width="145" height="60" fill="#F3DCD2"/><line x1="150" y1="0" x2="150" y2="130" stroke="#486A7D"/><line x1="0" y1="65" x2="300" y2="65" stroke="#486A7D"/><circle cx="'+x+'" cy="'+y+'" r="9" fill="#CC5A36"/></svg>';}

    if(kind==='orderbook_tape'){var bars='';for(var i=0;i<6;i++){var h=15+((p*(i+3))%70);

      bars+='<rect x="'+(20+i*45)+'" y="'+(100-h)+'" width="30" height="'+h+'" fill="'+(i<3?'#5F7355':'#CC5A36')+'"/>';}

      return '<svg viewBox="0 0 300 110" style="width:100%">'+bars+'</svg>';}

    if(kind==='barbell_stress'){

      return '<div>全仓梭哈<div class="a9v2-meter"><i style="width:'+clamp(100-p,5,100)+'%;background:#B23A2E"></i></div></div>'

        +'<div>80/20 哑铃<div class="a9v2-meter"><i style="width:'+clamp(55+p*0.4,5,100)+'%"></i></div></div>';}

    return '<svg viewBox="0 0 300 130" style="width:100%"><rect x="30" y="'+(110-p*0.8)+'" width="60" height="'+(p*0.8)+'" fill="#486A7D"/><rect x="120" y="'+(110-p*0.5)+'" width="60" height="'+(p*0.5)+'" fill="#CC5A36"/><rect x="210" y="'+(110-p*0.95)+'" width="60" height="'+(p*0.95)+'" fill="#5F7355"/></svg>';

  }

  function renderInteractiveToy(toy){

    if(typeof document==='undefined'||!toy)return null;ensureStyle();

    var values={};(toy.sliders||[]).forEach(function(s){values[s.id]=Number(s.default||0);});

    var root=document.createElement('section');root.className='a9v2 a9v2-card';

    function draw(note){

      var r=evaluateToy(toy,values);

      root.innerHTML='<h3>'+esc(toy.title||'互动沙盒')+'</h3><p>'+esc(toy.subtitle||'')+'</p>'

        +toyVisual(toy.archetype,r,values)

        +'<p><strong>'+esc(toy.output_label||'综合指数')+'：'+r.percent+' '+esc(toy.output_unit||'')+'</strong> '

        +'<span class="a9v2-tag">'+esc(r.state)+'</span></p><div class="a9v2-meter"><i style="width:'+r.percent+'%"></i></div>'

        +(toy.sliders||[]).map(function(s){

          return '<label>'+esc(s.label)+' <b>'+esc(values[s.id])+esc(s.unit||'')+'</b>'

          +'<input type="range" data-id="'+esc(s.id)+'" min="'+esc(s.min)+'" max="'+esc(s.max)+'" step="'+esc(s.step||1)+'" value="'+esc(values[s.id])+'"></label>';}).join('')

        +'<div>'+(toy.presets||[]).slice(0,2).map(function(pr,i){

          return '<button class="a9v2-btn" data-preset="'+i+'">▶ '+esc(pr.label)+'</button>';}).join('')+'</div>'

        +(note?'<p style="background:#F3EFE6;padding:10px;border-radius:10px">'+esc(note)+'</p>':'');

      root.querySelectorAll('input[type=range]').forEach(function(inp){

        inp.addEventListener('input',function(){values[inp.dataset.id]=Number(inp.value);draw(note);});});

      root.querySelectorAll('[data-preset]').forEach(function(btn){

        btn.addEventListener('click',function(){var pr=toy.presets[Number(btn.dataset.preset)];

          Object.assign(values,pr.values||{});draw(pr.note);});});

    }

    draw('');return root;

  }

  function renderFeynman(f){

    if(typeof document==='undefined'||!f)return null;ensureStyle();

    var root=document.createElement('section');root.className='a9v2';

    root.innerHTML='<div class="a9v2-card a9v2-hook">① '+esc(f.hook_question)+'</div>'

      +'<div class="a9v2-card a9v2-scene">② '+esc(f.everyday_scene)+'</div>'

      +'<div class="a9v2-card"><h3>③ 白话 → 黑话（点卡揭晓）</h3><div class="a9v2-grid">'

      +(f.jargon_bridge||[]).map(function(j){

        return '<div class="a9v2-flip" tabindex="0" data-term="'+esc(j.term)+'" data-role="'+esc(j.role)+'">'

        +esc(j.plain)+'<br><small>点我揭晓</small></div>';}).join('')

      +'</div></div><div class="a9v2-mnemonic">'+esc(f.mnemonic)+'<br><small>一键记入今日复习</small></div>';

    root.querySelectorAll('.a9v2-flip').forEach(function(card){

      function flip(){card.innerHTML='<strong>'+esc(card.dataset.term)+'</strong><br><small>'+esc(card.dataset.role)+'</small>';}

      card.addEventListener('click',flip);card.addEventListener('keydown',function(e){if(e.key==='Enter')flip();});});

    return root;

  }

  function renderFlashcards(cards,lessonId){

    if(typeof document==='undefined'||!cards||!cards.length)return null;ensureStyle();

    var root=document.createElement('section');root.className='a9v2 a9v2-card';

    root.innerHTML='<h3>🧠 记忆闪卡</h3>'+cards.map(function(c,i){

      return '<div class="a9v2-flip" data-i="'+i+'" style="margin:10px 0;text-align:left"><strong>'+esc(c.front)+'</strong><br><small>点击翻面</small></div>';}).join('');

    root.querySelectorAll('.a9v2-flip').forEach(function(el){

      el.addEventListener('click',function(){

        var c=cards[Number(el.dataset.i)];

        el.innerHTML='<p>'+esc(c.back_answer)+'</p><p><strong>'+esc(c.back_mnemonic)+'</strong></p><p>'+esc(c.back_action)+'</p>'

          +['forgot|忘了(1天)','hard|模糊(2天)','easy|秒懂'].map(function(x){var a=x.split('|');

            return '<button class="a9v2-btn" data-r="'+a[0]+'">'+a[1]+'</button>';}).join('');

        el.querySelectorAll('[data-r]').forEach(function(btn){

          btn.addEventListener('click',function(ev){ev.stopPropagation();

            var store=loadSrs(),id=c.id||(lessonId+'_'+el.dataset.i);

            store[id]=Object.assign({},c,computeNextSrs(store[id],btn.dataset.r,Date.now()));saveSrs(store);

            el.innerHTML='已排期 ✓ 下次复习 '+new Date(store[id].dueMs).toLocaleDateString();});});

      });});

    return root;

  }

  function reviewPanel(){

    ensureStyle();var store=loadSrs(),due=getDueCards(store,Date.now());

    var root=document.createElement('section');root.className='a9v2 a9v2-card';

    root.innerHTML='<h3>🧠 今日 2 分钟记忆复习</h3><p>到期闪卡 <strong>'+due.length+'</strong> 张</p>'

      +'<button class="a9v2-btn" data-act="start">开始复习</button>'

      +'<button class="a9v2-btn" data-act="export">导出 JSON</button>'

      +'<label class="a9v2-btn">导入 JSON<input type="file" accept=".json" hidden></label><div data-body></div>';

    var body=root.querySelector('[data-body]');

    root.querySelector('[data-act=start]').addEventListener('click',function(){

      var list=getDueCards(loadSrs(),Date.now());

      if(!list.length){body.innerHTML='<p>今天没有到期卡片，学一课新内容吧。</p>';return;}

      var node=renderFlashcards(list,'review');body.innerHTML='';body.appendChild(node);});

    root.querySelector('[data-act=export]').addEventListener('click',function(){

      var blob=new Blob([JSON.stringify(loadSrs(),null,2)],{type:'application/json'});

      var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='srs-export.json';a.click();});

    root.querySelector('input[type=file]').addEventListener('change',function(e){

      var file=e.target.files[0];if(!file)return;file.text().then(function(t){

        try{saveSrs(JSON.parse(t));body.innerHTML='<p>导入成功 ✓</p>';}catch(err){body.innerHTML='<p>导入失败：文件格式不正确</p>';}});});

    return root;

  }

  function moduleIndex(container){

    if(typeof fetch==='undefined')return;

    fetch('web/data/enrich/index.json').then(function(r){return r.json();}).then(function(idx){

      var mods=Array.isArray(idx)?idx:(idx.modules||idx.lessons||[]);

      var root=document.createElement('section');root.className='a9v2 a9v2-card';

      root.innerHTML='<h3>全部课程索引</h3><div class="a9v2-grid">'+mods.map(function(m){

        return '<div class="a9v2-flip"><strong>'+esc(m.title_zh||m.title||m.id)+'</strong><br><small>'

        +esc(m.lesson_count!=null?m.lesson_count+' 课':(m.id||''))+'</small></div>';}).join('')+'</div>';

      container.appendChild(root);

    }).catch(function(){});

  }

  function enhance(){

    if(typeof document==='undefined'||!global.A9Dojo||global.A9Dojo.__v2)return;

    global.A9Dojo.__v2=true;ensureStyle();

    var origOverview=global.A9Dojo.mountOverview,origLesson=global.A9Dojo.mountLessonDualMode;

    if(origOverview)global.A9Dojo.mountOverview=function(container,ctx){

      var r=origOverview.apply(this,arguments);

      if(container){container.insertBefore(reviewPanel(),container.firstChild);moduleIndex(container);}

      return r;};

    if(origLesson)global.A9Dojo.mountLessonDualMode=function(){

      var r=origLesson.apply(this,arguments);

      var view=document.getElementById('a9DojoPracticalView');

      var data=(global.A9Dojo.currentEnrich)||(arguments[1]&&arguments[1].enrichData)||null;

      if(view&&data&&data.feynman){

        var frag=document.createDocumentFragment();

        [renderFeynman(data.feynman),renderInteractiveToy(data.interactive_toy)].forEach(function(n){if(n)frag.appendChild(n);});

        var comic=document.createElement('div');comic.innerHTML=buildComicHtml(data.comic_panel,data.media);

        if(comic.firstChild)frag.appendChild(comic.firstChild);

        var fc=renderFlashcards(data.flashcards,data.lesson_id||'lesson');if(fc)frag.appendChild(fc);

        view.insertBefore(frag,view.firstChild);

      }

      return r;};

  }

  var api={computeNextSrs:computeNextSrs,evaluateToy:evaluateToy,getDueCards:getDueCards,

    buildComicHtml:buildComicHtml,renderInteractiveToy:renderInteractiveToy,renderFeynman:renderFeynman,esc:esc};

  if(typeof module!=='undefined'&&module.exports)module.exports=api;

  global.A9DojoV2=api;

  if(typeof document!=='undefined'){

    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',enhance);else enhance();

  }

})(typeof window!=='undefined'?window:globalThis);
