// Keyword preview (home) and row filter (role pages). No dependencies.
(function () {
  var form = document.getElementById('kw-form');
  if (form) {
    var out = document.getElementById('kw-out'), idx = null, base = form.getAttribute('data-base');
    var load = function () { return idx ? Promise.resolve(idx) : fetch(base + 'data/search.json').then(function (r) { return r.json(); }).then(function (d) { idx = d; return d; }); };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = form.q.value.trim().toLowerCase();
      if (q.length < 2) { out.hidden = true; return; }
      out.hidden = false; out.textContent = 'Searching…';
      load().then(function (d) {
        var hits = d.j.filter(function (j) { return j[1].toLowerCase().indexOf(q) > -1; });
        var cos = {}; hits.forEach(function (j) { cos[j[0]] = 1; });
        var n = Object.keys(cos).length;
        if (!hits.length) { out.innerHTML = '<b>No open roles match “' + esc(q) + '”.</b> Try a broader word like “security” or “data”, or <a href="' + base + '#roles">pick a role</a>.'; return; }
        var seen = {}, sample = [];
        hits.sort(function (a, b) { return b[3] - a[3]; });
        for (var i = 0; i < hits.length && sample.length < 5; i++) { if (!seen[hits[i][0]]) { seen[hits[i][0]] = 1; sample.push(hits[i]); } }
        out.innerHTML = '<b>' + n + ' companies</b> have <b>' + hits.length + ' open roles</b> matching “' + esc(q) + '”. Preview of 5:<ul>' +
          sample.map(function (j) { return '<li>' + esc(d.c[j[0]]) + ' — ' + esc(j[1]) + '</li>'; }).join('') +
          '</ul><p class="hint">Full list with links, dates and locations: <a href="' + base + 'premium/">premium CSV</a>. Or open a <a href="' + base + '#roles">role list</a>.</p>';
      }).catch(function () { out.textContent = 'Search is unavailable right now. Browse the role lists below.'; });
    });
  }
  var pick = document.getElementById('role-pick');
  if (pick) pick.addEventListener('change', function () { if (pick.value) location.href = pick.getAttribute('data-base') + 'roles/' + pick.value + '/'; });
  [].forEach.call(document.querySelectorAll('.chip.ex'), function (b) { b.addEventListener('click', function () { document.getElementById('q').value = b.textContent; form.requestSubmit(); }); });
  var region = '';
  var f = document.getElementById('row-filter');
  if (f) {
    var rows = [].slice.call(document.querySelectorAll('#leads tbody tr')), live = document.getElementById('filter-count');
    var apply = function () {
      var q = f.value.trim().toLowerCase(), n = 0;
      rows.forEach(function (r) { var m = (!q || r.textContent.toLowerCase().indexOf(q) > -1) && (!region || (r.getAttribute('data-regions') || '').split('|').indexOf(region) > -1); r.hidden = !m; if (m) n++; });
      live.textContent = q || region ? n + ' of ' + rows.length + ' rows match' : '';
    };
    f.addEventListener('input', apply);
    [].forEach.call(document.querySelectorAll('.regions .chip'), function (b) {
      b.addEventListener('click', function () {
        region = b.getAttribute('data-region');
        [].forEach.call(document.querySelectorAll('.regions .chip'), function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        apply();
      });
    });
  }
})();
