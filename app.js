(function () {
  'use strict';
  var video = document.getElementById('video');
  var listEl = document.getElementById('list');
  var tab = 'all', query = '', view = [], focusIdx = 0, zone = 'list', ctlIdx = 2, tabIdx = 0;
  var playingIdx = -1, inPlayer = false, hideTimer = null;
  var hasAV = !!(window.webapis && window.webapis.avplay);
  var curSec = 0, durSec = 0, isPaused = true, playSeq = 0;
  var favs = {}, positions = {};
  try { favs = JSON.parse(localStorage.getItem('deedat_favs') || '{}'); } catch (e) {}
  try { positions = JSON.parse(localStorage.getItem('deedat_pos') || '{}'); } catch (e) {}
  function $(s) { return document.querySelector(s); }
  function fmt(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function esc(t) { return t.replace(/&/g, '&amp;').replace(/</g, '&lt;'); }
  function save() { try { localStorage.setItem('deedat_favs', JSON.stringify(favs));
    localStorage.setItem('deedat_pos', JSON.stringify(positions)); } catch (e) {} }
  function rebuild() {
    view = [];
    for (var i = 0; i < DEEDAT.length; i++) {
      if (tab === 'fav' && !favs[i]) continue;
      if (query && DEEDAT[i].t.indexOf(query) < 0) continue;
      view.push(i);
    }
    if (focusIdx >= view.length) focusIdx = Math.max(0, view.length - 1);
    render();
  }
  var PAGE = 9;
  function render() {
    $('#count').textContent = DEEDAT.length + ' محاضرة ومناظرة مترجمة';
    $('#empty').className = view.length ? 'hide' : '';
    var start = Math.max(0, Math.min(focusIdx - 4, view.length - PAGE));
    var html = '';
    for (var j = start; j < Math.min(start + PAGE, view.length); j++) {
      var i = view[j], k = DEEDAT[i];
      html += '<div class="row fc' + (i === playingIdx ? ' playing' : '') + '" data-j="' + j + '">' +
        '<span class="dur">' + (k.d ? fmt(k.d) : '') + '</span>' +
        '<span class="num">' + (i + 1) + '</span>' +
        (favs[i] ? '<span class="star">★</span>' : '') +
        '<span class="title">' + esc(k.t) + '</span></div>';
    }
    listEl.innerHTML = html;
    var rows = listEl.children;
    for (var r = 0; r < rows.length; r++) {
      (function (row) { row.onclick = function () { focusIdx = +row.getAttribute('data-j'); zone = 'list'; play(view[focusIdx]); }; })(rows[r]);
    }
    paintFocus();
  }
  function paintFocus() {
    var rows = listEl.children, start = Math.max(0, Math.min(focusIdx - 4, view.length - PAGE));
    for (var r = 0; r < rows.length; r++)
      rows[r].className = rows[r].className.replace(/ focused/g, '') + ((zone === 'list' && start + r === focusIdx) ? ' focused' : '');
    var tabs = document.querySelectorAll('.tab');
    for (var t = 0; t < tabs.length; t++)
      tabs[t].className = 'tab fc' + (tabs[t].getAttribute('data-tab') === tab ? ' active' : '') +
        ((zone === 'tabs' && t === tabIdx) ? ' focused' : '');
    var ctls = document.querySelectorAll('.ctl');
    for (var c = 0; c < ctls.length; c++)
      ctls[c].className = ctls[c].className.replace(/ focused/g, '') + ((inPlayer && c === ctlIdx) ? ' focused' : '');
    $('#search').className = 'fc' + (zone === 'search' ? ' focused' : '');
  }
  function showChrome() {
    var els = ['#p-title', '#p-bar-wrap', '#p-times', '#p-controls', '#p-hint'];
    for (var i = 0; i < els.length; i++) $(els[i]).style.display = '';
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(function () {
      if (!isPaused) for (var i = 0; i < els.length; i++) $(els[i]).style.display = 'none';
    }, 5000);
  }
  function msg(t) { var m = $('#p-msg'); if (t) { m.textContent = t; m.className = ''; } else m.className = 'hide'; }
  function setPlayIcon() { $('#c-play').textContent = isPaused ? '▶' : '⏸'; }
  function updateProgress() {
    $('#p-cur').textContent = fmt(curSec);
    if (durSec) { $('#p-bar').style.width = Math.min(100, curSec / durSec * 100) + '%'; $('#p-dur').textContent = fmt(durSec); }
    if (playingIdx >= 0 && curSec > 0 && Math.floor(curSec) % 5 === 0) { positions[playingIdx] = Math.floor(curSec); save(); }
  }
  function onTime(sec) { curSec = sec; if (hasAV) { try { var d = webapis.avplay.getDuration(); if (d) durSec = d / 1000; } catch (e) {} } updateProgress(); }
  function onEnded() { if (playingIdx >= 0) { delete positions[playingIdx]; save(); } step(1); }
  function onError() { isPaused = true; setPlayIcon(); msg('تعذّر تشغيل هذه المحاضرة، جرّب محاضرة أخرى أو تأكد من الإنترنت'); showChrome(); }
  function stopCurrent() {
    if (hasAV) { try { webapis.avplay.stop(); } catch (e) {} try { webapis.avplay.close(); } catch (e) {} }
    else { try { video.pause(); } catch (e) {} video.removeAttribute('src'); try { video.load(); } catch (e) {} }
  }
  function play(i) {
    if (i == null || i < 0 || i >= DEEDAT.length) return;
    var seq = ++playSeq;
    playingIdx = i; inPlayer = true; ctlIdx = 2; isPaused = true;
    curSec = positions[i] || 0; durSec = DEEDAT[i].d || 0;
    document.body.className = 'playing'; document.documentElement.className = 'playing';
    $('#app').className = 'hide';
    $('#player').className = '';
    $('#p-title').textContent = (i + 1) + '. ' + DEEDAT[i].t;
    $('#p-bar').style.width = '0';
    updateProgress(); setPlayIcon();
    msg('جارٍ التحميل…');
    stopCurrent();
    var resume = positions[i] || 0;
    if (hasAV) {
      video.style.display = 'none';
      try {
        var av = webapis.avplay;
        av.open(DEEDAT[i].u);
        try { av.setDisplayMethod('PLAYER_DISPLAY_MODE_FULL_SCREEN'); } catch (e) {}
        av.setDisplayRect(0, 0, 1920, 1080);
        av.setListener({
          onbufferingstart: function () { if (seq === playSeq) msg('جارٍ التحميل…'); },
          onbufferingprogress: function () {},
          onbufferingcomplete: function () { if (seq === playSeq) msg(''); },
          oncurrentplaytime: function (ms) { if (seq === playSeq) { msg(''); onTime(ms / 1000); } },
          onstreamcompleted: function () { if (seq === playSeq) onEnded(); },
          onevent: function () {},
          onerror: function () { if (seq === playSeq) onError(); },
          onsubtitlechange: function () {},
          ondrmevent: function () {}
        });
        av.prepareAsync(function () {
          if (seq !== playSeq) return;
          try { var d = av.getDuration(); if (d) durSec = d / 1000; } catch (e) {}
          function start() { if (seq !== playSeq) return;
            try { av.play(); isPaused = false; setPlayIcon(); } catch (e) { onError(); } }
          if (resume > 10 && (!durSec || resume < durSec - 30)) {
            try { av.seekTo(resume * 1000, start, start); } catch (e) { start(); }
          } else start();
        }, function () { if (seq === playSeq) onError(); });
      } catch (e) { onError(); }
    } else {
      video.style.display = '';
      video.onwaiting = function () { if (seq === playSeq) msg('جارٍ التحميل…'); };
      video.onplaying = function () { if (seq === playSeq) { msg(''); isPaused = false; setPlayIcon(); } };
      video.onerror = function () { if (seq === playSeq) onError(); };
      video.ontimeupdate = function () { if (seq === playSeq) { if (isFinite(video.duration)) durSec = video.duration; onTime(video.currentTime); } };
      video.onended = function () { if (seq === playSeq) onEnded(); };
      video.onloadedmetadata = function () {
        if (resume > 10 && resume < video.duration - 30) video.currentTime = resume;
      };
      video.src = DEEDAT[i].u;
      var pr = video.play(); if (pr && pr.catch) pr.catch(function () { if (seq === playSeq) onError(); });
    }
    try { localStorage.setItem('deedat_last', String(i)); } catch (e) {}
    showChrome(); render();
  }
  function closePlayer() {
    playSeq++;
    if (playingIdx >= 0 && curSec) { positions[playingIdx] = Math.floor(curSec); save(); }
    stopCurrent(); isPaused = true; inPlayer = false; msg('');
    $('#player').className = 'hide';
    $('#app').className = '';
    document.body.className = ''; document.documentElement.className = '';
    render();
  }
  function toggle() {
    if (playingIdx < 0) return;
    if (hasAV) {
      try {
        var st = webapis.avplay.getState();
        if (st === 'PLAYING') { webapis.avplay.pause(); isPaused = true; }
        else if (st === 'PAUSED' || st === 'READY') { webapis.avplay.play(); isPaused = false; }
      } catch (e) { onError(); }
    } else if (video.paused) { video.play(); isPaused = false; }
    else { video.pause(); isPaused = true; }
    if (isPaused && playingIdx >= 0) { positions[playingIdx] = Math.floor(curSec); save(); }
    setPlayIcon(); showChrome();
  }
  function seekBy(sec) {
    curSec = Math.max(0, curSec + sec);
    if (durSec) curSec = Math.min(curSec, durSec);
    if (hasAV) { try { if (sec > 0) webapis.avplay.jumpForward(sec * 1000); else webapis.avplay.jumpBackward(-sec * 1000); } catch (e) {} }
    else video.currentTime = curSec;
    updateProgress(); showChrome();
  }
  function step(d) { var j = view.indexOf(playingIdx); if (j < 0) j = focusIdx;
    j = Math.max(0, Math.min(view.length - 1, j + d)); focusIdx = j; play(view[j]); }
  var ctlActions = [function () { step(-1); }, function () { seekBy(-60); },
    toggle, function () { seekBy(60); }, function () { step(1); }];
  var ctls = document.querySelectorAll('.ctl');
  for (var c = 0; c < ctls.length; c++) (function (n) { ctls[n].onclick = function () { ctlIdx = n; ctlActions[n](); paintFocus(); }; })(c);
  video.onclick = toggle;
  var tabs = document.querySelectorAll('.tab');
  for (var t = 0; t < tabs.length; t++) (function (n) { tabs[n].onclick = function () { setTab(tabs[n].getAttribute('data-tab')); }; })(t);
  function setTab(name) {
    if (name === 'search') { zone = 'search'; $('#search-box').className = ''; $('#search').focus(); paintFocus(); return; }
    tab = name; focusIdx = 0; rebuild();
  }
  $('#search').addEventListener('input', function () { query = this.value.trim(); focusIdx = 0; rebuild(); });
  document.addEventListener('keydown', function (e) {
    var k = e.keyCode;
    if (inPlayer) {
      showChrome();
      if (k === 37) { ctlIdx = Math.max(0, ctlIdx - 1); paintFocus(); }
      else if (k === 39) { ctlIdx = Math.min(4, ctlIdx + 1); paintFocus(); }
      else if (k === 13) ctlActions[ctlIdx]();
      else if (k === 403) { if (playingIdx >= 0) { if (favs[playingIdx]) delete favs[playingIdx]; else favs[playingIdx] = 1; save(); } }
      else if (k === 415 || k === 19 || k === 10252) toggle();
      else if (k === 417) seekBy(60);
      else if (k === 412) seekBy(-60);
      else if (k === 418) step(1);
      else if (k === 413) step(-1);
      else if (k === 10009 || k === 27) closePlayer();
      e.preventDefault(); return;
    }
    if (zone === 'search' && k !== 40 && k !== 13 && k !== 10009 && k !== 27) return;
    if (k === 38) {
      if (zone === 'list') { focusIdx = Math.max(0, focusIdx - 1); render(); }
      else if (zone === 'tabs') { tabIdx = Math.max(0, tabIdx - 1); paintFocus(); }
      e.preventDefault();
    } else if (k === 40) {
      if (zone === 'list') { focusIdx = Math.min(view.length - 1, focusIdx + 1); render(); }
      else if (zone === 'tabs') { tabIdx = Math.min(2, tabIdx + 1); paintFocus(); }
      else if (zone === 'search') { zone = 'list'; $('#search').blur(); paintFocus(); }
      e.preventDefault();
    } else if (k === 39) {
      if (zone === 'list') { zone = 'tabs'; tabIdx = 0; paintFocus(); }
      e.preventDefault();
    } else if (k === 37) {
      if (zone === 'tabs') { zone = 'list'; paintFocus(); }
      e.preventDefault();
    } else if (k === 13) {
      if (zone === 'list' && view.length) play(view[focusIdx]);
      else if (zone === 'tabs') { setTab(tabs[tabIdx].getAttribute('data-tab')); if (zone === 'tabs') zone = 'list'; paintFocus(); }
      else if (zone === 'search') { zone = 'list'; $('#search').blur(); paintFocus(); }
      e.preventDefault();
    } else if (k === 403) {
      if (view.length) { var i = view[focusIdx]; if (favs[i]) delete favs[i]; else favs[i] = 1; save(); rebuild(); }
    } else if (k === 405) { setTab('search');
    } else if (k === 10009 || k === 27) {
      if (zone === 'search') { zone = 'list'; $('#search-box').className = 'hide'; query = ''; $('#search').value = ''; rebuild(); }
      else if (window.tizen && tizen.application) tizen.application.getCurrentApplication().exit();
    }
  });
  try {
    var tvk = window.tizen && window.tizen.tvinputdevice;
    if (tvk && tvk.registerKey) ['MediaPlay', 'MediaPause', 'MediaPlayPause', 'MediaFastForward', 'MediaRewind',
      'MediaTrackNext', 'MediaTrackPrevious', 'ColorF0Red', 'ColorF2Yellow'].forEach(function (key) {
      try { tvk.registerKey(key); } catch (e) {} });
  } catch (e) {}
  rebuild();
  try {
    var last = parseInt(localStorage.getItem('deedat_last'), 10);
    if (!isNaN(last) && DEEDAT[last]) { playingIdx = last; focusIdx = Math.max(0, view.indexOf(last)); render(); }
  } catch (e) {}
})();
