// Кулінарні квести — логіка застосунку. Редагується руками; після змін: python3 tools/pwa_build.py
// Дані (рецепти, тексти, список малюнків) — у data.js, розбір власних рецептів — у recipe-parser.js.
'use strict';
(() => {

// ================================================================ помічники
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const plain = html => html.replace(/<[^>]+>/g, '');
const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k]);
const icon = name => `<svg><use href="#i-${name}"/></svg>`;
const read = (key, fallback) => {
  try { const v = localStorage.getItem(key); return v === null ? fallback : JSON.parse(v); }
  catch { return fallback; }
};
history.scrollRestoration='manual';
const chefs = read('kq-chefs', ['main']);
const chef = chefs.includes(read('kq-active','main')) ? read('kq-active','main') : 'main';
const slot = (key, id = chef) => id === 'main' || ['kq-active','kq-chefs','kq-lang','kq-audio-all'].includes(key) ? key : id + ':' + key;
const load = (k,d) => read(slot(k),d);
function store(k,v) {
  try {
    if (v === undefined) localStorage.removeItem(slot(k));
    else localStorage.setItem(slot(k),JSON.stringify(v));
    return true;
  } catch {
    $('#warning').hidden=false; $('#warning').textContent=T.storageError; return false;
  }
}
const pop = el => { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); };
const flash = (el, text, ms) => { el.textContent = text; clearTimeout(el.timer); el.timer = setTimeout(() => { el.textContent = ''; }, ms); };

// ================================================================ мова й дані
const LANGS = Object.keys(KQ.langs);
const LANG = (() => {
  const saved = load('kq-lang', null);
  if (LANGS.includes(saved)) return saved;
  const browser = (navigator.language || '').slice(0, 2).toLowerCase();
  return LANGS.includes(browser) ? browser : 'uk';
})();
const L = KQ.langs[LANG];
const T = L.ui, LINES = L.lines, VOICED = new Set(L.audio), ALLERGENS = L.allergens;
const im = name => 'img/' + (KQ.img[name] || name + '.png');
const helper = load('kq-helper',0);
const helperNames = T.helpers.split(' / ');
const adapt = text => {
  if (!helper) return text;
  const words = {
    uk:[[/мамою/gi,'татом','дорослим'],[/маму/gi,'тата','дорослого'],[/мама/gi,'тато','дорослий']],
    en:[[/\bmom\b/gi,'dad','a grown-up'],[/\bher\b/g,'him','them']],
    es:[[/mamá/gi,'papá','un adulto']],
    de:[[/mama/gi,'Papa','ein Erwachsener']]
  };
  for (const pair of words[LANG]) text=text.replace(pair[0],m=>m[0]===m[0].toUpperCase()?pair[helper][0].toUpperCase()+pair[helper].slice(1):pair[helper]);
  return text;
};
T.callMom=T.calls.split(' / ')[helper];
for(const k of ['byMom','tips','momTag']) T[k]=adapt(T[k]);
const BUILT = L.quests;
for (const q of BUILT) {
  for(const g of q.ingr) g.label=adapt(g.label);
  for(const s of q.steps) s.text=adapt(s.text);
}
BUILT.forEach((q, i) => { q.k = i; q.no = '№' + (i + 1); });

// ================================================================ стан (усе зберігається лише на пристрої)
const NEW_PROGRESS = () => ({xp: 0, runs: {}, clean: 0, yum: 0, seen: []});
let marks = load('kq-stars', {});            // {ключ квесту: {s: зірочки 1–3, f: смайлик 1–3}}
let progress = Object.assign(NEW_PROGRESS(), load('kq-prog', {}));
let name = load('kq-name', ''), voiceOn = load('kq-voice', true), sfxOn = load('kq-sfx', true);
let favs = load('kq-fav', []), excluded = load('kq-allergy', []);
let custom = load('kq-custom', []), Q = [];   // Q — усі квести: вбудовані + свої
for(const q of custom) {
  for(const s of q.steps) if(!q.reviewed || KQParser.danger(s.text)) s.mom=true;
  for(const g of q.ingr) g.al=[...new Set([...g.al,...KQParser.ingInfo(g.label).al])];
}
let session = null, pendingYum = false, rewardTimer;
let qi = 0, si = 0, cur = null;               // відкритий квест, крок і сам квест з урахуванням алергенів
let tab = 'all', awarded = false, cleaned = false, taps = 0;
const saveMarks = () => store('kq-stars', marks), saveProgress = () => store('kq-prog', progress);
const key = i => Q[i].k;                      // сталий ключ квесту: номер у вбудованих, 'c<час>' у своїх
const pic = q => q.photo || im(q.img);
const starsOf = k => (marks[k] || {}).s || 0;
function rebuild() { Q = BUILT.concat(custom.map((c, j) => Object.assign(c, {no: T.myNo + (j + 1), custom: true}))); }
rebuild();

// ================================================================ рівні й наліпки
const LEVELS = [0, 20, 50, 100, 170, 260, 380].map((xp, k) => ({xp, name: T.lv[k]}));
const levelOf = xp => LEVELS.reduce((best, l, k) => xp >= l.xp ? k : best, 0);
const levelPct = xp => { const i = levelOf(xp); return i === LEVELS.length - 1 ? 100 : Math.round((xp - LEVELS[i].xp) / (LEVELS[i + 1].xp - LEVELS[i].xp) * 100); };
const runsTotal = () => Object.values(progress.runs).reduce((a, b) => a + b, 0);
const cooked = i => (progress.runs[key(i)] || 0) > 0;
const cookedSome = (ids, n) => ids.filter(cooked).length >= n;
const BADGES = [
  {id: 'first', img: 'ic_chef_hat', got: () => runsTotal() >= 1},
  {id: 'five', img: 'ic_star', got: () => runsTotal() >= 5},
  {id: 'ten', img: 'ic_star', got: () => runsTotal() >= 10},
  {id: 'taste5', img: 'ic_face_yum', got: () => Object.keys(progress.runs).length >= 5},
  {id:'team', img:'ic_apron', got:()=>progress.clean>=1 && runsTotal()>=2},
  {id:'all',img:'ic_heart',got:()=>{const ids=available().filter(i=>!Q[i].custom);return ids.length>0 && ids.every(cooked);}},
  {id: 'clean3', img: 'ic_sponge', got: () => progress.clean >= 3},
  {id: 'clean10', img: 'ic_wash', got: () => progress.clean >= 10},
  {id: 'breakfast', img: 'ic_egg', got: () => cookedSome([0, 1, 5, 13], 2)},
  {id: 'fruit', img: 'ic_banana', got: () => cookedSome([3, 7, 10, 14], 2)},
  {id: 'veg', img: 'ic_cucumber', got: () => cookedSome([2, 8, 11, 12], 2)},
  {id: 'again', img: 'ic_heart', got: () => Object.values(progress.runs).some(n => n >= 3)},
  {id: 'yum', img: 'ic_face_yum', got: () => progress.yum >= 5},
];
const earned = () => BADGES.filter(b => progress.seen.includes(b.id) || b.got()).map(b => b.id);

// ================================================================ алергени
// Рецепт ховається, якщо алерген в обов'язковому продукті; необов'язковий продукт прибирається разом зі своїм кроком.
function effective(i) {
  const q=KQFilter(Q[i],excluded);
  if(!q)return null;
  return {...q,i,clean:q.custom ? cleanFor(q.ingr) : q.clean};
}
const available = () => Q.map((_, i) => i).filter(i => effective(i));
function cleanFor(ingr) {   // «прибери за собою» для власного рецепта
  const extra = KQParser.leftovers(ingr);
  return (extra ? [{img: 'ic_' + extra, text: T[extra], a: 'c_' + extra}] : []).concat(L.cleanBase);
}

// ================================================================ звуки (без файлів) і озвучка
let audioCtx = null;
function tone(freq, dur = .12, type = 'sine', when = 0, vol = .18) {
  if (!sfxOn) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator(), gain = audioCtx.createGain(), t = audioCtx.currentTime + when;
    osc.type = type; osc.frequency.value = freq;
    gain.gain.setValueAtTime(vol, t); gain.gain.exponentialRampToValueAtTime(.001, t + dur);
    osc.connect(gain); gain.connect(audioCtx.destination); osc.start(t); osc.stop(t + dur + .02);
  } catch (e) {}
}
const ding = () => { tone(880, .15, 'triangle'); tone(1320, .2, 'triangle', .08); };
const fanfare = () => [523, 659, 784, 1047].forEach((f, k) => tone(f, .25, 'triangle', k * .12, .2));

// Готовий mp3, а якщо його для цієї репліки немає — голос пристрою.
const player = new Audio(); player.preload = 'auto';
function hush() { player.onended=null;player.pause(); }

// Мішання й розминання: одне натискання — і грає мелодія, лічильник рахує сам (руки вільні, щоб працювати).
// У власних рецептах лічильник буває лише на таких кроках (recipe-parser.js, TAP), тож там мелодія завжди.
const musical = s => !!(s.stir || s.mash || cur.custom);
const goText = s => s.stir || cur.custom && KQParser.isStir(s.text) ? T.stirGo : T.musicGo;
const stirSnd = new Audio('audio/sfx/stir.wav'); stirSnd.loop = true; stirSnd.preload = 'auto';
let stirTimer = null;
function stopStir() { clearInterval(stirTimer); stirTimer = null; stirSnd.pause(); $('#tapper').classList.remove('going'); }
const STIR_TURN = 1200;   // один оберт = один такт мелодії (tools/stir_sfx.py: 10 тактів по 1,2 с)
function startStir(s) {
  stirSnd.currentTime = (taps * STIR_TURN / 1000) % (stirSnd.duration || 12);   // після паузи — з того ж такту
  if (sfxOn) stirSnd.play().catch(() => {});
  $('#tapper').classList.add('going');
  stirTimer = setInterval(() => {
    taps++; checkpoint(); tapperText(s); pop($('#tapper'));
    if (taps >= s.tap) { stopStir(); $('#tapper').classList.add('full'); confetti(); say('tap_ok'); }
  }, STIR_TURN);
}
function say(id, fallback, force) {
  if (!voiceOn && !force) return;
  hush();
  // Використовуємо лише записи проєкту. Для нових дорослих дій
  // додаємо звернення з оригінального запису, якщо його ще немає.
  const hasAudio=id && VOICED.has(id) && adapt(LINES[id])===LINES[id];
  const isAdult=viewNow()==='step' && cur.steps[si].mom && cur.steps[si].a===id;
  const play=src=>{player.src=src;player.play().catch(()=>{});};
  const line=()=>{player.onended=null;if(hasAudio)play((LANG==='uk'?'audio/':'audio/'+LANG+'/')+id+'.mp3');};
  if(!helper && isAdult && (!hasAudio || !LINES[id].startsWith(T.callMom))){
    player.onended=line;play('audio/sfx/call_'+LANG+'.mp3');
  }else line();
}
const stepLine = s => (s.mom ? T.callMom + ' ' : '') + plain(s.text);

function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const box = document.createElement('div'); box.className = 'conf';
  const colors = ['#ffd54f', '#e8641b', '#43a047', '#f48fb1', '#64b5f6'];
  box.innerHTML = Array.from({length: 60}, (_, i) => `<i style="left:${Math.random() * 100}%;background:${colors[i % 5]};animation-delay:${Math.random() * .6}s"></i>`).join('');
  document.body.appendChild(box); setTimeout(() => box.remove(), 3200);
}

// ================================================================ екрани
const viewNow = () => { const v = $('.view.on'); return v ? v.id.slice(2) : ''; };
function checkpoint() {
  if(!session)return;
  if(viewNow()==='step')session.counts[si]=taps;
  session.time=Date.now();
  store('kq-resume',session);
}
function show(v) {
  if ($('#adultDialog').open) $('#adultDialog').close();
  if(v!=='done'){clearTimeout(rewardTimer);$('#ov').hidden=true;}

  hush(); stopStir();   // інший екран — попередня репліка замовкає
  $$('.view').forEach(x => x.classList.toggle('on', x.id === 'v-' + v));
  window.scrollTo(0, 0);
  const cooking = v === 'step' || v === 'clean';
  keepAwake(cooking);
  if (cooking && session) {
    session.si=v==='clean'?cur.steps.length:si;
    session.started=true; session.paused=false;
    checkpoint();
  }
  // «Назад» на телефоні веде на попередній екран, а не закриває застосунок посеред рецепта
  if (v !== 'home' && !(history.state && history.state.kq)) history.pushState({kq: 1}, '');
}

const starRow = n => [1, 2, 3].map(k => `<img src="${im(k <= n ? 'ic_star' : 'ic_star_empty')}" alt="">`).join('');
const levelHtml = () => { const i = levelOf(progress.xp);
  return `<span class="badge">${i + 1}</span><span>${LEVELS[i].name}<span class="bar2"><i style="width:${levelPct(progress.xp)}%"></i></span></span>`; };

function nameBox(open) {
  $('#nameBox').hidden = !open;
  if (open) { $('#nameHome').value = name; setTimeout(() => $('#nameHome').focus({preventScroll: true}), 50); }
}
function showName() {
  $('#editTxt').textContent = name ? T.changeName : T.enterName;
  $('#hello').textContent = name ? fmt(T.helloName, {n: name}) : T.helloDef;
  $('#dname').textContent = name || T.youngChef;
  $('#nameIn').value = name;
}

function home() {
  if(viewNow()==='done' && pendingYum && progress.yum>=5 && !progress.seen.includes('yum')){
    progress.seen.push('yum');saveProgress();
    overlay(im('ic_face_yum'),T.newSticker,T.badges.yum,'badge');
    $('#ovok').onclick=()=>{$('#ov').hidden=true;home();};return;
  }
  if(session?.started){session.paused=true;store('kq-resume',session);}
  session=null;
  const r=load('kq-resume',null), idx=r?Q.findIndex(q=>q.k===r.k):-1;
  $('#continueQ').hidden=idx<0 || !effective(idx);
  if(!$('#continueQ').hidden) $('#continueQ').textContent='▶ '+T.continueQ+' · '+Q[idx].title;
  if (location.hash) history.replaceState(history.state, '', location.pathname + location.search);
  const ok = available(), list = tab === 'fav' ? ok.filter(i => favs.includes(key(i))) : ok;
  $$('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
  const cards = list.map(i => { const q = effective(i); return `<button class="q" data-q="${i}" style="--c:${q.color};--soft:${q.soft}">
    <span class="n">${cooked(i)?"✓ ":""}${q.no}</span>${favs.includes(q.k) ? `<span class="fav">${icon('heart')}</span>` : ''}
    <div class="d${q.custom && !q.photo ? ' nopic' : ''}"><img src="${pic(q)}" alt="" loading="lazy"></div>
    <b>${esc(q.title)}</b><div class="st">${starRow(starsOf(q.k))}</div></button>`; }).join('');
  const addCard = `<button class="q addq" data-add="1"><span class="plus">+</span><b>${T.addOwn}</b><span class="sub" style="margin:0;font-size:13px">${T.addOwnSub}</span></button>`;
  const empty = text => `<p class="hidnote" style="grid-column:1/-1">${text}</p>`;
  $('#grid').innerHTML = tab === 'all' ? (cards || empty(T.noRecipes)) + addCard : cards || empty(T.favEmpty);
  const hidden = Q.length - ok.length;
  $('#hidnote').textContent = hidden ? fmt(T.hidden, {n: hidden}) : '';
  $('#total').textContent = ok.reduce((sum, i) => sum + starsOf(key(i)), 0);
  $('#lvBtn').innerHTML = levelHtml();
  showName(); show('home');
}

function ingHtml(g) {
  const n = g.n, few = n >= 2 && n <= 3;
  const one = g.img ? `<img src="${im(g.img)}" alt="">` : `<span class="letter">${esc((g.label.replace(/^[\d\s.,/½¼-]+/, '')[0] || '?').toUpperCase())}</span>`;
  const pics = few && g.img ? Array(n).fill(one).join('') : one + (n > 3 ? `<span class="times">×${n}</span>` : '');
  return `<button class="ing" data-a="${g.a || ''}"><span class="pics${few ? ' many' : ''}">${pics}</span><span class="l">${n ? `<b>${n}</b> ` : ''}${esc(g.label)}</span></button>`;
}

function quest(i, quiet) {
  const q = effective(i); if (!q) return home();
  qi = i; cur = q; awarded = false; cleaned = false; pendingYum=false;
  const saved=load('kq-resume',null);
  session=saved?.k===key(i) && saved.v===2 ? saved :
    {v:2,k:key(i),si:0,counts:{},tasks:[],items:[],started:false};
  $('#outline').innerHTML=q.steps.map(s=>'<li class="'+(s.mom?'grown':'')+'">'+esc(stepLine(s))+'</li>').join('');
  $('#review').open=!!q.custom;
  $('#approval').hidden=!(q.custom||q.without.length);
  $('#checked').checked=false;
  $('#start span').textContent=session.started?T.continueQ:T.start;
  $('#start').disabled=!$('#approval').hidden;
  $('#checked').onchange=()=>{$('#start').disabled=!$('#checked').checked;};
  const v = $('#v-quest'); v.style.setProperty('--c', q.color); v.style.setProperty('--soft', q.soft);
  $('#qn').textContent = q.custom ? q.no : T.questNo + (i + 1);
  $('#qdish').classList.toggle('nopic', !!(q.custom && !q.photo));
  $('#qdish').innerHTML = `<img src="${pic(q)}" alt="">` + (q.time ? `<div class="timer"><img src="${im('ic_clock')}" alt="">${esc(q.time)}</div>` : '');
  $('#qadmin').hidden = !q.custom;
  $('#qtitle').textContent = q.title; $('#qsub').textContent = q.sub;
  $('#qnote').hidden = !q.without.length; $('#qnote').textContent = q.without.length ? fmt(T.withoutAl, {x: q.without.join(', ')}) : '';
  $('#qings').innerHTML = q.ingr.map(ingHtml).join('');
  restoreTicks('#qings .ing',session.items,'#start'); $('#qmsg').textContent = '';
  const fav = favs.includes(q.k); $('#fav').classList.toggle('on', fav); $('#fav').setAttribute('aria-pressed', fav);
  show('quest');
  if (!quiet) say(q.a, q.title + '. ' + q.sub);
  q.steps.forEach(s => { if (s.img) new Image().src = im(s.img); });   // малюнки кроків — наперед
}

function step(k) {
  stopStir();   // мелодія попереднього кроку: до tapperText, бо він дивиться на stirTimer
  si = k; const q = cur, s = q.steps[k];
  $('#v-step').style.setProperty('--c', q.color);
  $('#dots').innerHTML = q.steps.map((_, j) => `<i class="${j <= k ? 'on' : ''} ${j === k ? 'cur' : ''}"></i>`).join('');
  $('#card').classList.toggle('mom', s.mom);
  $('#snum').textContent = k + 1;
  const icons = s.icons && s.icons.length ? s.icons : [s.mom ? 'ic_mom' : 'ic_kid'];
  $('#sart').innerHTML = s.img ? `<img src="${im(s.img)}" alt="">` : `<div class="icons">${icons.map(x => `<img src="${im(x)}" alt="">`).join('')}</div>`;
  $('#stx').innerHTML = q.custom ? esc(s.text) : s.text;
  taps = Math.min(session.counts[k]||0,s.tap||0); const t = $('#tapper'); t.hidden = !s.tap; t.classList.toggle('full',!!s.tap&&taps===s.tap); if (s.tap) tapperText(s);
  pop($('#card'));
  $('#next').classList.toggle('grown',s.mom);
  $('#speak').disabled=!VOICED.has(s.a)||adapt(LINES[s.a])!==LINES[s.a];
  if(s.mom&&!helper)$('#speak').disabled=false;
  $('#speak').hidden=$('#speak').disabled;
  $('#next').innerHTML = s.mom ? esc(T.confirmStep) : `${icon('check')} ${esc(T.did)}`;
  show('step'); say(s.a, stepLine(s));
}
const tapperText = s => { $('#tapper').innerHTML = !musical(s) || taps || stirTimer ? `${taps}<small>${T.tapOf} ${s.tap}</small>` : `<span class="go">${esc(goText(s))}</span>`; };

function clean() {
  $('#ctasks').innerHTML = cur.clean.map(c => `<button class="task" data-c="${c.a}"><img src="${im(c.img)}" alt="">${esc(c.text)}</button>`).join('');
  cleaned=restoreTicks('#ctasks .task',session.tasks,'#cdone');
  $('#cdone').disabled=!cleaned;
  show('clean'); say('clean');
}

function award() {   // досвід за квест — один раз за проходження
  if (awarded) return {gain: 0, fresh: []};
  awarded = true;
  const before = levelOf(progress.xp), first = !cooked(qi);
  const gain = 10 + (first ? 5 : 0) + (cleaned ? 5 : 0);
  progress.xp += gain; progress.runs[key(qi)] = (progress.runs[key(qi)] || 0) + 1; if (cleaned) progress.clean++;
  saveProgress();
  return {gain, first, up: levelOf(progress.xp) > before, fresh: earned().filter(b => !progress.seen.includes(b))};
}

function done() {
  if(viewNow()!=='clean'||awarded)return;
  store('kq-resume'); session=null;
  const r = award(), m = marks[key(qi)] || {};
  $('#dart').innerHTML = `<img src="${pic(cur)}" alt="">`;
  $('#dstars').innerHTML = [1, 2, 3].map(k => `<button data-s="${k}" aria-label="${T.star} ${k}"><img alt=""></button>`).join('');
  paintStars(m.s || 0);
  $$('#faces button').forEach(b => b.classList.toggle('on', +b.dataset.f === m.f));
  $('#xp').hidden = !r.gain; $('#xp').textContent = fmt(T.xpGain, {n: r.gain}) + (r.first ? T.newDish : '') + (cleaned ? T.cleanBonus : '');
  $('#dlv').innerHTML = levelHtml();
  show('done'); confetti(); fanfare(); say('done');
  // вітання з новим рівнем і наліпками — по одному, після фанфар
  const queue = [];
  if (r.up) queue.push(() => overlay(im('ic_chef_hat'), T.newLevel, fmt(T.nowYou, {x: LEVELS[levelOf(progress.xp)].name}), 'lvl'));
  r.fresh.forEach(id => { const b = BADGES.find(x => x.id === id); queue.push(() => overlay(im(b.img), T.newSticker, T.badges[id], 'badge')); });
  progress.seen = earned(); saveProgress();
  const next = () => { $('#ov').hidden = true; const f = queue.shift(); if (f && viewNow() === 'done') f(); };
  $('#ovok').onclick = next;
  rewardTimer=setTimeout(next, 1600);
}
function paintStars(n) {
  $$('#dstars button').forEach(b => { const on = +b.dataset.s <= n; b.classList.toggle('on', on); b.querySelector('img').src = im(on ? 'ic_star' : 'ic_star_empty'); });
}
function overlay(img, title, text, line) {
  $('#ovimg').src = img; $('#ovt').textContent = title; $('#ovx').textContent = text;
  $('#ov').hidden = false; confetti(); fanfare(); say(line, title + ' ' + text);
}

function awards() {
  const i = levelOf(progress.xp), have = earned();
  $('#lvname').textContent = LEVELS[i].name; $('#lvnum').textContent = fmt(T.lvOfN, {i: i + 1, n: LEVELS.length});
  $('#lvbar').style.width = levelPct(progress.xp) + '%';
  $('#lvnext').textContent = i < LEVELS.length - 1 ? fmt(T.lvNext, {n: LEVELS[i + 1].xp - progress.xp, x: LEVELS[i + 1].name}) : T.top;
  $('#stk').innerHTML = BADGES.map(b => `<div class="${have.includes(b.id) ? '' : 'no'}"><img src="${im(b.img)}" alt="">${T.badges[b.id]}</div>`).join('');
  $('#stkn').textContent = fmt(T.nOfM, {a: have.length, b: BADGES.length});
  const goals=[['first',runsTotal(),1],['clean3',progress.clean,3],['taste5',Object.keys(progress.runs).length,5],['ten',runsTotal(),10],['clean10',progress.clean,10]];
  const goal=goals.find(([id])=>!have.includes(id));
  $('#target').hidden=!goal;
  if(goal)$('#target').textContent=T.nextPrize+' • '+T.badges[goal[0]]+' '+goal[1]+' / '+goal[2];
  show('awards');
}

function diploma() {
  const ok = available(), n = ok.filter(cooked).length;
  $('#dgrid').innerHTML = ok.map(i => `<div><img src="${im(cooked(i) ? 'ic_star' : 'ic_star_empty')}" alt=""><span>${Q[i].custom ? '✎' : i + 1}</span></div>`).join('');
  $('#dlvl').textContent = LEVELS[levelOf(progress.xp)].name;
  $('#dnote').textContent = ok.length && n === ok.length ? T.allDone : fmt(T.doneOf, {n, m: ok.length});
  show('dipl'); if (ok.length && n === ok.length) { confetti(); say('dipl'); }
}

function allergy() {
  $('#alist').innerHTML = ALLERGENS.map(a => {
    const hide = [], trim = [];   // рецепти, які сховаються, і рецепти, з яких приберемо продукт
    Q.forEach(q => { const hit = q.ingr.filter(g => g.al.includes(a.id)); if (hit.length) (q.custom || q.a==='q3' || hit.some(g => !g.opt) ? hide : trim).push(esc(q.title)); });
    const on = excluded.includes(a.id);
    return `<label class="al${on ? ' on' : ''}"><input type="checkbox" data-al="${a.id}"${on ? ' checked' : ''}><span><b>${a.name}</b><p>${a.note}</p>
      ${hide.length ? `<p>${T.willHide}${hide.join(', ')}</p>` : ''}${trim.length ? `<p>${T.willRemove}${trim.join(', ')}</p>` : ''}</span></label>`; }).join('');
  $('#asum').textContent = excluded.length ? fmt(T.showing, {n: available().length, m: Q.length}) : fmt(T.showingAll, {m: Q.length});
  show('allergy');
}

// ================================================================ натискання
document.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t) return;
  const d = t.dataset;
  if (d.go === 'home') return home();
  if (d.go === 'parents') return parents();
  if (d.tab) { tab = d.tab; return home(); }
  if (d.q) return quest(+d.q);
  if (d.add) return editor();
  if (d.lang) { if (d.lang !== LANG) { store('kq-lang', d.lang); location.reload(); } return; }
  if (t.classList.contains('ing')) return tick(t, '#qings .ing', '#start', () => say('found'), () => say(d.a, t.textContent.trim()));
  if (d.c) return tick(t, '#ctasks .task', '#cdone', () => { cleaned = true; fanfare(); say('clean_ok'); }, () => say(d.c, t.textContent.trim()));
  if (d.s) return rate({s: +d.s});
  if (d.f) return rate({f: +d.f});
});

// Галочка на продукті чи завданні; коли позначено все — кнопка «далі» пульсує.
function restoreTicks(selector, ticks, next) {
  const buttons=[...$$(selector)];
  buttons.forEach((el,i)=>el.classList.toggle('ok',ticks.includes(i)));
  const ready=buttons.length>0 && buttons.every(el=>el.classList.contains('ok'));
  $(next).classList.toggle('pulse',ready); return ready;
}
function tick(btn, all, nextBtn, onAll, onOne) {
  const on = btn.classList.toggle('ok'); pop(btn);
  const every = [...$$(all)].every(x => x.classList.contains('ok'));
  $(nextBtn).classList.toggle('pulse', every);
  const which=all==='#ctasks .task'?'tasks':'items';
  session[which]=[...$$(all)].flatMap((el,i)=>el.classList.contains('ok')?[i]:[]);
  if(which==='tasks'){cleaned=every;$('#cdone').disabled=!every;}
  checkpoint();
  if (!on) return;
  ding();
  if (every) { confetti(); onAll(); } else onOne();
}

// Оцінка після квесту: зірочки (s) і смайлик «смачно?» (f)
function rate({s, f}) {
  const k = key(qi), m = marks[k] = marks[k] || {};
  if (s) { m.s = s; tone(600 + s * 200, .15, 'triangle'); }
  if (f) {
    if ((f===3)!==pendingYum) {
      pendingYum=f===3; progress.yum+=pendingYum?1:-1;
      saveProgress();
    }
    m.f = f; if (!m.s) m.s = 1;
    $$('#faces button').forEach(b => b.classList.toggle('on', +b.dataset.f === f));
    if (f === 3) say('yum');
  }
  saveMarks(); paintStars(m.s || 0);
}

document.addEventListener('change', e => {
  const a = e.target.dataset && e.target.dataset.al; if (!a) return;
  excluded = e.target.checked ? [...new Set([...excluded, a])] : excluded.filter(x => x !== a);
  store('kq-allergy', excluded); store('kq-resume'); allergy();
});

$('#start').onclick = () => {
  if(!cur.steps.length || $('#start').disabled)return;
  if(session.started && session.si>=cur.steps.length) clean();
  else step(session.started ? session.si : 0);
};
function advance() { if(si<cur.steps.length-1)step(si+1);else clean(); }
$('#next').onclick = () => {
  if(viewNow()!=='step')return;
  if(!cur.steps[si].mom)return advance();
  hush(); stopStir();
  $('#adultText').textContent=plain(cur.steps[si].text);
  $('#adultDialog').showModal();
};
$('#adultCancel').onclick=()=>$('#adultDialog').close();
$('#sback').onclick=()=>si>0?step(si-1):quest(qi);
$('#cback').onclick = () => step(cur.steps.length - 1);
$('#cdone').onclick = done;
$('#cskip').onclick = () => { cleaned = false; done(); };
$('#speak').onclick = () => { const s = cur.steps[si]; say(s.a, stepLine(s), true); };
$('#tapper').onclick = () => {
  const s = cur.steps[si]; if (taps >= s.tap) return;
  if (!musical(s)) {                         // рахуємо натискання (полунички, яйце, кульки)
    taps++; checkpoint(); tone(400 + taps * 60, .1, 'square', 0, .08); tapperText(s); pop($('#tapper'));
    if (taps === s.tap) { $('#tapper').classList.add('full'); confetti(); say('tap_ok'); }
    return;
  }
  if (stirTimer) return stopStir();          // ще раз натиснули — пауза
  hush(); startStir(s); tapperText(s); pop($('#tapper'));
};
$('#fav').onclick = () => {
  const k = key(qi), on = !favs.includes(k);
  favs = on ? [...favs, k] : favs.filter(x => x !== k); store('kq-fav', favs);
  $('#fav').classList.toggle('on', on); $('#fav').setAttribute('aria-pressed', on); pop($('#fav')); if (on) ding();
  flash($('#qmsg'), on ? T.saved : T.unsaved, 2500);
};
$('#share').onclick = async () => {
  const q = cur, msg = $('#qmsg');
  // свій рецепт є лише на цьому пристрої, тож ділимося текстом; вбудований — посиланням …/#q3
  const text = q.custom || q.without.length ? [q.title, '', T.needTxt, ...q.ingr.map(g => '• ' + (g.n?g.n+' ':'') + g.label), '', T.stepsTxt,
    ...q.steps.map((s, k) => `${k + 1}. ${s.mom ? T.momTag : ''}${plain(s.text)}`)].join('\n') : T.shareTxt + q.title;
  const url = q.custom || q.without.length ? undefined : location.href.split('#')[0] + '#q' + (qi + 1);
  try {
    if (navigator.share) return await navigator.share({title: q.title, text, url});
    await navigator.clipboard.writeText(url || text);
    flash(msg, url ? T.copiedL : T.copiedR, 4000);
  } catch (e) { if (url && e && e.name !== 'AbortError') flash(msg, url, 8000); }
};

// ================================================================ свій рецепт: редактор
const COLORS = [['#ffcc80', '#fff3e0'], ['#a5d6a7', '#f1f8e9'], ['#90caf9', '#e3f2fd'], ['#ce93d8', '#f3e5f5'], ['#f48fb1', '#fce4ec'], ['#fff59d', '#fffde7']];
const NEW_ING = () => ({label: '', img: null, al: [], opt: false, n: 0, a: null});
const NEW_STEP = () => ({text: '', mom: true, tap: 0, need: null, img: null, icons: []});
let draft = null, editKey = null;

function editor(k) {
  editKey = k || null; const q = k ? custom.find(c => c.k === k) : null;
  draft = q ? JSON.parse(JSON.stringify(q)) : null;
  $('#atitle').value = q ? q.title : ''; $('#atime').value = q ? q.time : '';
  $('#araw').value = ''; $('#afile').value = ''; $('#aphoto').value = ''; $('#afname').textContent = '';
  $('#apaste').hidden = !!q; $('#amsg').textContent = '';
  $('#aphotoPrev').innerHTML = q && q.photo ? `<img src="${q.photo}" alt="">` : '';
  $('#addH').textContent = q ? T.editRecipe : T.addH;
  drawDraft(); show('add');
}
function drawDraft() {
  $('#draftCheck').checked=false;
  $('#asave').disabled=true;
  $('#apreview').hidden = !draft; if (!draft) return;
  const allergenNames = g => g.al.map(a => (ALLERGENS.find(x => x.id === a) || {}).name).join(', ');
  $('#aings').innerHTML = draft.ingr.map((g, j) => `<div class="arow">
    ${g.img ? `<img src="${im(g.img)}" alt="">` : `<span class="letter">${esc(g.label.replace(/^[\d\s.,/-]+/, '')[0] || '?')}</span>`}
    <input data-ai="${j}" value="${esc(g.label)}" aria-label="${T.product}">
    <button class="x" data-adel="i${j}" aria-label="${T.remove}">✕</button>
    <details class="extraAl"><summary>${esc(T.manual)} · ${esc(allergenNames(g)||'—')}</summary>
    ${ALLERGENS.map(a=>`<label><input type="checkbox" data-mark="${j}" value="${a.id}" ${g.al.includes(a.id)?'checked':''} ${KQParser.ingInfo(g.label).al.includes(a.id)?'disabled':''}>${esc(a.name)}</label>`).join('')}</details></div>`).join('')
    || `<p class="hidnote">${T.noIngs}</p>`;
  $('#asteps').innerHTML = draft.steps.map((s, k) => `<div class="arow step${s.mom ? ' mom' : ''}"><b class="num">${k + 1}</b>
    <textarea data-as="${k}" rows="2" aria-label="${T.stepN} ${k + 1}">${esc(s.text)}</textarea>
    <button class="x" data-adel="s${k}" aria-label="${T.delStep}">✕</button>
    <button class="who" data-awho="${k}">${s.mom ? T.byMom : T.byKid}</button></div>`).join('');
  const kid = draft.steps.filter(s => !s.mom).length;
  $('#asum2').textContent = fmt(T.stepsSum, {n: draft.steps.length, k: kid, m: draft.steps.length - kid});
}
const readText = file => new Promise(done => { const r = new FileReader(); r.onload = () => done(r.result); r.onerror = () => done(''); r.readAsText(file); });
// фото страви зменшуємо до 900 px, щоб кілька рецептів уміщалися в пам'ять пристрою
const shrinkPhoto = file => new Promise(done => {
  const img = new Image();
  img.onload = () => {
    const k = Math.min(1, 900 / Math.max(img.width, img.height)), c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    URL.revokeObjectURL(img.src); done(c.toDataURL('image/jpeg', .8));
  };
  img.onerror = () => done(null);
  img.src = URL.createObjectURL(file);
});
function saveDraft() {
  if(!draft || !$('#draftCheck').checked)return;
  draft.ingr = draft.ingr.filter(g => g.label.trim());
  draft.steps = draft.steps.filter(s => s.text.trim());
  if (!draft.steps.length) { drawDraft(); $('#amsg').textContent = T.noSteps; return; }
  // після правок — заново малюнки, алергени й зв'язки кроків із продуктами
  draft.reviewed=true;
  draft.ingr.forEach(g => {const info=KQParser.ingInfo(g.label);
    Object.assign(g,info,{a:null,opt:false,al:[...new Set([...info.al,...(g.manual||[])])]});
  });
  draft.steps.forEach(s=>{if(KQParser.danger(s.text))s.mom=true;});
  draft.steps.forEach(s => Object.assign(s, KQParser.stepLinks(s.text, s.mom, draft.ingr), {a: null}));
  const before = editKey && custom.find(x => x.k === editKey), color = COLORS[custom.length % COLORS.length];
  const q = Object.assign({k: 'c' + Date.now(), color: color[0], soft: color[1], sub: T.myRecipe}, before, draft, {
    title: $('#atitle').value.trim() || draft.title || T.myRecipe, time: $('#atime').value.trim(),
    img: 'ic_chef_hat', clean: cleanFor(draft.ingr), a: null});
  const next = before ? custom.map(x => x.k === editKey ? q : x) : custom.concat([q]);
  try { localStorage.setItem(slot('kq-custom'), JSON.stringify(next)); }
  catch (e) { $('#amsg').textContent = T.saveFail; return; }   // зазвичай — завелике фото
  custom = next; rebuild(); ding();
  if(load('kq-resume',null)?.k===q.k)store('kq-resume');
  const i=Q.findIndex(x=>x.k===q.k);
  if(!effective(i)){home();$('#hidnote').textContent=T.blocked;return;}
  quest(i);
}
$('#aparse').onclick = async () => {
  let raw = $('#araw').value; const file = $('#afile').files[0];
  if (!raw.trim() && file) raw = await readText(file);
  if (!raw.trim()) { $('#amsg').textContent = T.pasteFirst; return; }
  const r = KQParser.parseRecipe(raw); draft = Object.assign(draft || {}, r);
  if (!$('#atitle').value.trim() && r.title) $('#atitle').value = r.title;
  $('#amsg').textContent = r.steps.length ? '' : T.noStepsFound;
  drawDraft(); $('#apreview').scrollIntoView({behavior: 'smooth'});
};
$('#afile').onchange = async e => { const f = e.target.files[0]; if (f) { $('#araw').value = await readText(f); $('#afname').textContent = f.name; } };
$('#aphoto').onchange = async e => {
  const f = e.target.files[0], data = f && await shrinkPhoto(f); if (!data) return;
  draft = draft || {title: '', ingr: [], steps: []}; draft.photo = data;
  $('#aphotoPrev').innerHTML = `<img src="${data}" alt="">`; drawDraft();
};
$('#asave').onclick = saveDraft;
$('#draftCheck').onchange=()=>{$('#asave').disabled=!$('#draftCheck').checked;};
$('#aaddStep').onclick = () => { draft.steps.push(NEW_STEP()); drawDraft(); const all = $$('#asteps textarea'); all[all.length - 1].focus(); };
$('#aaddIng').onclick = () => { draft.ingr.push(NEW_ING()); drawDraft(); const all = $$('#aings input[data-ai]'); all[all.length - 1].focus(); };
$('#v-add').addEventListener('input', e => { const d = e.target.dataset;
  if(e.target.id==='draftCheck')return;
  $('#draftCheck').checked=false;$('#asave').disabled=true;
  if(d.ai)draft.ingr[+d.ai].label=e.target.value;
  if(d.as){
    const st=draft.steps[+d.as]; st.text=e.target.value;st.mom=true;
    e.target.closest('.arow').classList.add('mom');
    e.target.nextElementSibling.nextElementSibling.textContent=T.byMom;
  }
});
$('#v-add').addEventListener('change', e=>{
  const d=e.target.dataset;
  if(d.mark){
    const g=draft.ingr[+d.mark], set=new Set(g.manual||[]);
    if(e.target.checked)set.add(e.target.value);else set.delete(e.target.value);
    g.manual=[...set];g.al=[...new Set([...KQParser.ingInfo(g.label).al,...g.manual])];
    e.target.closest('details').querySelector('summary').textContent=T.manual+' · '+ALLERGENS.filter(a=>g.al.includes(a.id)).map(a=>a.name).join(', ');
  }
  if(d.ai){
    const g=draft.ingr[+d.ai];Object.assign(g,KQParser.ingInfo(g.label));g.manual=[];drawDraft();
  }
});
$('#v-add').addEventListener('click', e => { const t = e.target.closest('button'); if (!t) return; const d = t.dataset;
  if (d.awho) { const s = draft.steps[+d.awho]; if(KQParser.danger(s.text)){alert(T.grownOnly);return;} s.mom = !s.mom; drawDraft(); }
  if (d.adel) { (d.adel[0] === 'i' ? draft.ingr : draft.steps).splice(+d.adel.slice(1), 1); drawDraft(); } });
$('#qedit').onclick = () => editor(key(qi));
$('#qdel').onclick = () => {
  if (!confirm(fmt(T.delQ, {x: Q[qi].title}))) return;
  const k = key(qi);
  if(load('kq-resume',null)?.k===k)store('kq-resume');
  custom = custom.filter(c => c.k !== k); store('kq-custom', custom);
  favs = favs.filter(x => x !== k); store('kq-fav', favs);
  delete marks[k]; saveMarks();   // зароблений досвід і наліпки лишаються
  rebuild(); home();
};

// ================================================================ головний екран і «Для дорослих»
$('#heroBtn').onclick = () => say('hello');
$('#toDipl').onclick = diploma;
$('#lvBtn').onclick = awards;
$('#toAllergy').onclick = allergy;
$('#editName').onclick = () => nameBox($('#nameBox').hidden);
$('#nameLater').onclick = () => { nameBox(false); store('kq-name-later', true); };
$('#nameBox').onsubmit = e => {
  e.preventDefault(); const was = name;
  name = $('#nameHome').value.trim().slice(0, 20); store('kq-name', name); showName(); nameBox(false);
  if (name && name !== was) { ding(); confetti(); pop($('#hello')); }
};
$('#nameIn').oninput = e => {
  name=e.target.value.trim().slice(0,20);store('kq-name',name);
  const item=$('#chefs .on');if(item)item.textContent=name||T.youngChef;
};
$('#voiceIn').checked = voiceOn;
$('#voiceIn').onchange = e => { voiceOn = e.target.checked; store('kq-voice', voiceOn); if (!voiceOn) hush(); };
$('#sfxIn').checked = sfxOn;
$('#sfxIn').onchange = e => { sfxOn = e.target.checked; store('kq-sfx', sfxOn); };
$('#reset').onclick = () => {
  if (!confirm(T.resetQ)) return;
  store('kq-resume'); marks = {}; saveMarks(); progress = NEW_PROGRESS(); saveProgress();
  $('#resetMsg').textContent = T.resetDone;
};

// Захист від випадкового натискання. Також працює з клавіатури.
function hold(btn, ms, run) {
  let frame=0, start=0;
  function cancel(){ cancelAnimationFrame(frame);frame=0;btn.style.setProperty('--p',0); }
  function tick(){
    const p=Math.min(1,(performance.now()-start)/ms);
    btn.style.setProperty('--p',p);
    if(p===1){cancel();run();}else frame=requestAnimationFrame(tick);
  }
  function begin(e){
    if(e.repeat || frame || e.button>0)return;
    e.preventDefault();start=performance.now();frame=requestAnimationFrame(tick);
  }
  btn.onpointerdown=begin;
  btn.onkeydown=e=>{if(['Enter',' '].includes(e.key))begin(e);};
  for (const ev of ['pointerup','pointerleave','pointercancel','keyup','blur'])btn.addEventListener(ev,cancel);
  btn.oncontextmenu=e=>e.preventDefault();
  document.addEventListener('visibilitychange',cancel);
  window.addEventListener('blur',cancel);
  return cancel;
}
const cancelHold=hold($('#adultOK'),1000,()=>{
  if(!$('#adultDialog').open || viewNow()!=='step')return;
  $('#adultDialog').close();advance();
});
$('#adultDialog').onclose=cancelHold;
function parents(){
  $('#resetMsg').textContent='';
  $('#chefs').innerHTML=chefs.map((id,i)=>`<button data-chef="${i}" class="${id===chef?'on':''}">${esc(read(slot('kq-name',id),'')||T.youngChef)}</button>`).join('');
  $('#editList').innerHTML=custom.map((q,i)=>`<button class="linkbtn" data-edit="${i}">✎ ${esc(q.title)}</button>`).join('');
  show('parents');
}
hold($('#toParents'),1500,parents);
$('#chefs').onclick=e=>{
  const i=e.target.dataset.chef;
  if(i && chefs[i] && chefs[i]!==chef && store('kq-active',chefs[i])){sessionStorage.setItem('kq-switch','1');location.reload();}
};
$('#addChef').onclick=()=>{
  const n=$('#newName').value.trim();
  if(!n){$('#newName').focus();return;}
  const id='chef'+Date.now();
  if(store(slot('kq-name',id),n) && store(slot('kq-allergy',id),excluded)
    && store('kq-chefs',[...chefs,id]) && store('kq-active',id))location.reload();
};
$('#helper').innerHTML=helperNames.map((n,i)=>`<option value="${i}">${esc(n)}</option>`).join('');
$('#helper').value=helper;
$('#helper').onchange=e=>{if(store('kq-helper',+e.target.value))location.reload();};
$('#editList').onclick=e=>{const q=custom[e.target.dataset.edit];if(q)editor(q.k);};
$('#export').onclick=()=>{
  const json=JSON.stringify({version:2,name,custom,progress,marks,favs,excluded,helper,resume:load('kq-resume',null)},null,2);
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
  a.download='kvesty.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};

// Свайп і стрілки між кроками
{
  let x0 = null; const card = $('#card');
  card.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, {passive: true});
  card.addEventListener('touchend', e => {
    if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (dx < -60) $('#next').click(); else if (dx > 60) $('#sback').click();
  });
  document.addEventListener('keydown', e => {
    if (viewNow() !== 'step' || $('#adultDialog').open) return;
    if (e.key === 'ArrowRight') $('#next').click();
    if (e.key === 'ArrowLeft') $('#sback').click();
  });
}

// Кнопка «Назад» телефона чи браузера: закрити вітання або повернутись на попередній екран
addEventListener('popstate', () => {
  if($('#adultDialog').open){$('#adultDialog').close();history.pushState({kq:1},'');return;}
  if (/^#q\d+$/.test(location.hash)) return;   // це перехід за посиланням на квест, його обробляє route()
  if (!$('#ov').hidden) { $('#ov').hidden = true; history.pushState({kq: 1}, ''); return; }
  const back = $('.view.on .back'); if (back) back.click();
});

// Поки дитина готує, екран не гасне
let wakeLock = null;
async function keepAwake(on) {
  try {
    if (on && !wakeLock && navigator.wakeLock && document.visibilityState === 'visible') {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    } else if (!on && wakeLock) { const w = wakeLock; wakeLock = null; await w.release(); }
  } catch (e) {}
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') keepAwake(['step', 'clean'].includes(viewNow()));
  else { hush(); stopStir(); }   // згорнули застосунок чи перейшли на іншу вкладку — не говоримо у фоні
});
addEventListener('pagehide', () => { hush(); stopStir(); });

// ================================================================ встановлення на робочий стіл
{
  let prompt = null;
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const ua = navigator.userAgent, ios = !/android/i.test(ua) && (/iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1));
  const info = () => {
    const btn = $('#installBtn'), txt = $('#installTxt');
    btn.hidden = standalone || !prompt;
    if (standalone) txt.innerHTML = `<span class="ok-msg">${T.installed}</span>`;
    else if (prompt) txt.textContent = T.installPress;
    else txt.innerHTML = ios ? T.installIos : T.installOther;
  };
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); prompt = e; info(); });
  addEventListener('appinstalled', () => { prompt = null; info(); });
  $('#installBtn').onclick = async () => { if (!prompt) return; prompt.prompt(); await prompt.userChoice.catch(() => {}); prompt = null; info(); };
  info();
}

// ================================================================ запуск
// тексти й малюнки сторінки вибраною мовою
document.documentElement.lang = LANG; document.title = T.appName;
$$('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
$$('[data-th]').forEach(e => { e.innerHTML = T[e.dataset.th]; });
$$('[data-tp]').forEach(e => { e.placeholder = T[e.dataset.tp]; });
$$('[data-ta]').forEach(e => { e.setAttribute('aria-label', T[e.dataset.ta]); });
$$('[data-img]').forEach(e => { e.src = im(e.dataset.img); });
$$('[data-langs]').forEach(box => { box.innerHTML = LANGS.map(l =>
  `<button data-lang="${l}" lang="${l}"${l === LANG ? ' class="on" aria-current="true"' : ''}>${KQ.langs[l].name}</button>`).join(''); });
$('#parseNote').hidden = !T.parseNote;
$('#langNote').hidden = !helper && VOICED.size >= Object.keys(LINES).length;

// Посилання на окремий квест: …/#q3 відкриває квест №3 (для QR-карток)
function route(hash) {
  const m = /^#q(\d+)$/.exec(typeof hash === 'string' ? hash : location.hash);
  if(location.hash)history.replaceState(history.state,'',location.pathname+location.search);
  if(!m||+m[1]<1||+m[1]>BUILT.length||!effective(+m[1]-1))return false;
  const i=+m[1]-1;
  if(load('kq-resume',null)?.k===key(i))return resume();
  quest(i);return true;
}
addEventListener('hashchange',()=>{if(!route())home();});

function resume() {
  const r=load('kq-resume',null);
  if(!r)return false;
  const i=Q.findIndex(q=>q.k===r.k);
  if(i<0||!effective(i))return false;
  quest(i,true);
  // Після оновлення правил або довгої перерви — знову перевірити склад.
  if(r.v!==2 || !r.started || Date.now()-r.time>10800000 || !Number.isInteger(r.si)||r.si<0)return true;
  if(r.si>=cur.steps.length)clean();else step(r.si);
  return true;
}
$('#continueQ').onclick=resume;

function offlineStatus(text, retry=false) {
  $('#offlineHome').textContent=$('#offline').textContent=text;
  $('#retry').hidden=!retry;
}
async function cacheLanguage(all=false){
  offlineStatus(T.offlineBusy);
  try {
    const reg=await navigator.serviceWorker.register('sw.js');
    const sw=reg.active || reg.installing || reg.waiting;
    if(!sw)throw Error('worker');
    if(sw.state!=='activated')await new Promise((resolve,reject)=>{
      sw.addEventListener('statechange',()=>{
        if(sw.state==='activated')resolve();
        if(sw.state==='redundant')reject();
      });
    });
    const channel=new MessageChannel();
    const ok=await new Promise(resolve=>{
      const timeout=setTimeout(()=>resolve(false),180000);
      channel.port1.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};
      sw.postMessage({lang:LANG,all},[channel.port2]);
    });
    if(!ok)throw Error('offline');
    if(all)store('kq-audio-all',true);
    offlineStatus(T.offlineReady+' · '+(all?LANGS.join(' / '):LANG).toUpperCase());
    $('#allAudio').hidden=all;
  } catch {offlineStatus(T.againLoad,true);}
}
if('serviceWorker' in navigator && location.protocol!=='file:'){
  const download=()=>cacheLanguage(load('kq-audio-all',false));
  $('#retry').onclick=download;$('#allAudio').onclick=()=>cacheLanguage(true);
  if(navigator.serviceWorker.controller)navigator.serviceWorker.addEventListener('controllerchange',()=>{
    if(viewNow()==='home')location.reload();
    else document.addEventListener('click',e=>{if(e.target.closest('[data-go=home]'))location.reload();});
  });
  download();
}
if (!progress.seen.length) { progress.seen = earned(); saveProgress(); }
const startHash = location.hash, resumeAt = load('kq-resume', null);
home();
if (!name && !load('kq-name-later', false)) nameBox(true);
const switched=sessionStorage.getItem('kq-switch');
sessionStorage.removeItem('kq-switch');
if(!route(startHash)&&!switched&&!startHash&&resumeAt?.started&&!resumeAt.paused&&Date.now()-resumeAt.time<=10800000)resume();
})();
