// Згенеровано tools/pwa_build.py із tools/sw.template.js — не редагуйте app/sw.js вручну.
// Версія кешу — хеш усіх файлів застосунку: змінився будь-який файл, і пристрої підтягнуть оновлення.
const V = 'kq-bc395b2b24';
const FILES = ["./", "index.html", "app.css", "app.js", "recipe-parser.js", "data.js", "manifest.webmanifest", "img/dish0.jpg", "img/dish1.jpg", "img/dish10.png", "img/dish11.png", "img/dish12.png", "img/dish13.png", "img/dish14.png", "img/dish15.png", "img/dish2.jpg", "img/dish3.jpg", "img/dish4.jpg", "img/dish5.jpg", "img/dish6.jpg", "img/dish7.jpg", "img/dish8.png", "img/dish9.png", "img/hero.jpg", "img/ic_apple.png", "img/ic_apron.png", "img/ic_avocado.png", "img/ic_banana.jpg", "img/ic_bread.jpg", "img/ic_carrot.png", "img/ic_cheese.png", "img/ic_chef_hat.jpg", "img/ic_clock.jpg", "img/ic_coconut.png", "img/ic_corn.jpg", "img/ic_cottage.png", "img/ic_cream_cheese.jpg", "img/ic_cucumber.jpg", "img/ic_egg.jpg", "img/ic_face_meh.jpg", "img/ic_face_ok.jpg", "img/ic_face_yum.jpg", "img/ic_grapes.jpg", "img/ic_grated.jpg", "img/ic_ham.jpg", "img/ic_hand.png", "img/ic_heart.png", "img/ic_honey.jpg", "img/ic_hot.png", "img/ic_hummus.png", "img/ic_jar.jpg", "img/ic_ketchup.jpg", "img/ic_kid.png", "img/ic_lavash.png", "img/ic_milk.jpg", "img/ic_mold.png", "img/ic_mom.jpg", "img/ic_no_taste.png", "img/ic_oats.jpg", "img/ic_orange.png", "img/ic_peanut_butter.png", "img/ic_peel.png", "img/ic_pepper.jpg", "img/ic_raisins.png", "img/ic_salt.jpg", "img/ic_shell.png", "img/ic_sink.png", "img/ic_skewer.jpg", "img/ic_sponge.png", "img/ic_star.jpg", "img/ic_star_empty.jpg", "img/ic_strawberry.jpg", "img/ic_tomato.jpg", "img/ic_wash.png", "img/ic_yogurt.jpg", "img/step0_0.jpg", "img/step0_1.jpg", "img/step0_2.jpg", "img/step0_3.jpg", "img/step0_4.jpg", "img/step0_5.jpg", "img/step10_0.png", "img/step10_1.png", "img/step10_2.png", "img/step10_3.png", "img/step10_4.png", "img/step10_5.png", "img/step11_0.png", "img/step11_1.png", "img/step11_2.png", "img/step11_3.png", "img/step11_4.png", "img/step12_0.png", "img/step12_1.png", "img/step12_2.png", "img/step12_3.png", "img/step12_4.png", "img/step12_5.png", "img/step13_0.png", "img/step13_1.png", "img/step13_2.png", "img/step13_3.png", "img/step13_4.png", "img/step13_5.png", "img/step14_0.png", "img/step14_1.png", "img/step14_2.png", "img/step14_3.png", "img/step14_4.png", "img/step14_5.png", "img/step15_0.png", "img/step15_1.png", "img/step15_2.png", "img/step15_3.png", "img/step15_4.png", "img/step15_5.png", "img/step1_0.jpg", "img/step1_1.jpg", "img/step1_2.jpg", "img/step1_3.jpg", "img/step1_4.jpg", "img/step1_5.jpg", "img/step2_0.png", "img/step2_1.png", "img/step2_2.png", "img/step2_3.png", "img/step2_4.png", "img/step2_5.png", "img/step3_0.png", "img/step3_1.png", "img/step3_2.png", "img/step3_3.png", "img/step3_4.png", "img/step3_5.png", "img/step4_0.png", "img/step4_1.png", "img/step4_2.png", "img/step4_3.png", "img/step4_4.png", "img/step4_5.png", "img/step5_0.png", "img/step5_1.png", "img/step5_2.png", "img/step5_3.png", "img/step5_4.png", "img/step5_5.png", "img/step6_0.png", "img/step6_1.png", "img/step6_2.png", "img/step6_3.png", "img/step6_4.png", "img/step6_5.png", "img/step7_0.png", "img/step7_1.png", "img/step7_2.png", "img/step7_3.png", "img/step7_4.png", "img/step7_5.png", "img/step8_0.png", "img/step8_1.png", "img/step8_2.png", "img/step8_3.png", "img/step8_4.png", "img/step8_5.png", "img/step9_0.png", "img/step9_1.png", "img/step9_2.png", "img/step9_3.png", "img/step9_4.png", "img/step9_5.png", "audio/de/hello.mp3", "audio/de/q0_s0.mp3", "audio/dipl.mp3", "audio/done.mp3", "audio/en/clean.mp3", "audio/en/clean_ok.mp3", "audio/en/dipl.mp3", "audio/en/done.mp3", "audio/en/find.mp3", "audio/en/found.mp3", "audio/en/hello.mp3", "audio/en/lvl.mp3", "audio/en/q0_s0.mp3", "audio/en/q0_s5.mp3", "audio/en/tap_ok.mp3", "audio/en/yum.mp3", "audio/es/hello.mp3", "audio/es/q0_s0.mp3", "audio/find.mp3", "audio/hello.mp3", "audio/q0.mp3", "audio/q0_i0.mp3", "audio/q0_i1.mp3", "audio/q0_i2.mp3", "audio/q0_i3.mp3", "audio/q0_s0.mp3", "audio/q0_s1.mp3", "audio/q0_s2.mp3", "audio/q0_s3.mp3", "audio/q0_s4.mp3", "audio/q0_s5.mp3", "audio/q1.mp3", "audio/q1_i0.mp3", "audio/q1_i1.mp3", "audio/q1_s0.mp3", "audio/yum.mp3", "icons/apple-touch-icon.png", "icons/favicon-64.png", "icons/icon-192.png", "icons/icon-512.png"];

self.addEventListener('install', e => e.waitUntil(
  caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));

self.addEventListener('activate', e => e.waitUntil(
  caches.keys()
    .then(keys => Promise.all(keys.filter(k => !k.startsWith(V)).map(k => caches.delete(k))))
    .then(() => self.clients.claim())));

// Safari просить озвучку шматками (Range) і не грає її, якщо отримує файл цілком, — тож вирізаємо шматок самі.
async function fromCache(request) {
  const hit = await caches.match(request, {ignoreSearch: true});
  if (!hit) return fetch(request);
  const range = /^bytes=(\d+)-(\d*)$/.exec(request.headers.get('range') || '');
  if (!range) return hit;
  const body = await hit.arrayBuffer();
  const start = +range[1], end = Math.min(range[2] ? +range[2] : Infinity, body.byteLength - 1);
  if (start > end) return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${body.byteLength}`}});
  return new Response(body.slice(start, end + 1), {status: 206, headers: {
    'Content-Type': hit.headers.get('Content-Type') || 'application/octet-stream',
    'Content-Range': `bytes ${start}-${end}/${body.byteLength}`,
    'Content-Length': String(end - start + 1),
    'Accept-Ranges': 'bytes'}});
}

async function font(request) {
  const cache = await caches.open(V + '-fonts');
  const hit = await cache.match(request);
  if (hit) return hit;
  const fresh = await fetch(request);
  cache.put(request, fresh.clone());
  return fresh;
}

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin === location.origin) e.respondWith(fromCache(e.request));
  else if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname)) e.respondWith(font(e.request));
});
