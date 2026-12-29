// 하루 30분 바디트레이닝 · with JESSICA 홈 화면 앱 — 오프라인 장치
// 화면 파일은 설치할 때 휴대폰에 저장하고, 강사 영상은 앱의 「영상 받기」를 누르면 저장해요.
// 기록은 여기 없어요. 휴대폰 안(localStorage)에만 있어요.
var SHELL = 'w30-shell-v10';
var CLIPS = 'w30-clips-v1';
var FIGS = 'w30-figs-v1'; // 움직이는 동작 그림(화면이 뜬 뒤 뒤에서 저장)
var MARK = '/w30-d4hgqk4gfg/sw.js'; // 진짜 앱 화면에만 들어 있는 글자
var FILES = ['./', './index.html', './manifest.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png', './coach.jpg', './figs/thumbs.webp?v=1229d'];

// 설치할 때 휴대폰 브라우저에 남은 옛 파일 말고 늘 서버의 새 파일을 받는다
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(FILES.map(function (f) { return new Request(f, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('w30-') === 0 && k !== SHELL && k !== CLIPS && k !== FIGS; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

// 그림·아이콘 같은 나머지 파일: 저장된 것을 먼저 보이고, 인터넷이 되면 뒤에서 새 판으로 바꿔 둔다
function shell(req, key) {
  return caches.open(SHELL).then(function (c) {
    return c.match(key).then(function (hit) {
      var net = fetch(req).then(function (res) {
        // 정상 응답(200)일 때만 바꿔 넣는다. 「없음(404)」·오류·다른 곳으로 돌린 응답이면 저장본을 그대로 둔다
        // 저장본과 파일 종류(그림·글 등)가 다르면 엉뚱한 페이지로 보고 바꾸지 않는다
        var same = !hit || (hit.headers.get('content-type') || '') === (res && res.headers.get('content-type') || '');
        if (res && res.ok && !res.redirected && same) { c.put(key, res.clone()); return res; }
        return hit || res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  });
}

// 첫 화면(index.html): 인터넷이 되면 늘 새 판을 받아 보이고 저장해 둔다.
// 4초 안에 안 오거나 인터넷이 없으면 저장해 둔 화면을 보인다.
function page() {
  return caches.open(SHELL).then(function (c) {
    return new Promise(function (resolve) {
      var done = false;
      function give(r) { if (!done && r) { done = true; resolve(r); } }
      var t = setTimeout(function () { c.match('./index.html').then(give); }, 4000);
      fetch('./index.html', { cache: 'no-store' }).then(function (res) {
        // 정상 응답이고 진짜 이 앱 화면일 때만 새 판으로 바꾼다.
        // 폴더가 지워져 「없음(404)」이 오거나, 와이파이 로그인 화면 같은 엉뚱한 페이지가 오면 저장본을 그대로 쓴다
        if (!res || !res.ok || res.redirected) throw new Error('bad');
        return res.clone().text().then(function (body) {
          if (body.indexOf(MARK) < 0) throw new Error('not-app');
          c.put('./index.html', res.clone());
          clearTimeout(t); give(res);
        });
      }).catch(function () {
        clearTimeout(t);
        c.match('./index.html').then(function (h) { if (h) give(h); else give(Response.error()); });
      });
    });
  });
}

// 동작 그림: 저장돼 있으면 그대로, 없으면 받아서 저장
function fig(req) {
  return caches.open(FIGS).then(function (c) {
    return c.match(req.url).then(function (hit) {
      if (hit) return hit;
      return fetch(req).then(function (res) {
        if (res && res.ok && !res.redirected && /^image\//.test(res.headers.get('content-type') || '')) c.put(req.url, res.clone());
        return res;
      });
    });
  });
}

// 영상: 저장돼 있으면 휴대폰에서, 아이폰이 요구하는 「부분 요청(Range)」에도 답한다
function clip(req) {
  var url = new URL(req.url);
  return caches.open(CLIPS).then(function (c) {
    return c.match(url.pathname, { ignoreSearch: true }).then(function (hit) {
      if (!hit) return fetch(req);
      var range = req.headers.get('range');
      if (!range) return hit;
      return hit.blob().then(function (b) {
        var m = /bytes=(\d*)-(\d*)/.exec(range) || [];
        var size = b.size;
        var start = m[1] ? parseInt(m[1], 10) : (m[2] ? Math.max(0, size - parseInt(m[2], 10)) : 0);
        var end = (m[1] && m[2]) ? Math.min(parseInt(m[2], 10), size - 1) : size - 1;
        if (start >= size || start > end) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + size } });
        return new Response(b.slice(start, end + 1, 'video/mp4'), {
          status: 206,
          headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(end - start + 1), 'Content-Range': 'bytes ' + start + '-' + end + '/' + size, 'Accept-Ranges': 'bytes' }
        });
      });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.origin !== self.location.origin || u.pathname.indexOf('/w30-d4hgqk4gfg/') !== 0) return;
  if (u.pathname.indexOf('/w30-d4hgqk4gfg/clips/') === 0) { e.respondWith(clip(req)); return; }
  if (u.pathname.indexOf('/w30-d4hgqk4gfg/figs/') === 0 && u.pathname.indexOf('thumbs.webp') < 0) { e.respondWith(fig(req)); return; }
  if (req.mode === 'navigate') { e.respondWith(page()); return; }
  e.respondWith(shell(req, req));
});
