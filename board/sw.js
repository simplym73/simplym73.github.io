// 여행 보드 홈 화면 앱 — 오프라인 장치 (26.12.13)
// 겉껍데기(이 폴더의 파일)와 사진·글꼴을 휴대폰에 저장해 두고, 인터넷이 없어도 열리게 해요.
// 여행 내용 자체는 여기 없어요. 앱이 비밀 키로 받아 휴대폰 안(IndexedDB)에만 둬요.
var SHELL = 'tb43-shell-v3';   // 47판: 설치 안내 화면
var MEDIA = 'tb43-media-v1';
var FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-180.png'];
var MEDIA_HOSTS = ['upload.wikimedia.org', 'fonts.googleapis.com', 'fonts.gstatic.com', 'tile.openstreetmap.org'];
// cdn.jsdelivr.net은 지도 장치(leaflet)만 — 환율처럼 늘 새로 받아야 하는 것은 저장하지 않아요
function isMedia(u) { return MEDIA_HOSTS.indexOf(u.hostname) >= 0 || (u.hostname === 'cdn.jsdelivr.net' && u.pathname.indexOf('/npm/leaflet@') === 0); }

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(SHELL).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k.indexOf('tb43-') === 0 && k !== SHELL && k !== MEDIA; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function fromCacheThenNet(cacheName, req, key) {
  return caches.open(cacheName).then(function (c) {
    return c.match(key || req).then(function (hit) {
      var net = fetch(req).then(function (res) {
        if (res && (res.ok || res.type === 'opaque')) c.put(key || req, res.clone());
        return res;
      }).catch(function () { return hit; });
      return hit || net;
    });
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var u = new URL(req.url);
  if (u.origin === self.location.origin) {
    if (u.pathname.indexOf('/board/') !== 0) return;
    // 화면 열기는 늘 index.html 하나로 (주소 뒤 #설정은 서버로 안 감)
    var key = req.mode === 'navigate' ? './index.html' : req;
    e.respondWith(fromCacheThenNet(SHELL, req.mode === 'navigate' ? new Request('./index.html') : req, key));
    return;
  }
  if (isMedia(u)) {
    e.respondWith(fromCacheThenNet(MEDIA, req));
  }
  // 그 밖(여행 내용 주소, 날씨, 환율 등)은 손대지 않아요.
});
