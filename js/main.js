// ESM – návrh webu. Malé vanilla JS: menu, přepínače, konfigurátor reklamy s košíkem, filtry, ukázkové formuláře.
document.documentElement.classList.add('js');

function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
var EN = document.documentElement.lang === 'en';
function t(cs, en) { return EN ? en : cs; }
function kc(n) { return EN ? n.toLocaleString('en-GB') + ' CZK' : n.toLocaleString('cs-CZ').replace(/\s/g, ' ') + ' Kč'; }

// ---------- hlavička a menu ----------
(function () {
  var hl = document.querySelector('.hlavicka');
  var burger = document.querySelector('.burger');
  var menu = document.querySelector('.menu');
  function vyska() { if (hl) document.documentElement.style.setProperty('--hlavicka-h', hl.getBoundingClientRect().bottom + 'px'); }
  vyska();
  window.addEventListener('resize', vyska);
  window.addEventListener('scroll', function () { if (!document.body.classList.contains('menu-otevreno')) vyska(); }, { passive: true });
  if (!burger || !menu) return;
  function nastav(otevrit) {
    vyska();
    burger.setAttribute('aria-expanded', otevrit ? 'true' : 'false');
    burger.setAttribute('aria-label', otevrit ? t('Zavřít menu', 'Close menu') : t('Otevřít menu', 'Open menu'));
    menu.classList.toggle('otevreno', otevrit);
    document.body.classList.toggle('menu-otevreno', otevrit); document.documentElement.classList.toggle('menu-otevreno', otevrit);
  }
  burger.addEventListener('click', function () { nastav(burger.getAttribute('aria-expanded') !== 'true'); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && menu.classList.contains('otevreno')) { nastav(false); burger.focus(); } });
  $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { nastav(false); }); });
  window.matchMedia('(min-width: 1280px)').addEventListener('change', function (m) { if (m.matches) nastav(false); });
})();

// ---------- obecné záložky (role v hero, portál) ----------
(function () {
  $$('[data-taby]').forEach(function (skupina) {
    var taby = $$('[role="tab"]', skupina);
    function vyber(tab, fokus) {
      taby.forEach(function (t) {
        var ano = t === tab;
        t.setAttribute('aria-selected', ano ? 'true' : 'false');
        t.tabIndex = ano ? 0 : -1;
        t.classList.toggle('akt', ano);
        var p = document.getElementById(t.getAttribute('aria-controls'));
        if (p) p.hidden = !ano;
      });
      if (fokus) tab.focus();
    }
    var param = skupina.dataset.param && new URLSearchParams(location.search).get(skupina.dataset.param);
    var start = param && taby.filter(function (t) { return t.dataset.hodnota === param; })[0];
    if (start) vyber(start);
    taby.forEach(function (t, i) {
      t.addEventListener('click', function () { vyber(t); });
      t.addEventListener('keydown', function (e) {
        var k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!k) return;
        e.preventDefault();
        vyber(taby[(i + k + taby.length) % taby.length], true);
      });
    });
  });
})();

// ---------- mapa Evropy ----------
(function () {
  var mapa = document.querySelector('.mapa');
  if (!mapa) return;
  var stitek = mapa.querySelector('.mapa-stitek');
  var en = document.documentElement.lang === 'en';
  function ukaz(g, e) {
    var r = mapa.getBoundingClientRect();
    var cz = g.classList.contains('cz');
    stitek.innerHTML = '<b></b> · <span></span>';
    stitek.querySelector('b').textContent = g.getAttribute(en ? 'data-en' : 'data-cs');
    stitek.querySelector('span').textContent = cz ? (en ? 'launch market' : 'start platformy') : (en ? 'coming next' : 'připravujeme');
    stitek.style.left = (e.clientX - r.left) + 'px';
    stitek.style.top = (e.clientY - r.top) + 'px';
    stitek.hidden = false;
  }
  $$('.z', mapa).forEach(function (g) {
    g.addEventListener('pointermove', function (e) { ukaz(g, e); });
    g.addEventListener('pointerdown', function (e) { ukaz(g, e); });
    g.addEventListener('pointerleave', function () { stitek.hidden = true; });
  });
})();

// ---------- konfigurátor reklamy + košík ----------
var Kosik = (function () {
  var KLIC = EN ? 'esm-kosik-en' : 'esm-kosik';
  var katalog = {};
  $$('.poz').forEach(function (p) {
    katalog[p.dataset.id] = {
      id: p.dataset.id,
      nazev: p.dataset.nazev,
      kat: p.dataset.kat,
      cena: p.dataset.cena ? parseInt(p.dataset.cena, 10) : null,
      jednotka: p.dataset.jednotka || ''
    };
  });
  var polozky = [];
  try { polozky = JSON.parse(sessionStorage.getItem(KLIC) || '[]').filter(function (id) { return katalog[id]; }); } catch (e) { polozky = []; }

  function uloz() { try { sessionStorage.setItem(KLIC, JSON.stringify(polozky)); } catch (e) {} }

  function vykresli() {
    var zaklad = 0, poptavky = 0;
    polozky.forEach(function (id) { var k = katalog[id]; if (k.cena) zaklad += k.cena; else poptavky++; });
    var dph = Math.round(zaklad * 0.21);
    $$('.kosik').forEach(function (kos) {
      var ul = kos.querySelector('.kosik-polozky');
      ul.innerHTML = '';
      polozky.forEach(function (id) {
        var k = katalog[id];
        var li = document.createElement('li');
        var d = document.createElement('div');
        d.textContent = k.nazev;
        var s = document.createElement('small');
        s.textContent = k.kat;
        d.appendChild(s);
        var c = document.createElement('span');
        c.className = 'cena';
        c.textContent = k.cena ? kc(k.cena) : t('poptávka', 'on request');
        var b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', t('Odebrat: ', 'Remove: ') + k.nazev);
        b.textContent = '×';
        b.addEventListener('click', function () { prepni(id, false); });
        li.appendChild(d); li.appendChild(c); li.appendChild(b);
        ul.appendChild(li);
      });
      var prazdny = !polozky.length;
      kos.querySelector('.kosik-prazdny').hidden = !prazdny;
      kos.querySelector('.kosik-soucty').hidden = prazdny;
      kos.querySelector('[data-s="zaklad"]').textContent = kc(zaklad);
      kos.querySelector('[data-s="dph"]').textContent = kc(dph);
      kos.querySelector('[data-s="celkem"]').textContent = kc(zaklad + dph);
      var pr = kos.querySelector('[data-s="poptavky"]');
      if (pr) {
        pr.parentNode.hidden = !poptavky;
        pr.textContent = poptavky + (EN ? (poptavky === 1 ? ' item' : ' items') : (poptavky < 5 ? ' pozice' : ' pozic'));
      }
      var pocet = kos.querySelector('[data-s="pocet"]');
      if (pocet) pocet.textContent = polozky.length;
    });
    $$('input[name="polozky"]').forEach(function (inp) {
      inp.value = polozky.map(function (id) { var k = katalog[id]; return k.kat + ': ' + k.nazev + ' (' + (k.cena ? kc(k.cena) + '/' + k.jednotka : t('poptávka', 'on request')) + ')'; }).join('; ');
    });
    $$('.poz').forEach(function (p) { p.setAttribute('aria-pressed', polozky.indexOf(p.dataset.id) > -1 ? 'true' : 'false'); });
    $$('[data-hot]').forEach(function (h) {
      if (h.classList.contains('poz')) return;
      var panel = h.closest('.konf-panel');
      var vybrano = $$('.poz[data-hot="' + h.dataset.hot + '"]', panel).some(function (p) { return polozky.indexOf(p.dataset.id) > -1; });
      if (h.tagName === 'BUTTON') h.setAttribute('aria-pressed', vybrano ? 'true' : 'false');
      else h.classList.toggle('videt', vybrano);
    });
  }

  function prepni(id, zapnout) {
    var i = polozky.indexOf(id);
    if (zapnout === undefined) zapnout = i < 0;
    if (zapnout && i < 0) polozky.push(id);
    if (!zapnout && i > -1) polozky.splice(i, 1);
    uloz();
    vykresli();
  }

  // pozice v seznamu
  $$('.poz').forEach(function (p) {
    p.addEventListener('click', function () { if (!p.disabled) prepni(p.dataset.id); });
  });

  // body ve fotce a plochy v maketách: zapnou/vypnou první volnou pozici se stejným místem
  $$('.konf-panel').forEach(function (panel) {
    $$('button[data-hot]:not(.poz)', panel).forEach(function (h) {
      var pozice = $$('.poz[data-hot="' + h.dataset.hot + '"]', panel);
      h.addEventListener('click', function () {
        var vybrane = pozice.filter(function (p) { return polozky.indexOf(p.dataset.id) > -1; });
        if (vybrane.length) { vybrane.forEach(function (p) { prepni(p.dataset.id, false); }); return; }
        var volna = pozice.filter(function (p) { return !p.disabled; })[0];
        if (volna) { prepni(volna.dataset.id, true); volna.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
        else if (pozice[0]) { pozice[0].classList.add('zvyrazneno'); pozice[0].scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
      });
      function zvyrazni(ano) { pozice.forEach(function (p) { p.classList.toggle('zvyrazneno', ano); }); h.classList.toggle('zvyrazneno', ano); }
      h.addEventListener('mouseenter', function () { zvyrazni(true); });
      h.addEventListener('mouseleave', function () { zvyrazni(false); });
      h.addEventListener('focus', function () { zvyrazni(true); });
      h.addEventListener('blur', function () { zvyrazni(false); });
    });
    $$('.poz[data-hot]', panel).forEach(function (p) {
      var cile = $$('[data-hot="' + p.dataset.hot + '"]:not(.poz)', panel);
      function zvyrazni(ano) { cile.forEach(function (c) { c.classList.toggle('zvyrazneno', ano); }); }
      p.addEventListener('mouseenter', function () { zvyrazni(true); });
      p.addEventListener('mouseleave', function () { zvyrazni(false); });
      p.addEventListener('focus', function () { zvyrazni(true); });
      p.addEventListener('blur', function () { zvyrazni(false); });
    });
  });

  // tlačítka „přidat základní reklamu“
  $$('[data-pridat]').forEach(function (b) {
    b.addEventListener('click', function () { prepni(b.dataset.pridat, true); var k = document.querySelector('.kosik'); if (k) k.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); });
  });

  vykresli();
  return { polozky: function () { return polozky.slice(); } };
})();

// ---------- filtry (sportovci, média, e-shop) ----------
(function () {
  $$('.filtry[data-pro]').forEach(function (f) {
    var seznam = document.querySelector(f.dataset.pro);
    if (!seznam) return;
    var prvky = $$('[data-filtrovat]', seznam);
    var prazdne = document.querySelector(f.dataset.pro + '-prazdne');
    var stav = {};
    var params = new URLSearchParams(location.search);
    $$('.filtr-rada', f).forEach(function (rada) {
      var klic = rada.dataset.klic;
      var chips = $$('.chip', rada);
      stav[klic] = 'vse';
      var z = params.get(klic);
      if (z && chips.some(function (c) { return c.dataset.hodnota === z; })) stav[klic] = z;
      chips.forEach(function (c) {
        c.addEventListener('click', function () { stav[klic] = c.dataset.hodnota; obnov(); });
      });
    });
    function obnov() {
      $$('.filtr-rada', f).forEach(function (rada) {
        $$('.chip', rada).forEach(function (c) { c.setAttribute('aria-pressed', c.dataset.hodnota === stav[rada.dataset.klic] ? 'true' : 'false'); });
      });
      var videt = 0;
      prvky.forEach(function (p) {
        var ok = Object.keys(stav).every(function (k) { return stav[k] === 'vse' || (' ' + (p.dataset[k] || '') + ' ').indexOf(' ' + stav[k] + ' ') > -1; });
        p.hidden = !ok;
        if (ok) { videt++; p.classList.add('videt'); }
      });
      if (prazdne) prazdne.hidden = videt > 0;
      var poc = f.querySelector('[data-pocet]');
      if (poc) poc.textContent = videt;
    }
    obnov();
  });
})();

// ---------- e-shop: košík (společný pro CZ i EN, v prohlížeči) ----------
var Nakup = (function () {
  var KLIC = 'esm-obchod', MAX = 20, pamet = [];
  function nacti() {
    var x;
    try { x = JSON.parse(localStorage.getItem(KLIC) || '[]'); } catch (e) { x = pamet; }
    return (Array.isArray(x) ? x : []).filter(function (p) { return p && typeof p.id === 'string' && p.v >= 0 && p.ks >= 1; })
      .slice(0, 40).map(function (p) { return { id: p.id, v: Math.floor(p.v), ks: Math.min(MAX, Math.floor(p.ks)) }; });
  }
  function uloz(x) { pamet = x; try { localStorage.setItem(KLIC, JSON.stringify(x)); } catch (e) { /* zůstane v paměti stránky */ } odznak(); }
  function odznak() {
    var n = nacti().reduce(function (s, p) { return s + p.ks; }, 0);
    $$('[data-nakup]').forEach(function (o) {
      var b = o.querySelector('[data-nakup-pocet]');
      b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
      o.setAttribute('aria-label', n ? t('Košík, počet kusů: ', 'Cart, items: ') + n : t('Košík, prázdný', 'Cart, empty'));
    });
  }
  function pridej(id, v) {
    var x = nacti(), p = x.filter(function (r) { return r.id === id && r.v === v; })[0];
    if (p) { if (p.ks >= MAX) return false; p.ks++; } else x.push({ id: id, v: v, ks: 1 });
    uloz(x); return true;
  }
  window.addEventListener('storage', function (e) { if (e.key === KLIC || e.key === null) odznak(); });
  window.addEventListener('pageshow', odznak);
  odznak();
  return { KLIC: KLIC, MAX: MAX, nacti: nacti, uloz: uloz, pridej: pridej };
})();

$$('.produkt[data-id]').forEach(function (p) {
  var vel = $$('.velikosti .chip', p), hlaska = p.querySelector('.produkt-hlaska');
  vel.forEach(function (c) {
    c.addEventListener('click', function () { vel.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); }); });
  });
  p.querySelector('[data-do-kosiku]').addEventListener('click', function () {
    var v = 0;
    if (vel.length) {
      v = vel.map(function (c) { return c.getAttribute('aria-pressed'); }).indexOf('true');
      if (v < 0) { hlaska.textContent = t('Vyberte prosím velikost.', 'Please choose a size.'); return; }
    }
    hlaska.textContent = Nakup.pridej(p.dataset.id, v) ? t('Přidáno. ', 'Added. ') : t('Víc než 20 kusů jedné položky přidat nejde. ', 'You can add up to 20 of one item. ');
    var o = document.createElement('a'); o.href = document.querySelector('[data-nakup]').href; o.textContent = t('Zobrazit košík', 'View cart');
    hlaska.appendChild(o);
  });
});

// ---------- stránka košíku a odeslání objednávky ----------
(function () {
  var nk = document.getElementById('nk');
  if (!nk) return;
  var katalog = JSON.parse(document.getElementById('nk-katalog').textContent);
  var radky = document.getElementById('nk-radky'), prazdny = document.getElementById('nk-prazdny'), celkem = document.getElementById('nk-celkem');
  var form = document.getElementById('objednavka'), nadpis = document.querySelector('.nk-sekce h1'), odesilam = false, hotovo = false;
  function el(tag, trida, text) { var e = document.createElement(tag); if (trida) e.className = trida; if (text != null) e.textContent = text; return e; }
  function platne() { return Nakup.nacti().filter(function (p) { var k = katalog[p.id]; return k && (k.velikosti.length ? p.v < k.velikosti.length : p.v === 0); }); }
  function suma(x) { return x.reduce(function (s, p) { return s + katalog[p.id].cena * p.ks; }, 0); }
  function souhrn(x) { celkem.textContent = kc(suma(x)); nk.hidden = !x.length; prazdny.hidden = !!x.length; }
  function vykresli() {
    if (hotovo) return;
    var x = platne();
    if (x.length !== Nakup.nacti().length) Nakup.uloz(x);
    radky.textContent = '';
    x.forEach(function (p) {
      var k = katalog[p.id], li = el('li', 'nk-radek'), foto = el('div', 'nk-foto'), txt = el('div', 'nk-text'), ks = el('div', 'nk-ks'), cena = el('strong', 'nk-cena');
      var jmeno = k.nazev + (k.velikosti.length ? ', ' + k.velikosti[p.v] : '');
      if (k.foto) { var im = el('img'); im.src = k.foto; im.alt = ''; im.width = im.height = 96; foto.appendChild(im); }
      txt.append(el('strong', '', k.nazev), el('small', 'muted', [k.velikosti.length ? t('Velikost ', 'Size ') + k.velikosti[p.v] : k.baleni, kc(k.cena) + t(' / ks', ' each')].filter(Boolean).join(' · ')));
      var min = el('button', '', '−'), poc = el('output', '', p.ks), plus = el('button', '', '+'), pryc = el('button', 'nk-pryc', t('Odebrat', 'Remove'));
      min.type = plus.type = pryc.type = 'button';
      min.setAttribute('aria-label', t('Ubrat kus: ', 'Decrease quantity: ') + jmeno); plus.setAttribute('aria-label', t('Přidat kus: ', 'Increase quantity: ') + jmeno); pryc.setAttribute('aria-label', t('Odebrat: ', 'Remove: ') + jmeno);
      function ukaz() { poc.textContent = p.ks; cena.textContent = kc(k.cena * p.ks); min.disabled = p.ks <= 1; plus.disabled = p.ks >= Nakup.MAX; }
      function zmen(o) {
        if (odesilam) return;
        var a = platne(), r = a.filter(function (y) { return y.id === p.id && y.v === p.v; })[0];
        if (!r) { vykresli(); return; }
        r.ks = p.ks = Math.max(1, Math.min(Nakup.MAX, r.ks + o)); Nakup.uloz(a); ukaz(); souhrn(a);
      }
      min.addEventListener('click', function () { zmen(-1); }); plus.addEventListener('click', function () { zmen(1); });
      pryc.addEventListener('click', function () {
        if (odesilam) return;
        Nakup.uloz(platne().filter(function (y) { return !(y.id === p.id && y.v === p.v); })); vykresli(); nadpis.focus();
      });
      ks.append(min, poc, plus); li.append(foto, txt, ks, cena, pryc); radky.appendChild(li); ukaz();
    });
    souhrn(x);
  }
  window.addEventListener('storage', function (e) { if (!odesilam && (e.key === Nakup.KLIC || e.key === null)) vykresli(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) vykresli(); });
  vykresli();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (odesilam || form.querySelector('.past input').value) return;
    var stav = form.querySelector('.formular-stav'), tlac = form.querySelector('[type="submit"]'), x = platne(), data = {};
    if (!x.length) { vykresli(); return; }
    ['jmeno', 'email', 'telefon', 'ulice', 'mesto', 'psc', 'zeme', 'poznamka'].forEach(function (n) { data[n] = form.elements[n].value.trim(); });
    odesilam = true; tlac.disabled = true; stav.textContent = t('Odesílám…', 'Sending…');
    fetch(form.dataset.objednavka, { method: 'POST', body: JSON.stringify({ jazyk: EN ? 'en' : 'cs', souhlas: form.elements.souhlas.checked, data: data, polozky: x, celkem: suma(x) }) })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (d) {
        hotovo = true; Nakup.uloz([]);
        var b = el('div', 'reg-hotovo'), tl = el('div', 'tlacitka'), a = el('a', 'btn', t('Zobrazit v administraci', 'View in the admin')), z = el('a', 'btn btn--obrys', t('Zpět do e-shopu', 'Back to the shop'));
        b.tabIndex = -1; b.setAttribute('role', 'status');
        a.href = form.dataset.administrace + '?objednavka=' + d.id; z.href = prazdny.querySelector('a').href; tl.append(a, z);
        b.append(el('h2', '', t('Objednávka č. ', 'Order no. ') + d.id + t(' je přijatá', ' has been received')), el('p', '', t('Celkem za zboží ', 'Items total ') + kc(d.celkem) + t('. Během zkušebního provozu se nic neplatí, neposílá a nechodí ani potvrzovací e-mail.', '. During the test nothing is charged or shipped and no confirmation e-mail is sent.')), tl);
        nk.replaceWith(b); b.focus({ preventScroll: true }); b.scrollIntoView({ block: 'center' });
      }).catch(function (c) {
        odesilam = false; tlac.disabled = false;
        stav.textContent = c.message === '409' ? t('Ceny se mezitím změnily. Obnovte prosím stránku a objednávku zkontrolujte.', 'Prices have changed in the meantime. Please refresh the page and check your order.')
          : c.message === '429' ? t('Příliš mnoho objednávek za sebou. Zkuste to za hodinu.', 'Too many orders in a row. Please try again in an hour.')
          : c.message === '400' ? t('Zkontrolujte prosím vyplněné údaje.', 'Please check the details you entered.')
          : t('Objednávku se nepodařilo odeslat. Košík zůstal uložený, zkuste to prosím znovu.', 'The order could not be sent. Your cart is saved, please try again.');
      });
  });
})();

// ---------- výběr typu (registrace, důvod kontaktu) ----------
(function () {
  $$('input[name="_subject"]').forEach(function (i) { i.dataset.zaklad = i.dataset.zaklad || i.value; });
  $$('[data-vyber]').forEach(function (skupina) {
    var tlacitka = $$('[data-hodnota]', skupina);
    var form = document.querySelector(skupina.dataset.vyber);
    function zvol(t) {
      tlacitka.forEach(function (x) { x.setAttribute('aria-pressed', x === t ? 'true' : 'false'); });
      if (!form) return;
      var h = t.dataset.hodnota;
      $$('[data-jen]').forEach(function (x) { x.hidden = x.dataset.jen.split(' ').indexOf(h) < 0; });
      $$('[data-mimo]').forEach(function (x) { x.hidden = x.dataset.mimo === h; });
      var nadpis = document.querySelector('[data-reg-nadpis]');
      if (nadpis && t.dataset.nadpis) nadpis.textContent = t.dataset.nadpis;
      var typ = form.querySelector('input[name="typ"]');
      if (typ) typ.value = t.dataset.nazev || h;
      var predmet = form.querySelector('input[name="_subject"]');
      if (predmet) predmet.value = (predmet.dataset.zaklad || predmet.value) + ' – ' + (t.dataset.nazev || h);
      $$('[data-typ]', form).forEach(function (fs) {
        var ano = fs.dataset.typ === h;
        fs.hidden = fs.disabled = !ano;
        $$('input, select, textarea', fs).forEach(function (i) { i.disabled = !ano; });
      });
      var info = form.querySelector('[data-info]');
      if (info && t.dataset.info) info.textContent = t.dataset.info;
    }
    tlacitka.forEach(function (t) { t.addEventListener('click', function () { zvol(t); }); });
    var params = new URLSearchParams(location.search);
    var start = tlacitka.filter(function (t) { return t.dataset.hodnota === params.get(skupina.dataset.param || 'typ'); })[0]
      || tlacitka.filter(function (t) { return t.getAttribute('aria-pressed') === 'true'; })[0] || tlacitka[0];
    if (start) zvol(start);
  });
})();

// ---------- registrace: odeslání do administrace ESM ----------
// Text jde zvlášť a soubory po kusech, každý kus se při výpadku zkusí znovu.
var Registrace = (function () {
  function volej(url, o, pokus) {
    return fetch(url, o).then(function (r) {
      if (r.status >= 500 && r.status !== 507 && pokus < 2) throw 'znovu';
      return r.json().then(function (d) { if (!r.ok) throw new Error(d.chyba || r.status); return d; });
    }).catch(function (e) {
      if ((e === 'znovu' || e instanceof TypeError) && pokus < 2) {
        return new Promise(function (h) { setTimeout(h, 700 * (pokus + 1)); }).then(function () { return volej(url, o, pokus + 1); });
      }
      throw e;
    });
  }
  // fotku z mobilu zmenší na 1600 px, ostatní soubory nechá být
  function zmensi(f) {
    if (!/^image\//.test(f.type) || f.size < 400000 || !window.createImageBitmap) return Promise.resolve(f);
    return createImageBitmap(f, { imageOrientation: 'from-image' }).then(function (b) {
      var m = Math.min(1, 1600 / Math.max(b.width, b.height)), c = document.createElement('canvas');
      c.width = Math.round(b.width * m); c.height = Math.round(b.height * m);
      c.getContext('2d').drawImage(b, 0, 0, c.width, c.height);
      return new Promise(function (h) { c.toBlob(h, 'image/jpeg', .85); }).then(function (n) {
        return n && n.size < f.size ? new File([n], f.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' }) : f;
      });
    }).catch(function () { return f; });
  }
  function base64(f) {
    return new Promise(function (h, z) {
      var r = new FileReader();
      r.onload = function () { h(r.result.slice(r.result.indexOf(',') + 1)); };
      r.onerror = function () { z(new Error('soubor')); };
      r.readAsDataURL(f);
    });
  }
  function odesli(api, typ, form, hlas) {
    var data = {}, soubory = [];
    new FormData(form).forEach(function (v, k) {
      if (k === 'typ' || k.charAt(0) === '_') return;
      if (v instanceof File) { if (v.size) soubory.push([k, v]); return; }
      if (!v.trim()) return;
      if (form.querySelector('.rs-checks [name="' + k + '"]')) (data[k] = data[k] || []).push(v); else data[k] = v;
    });
    var id, hl;
    return volej(api + '/registrace', { method: 'POST', body: JSON.stringify({ typ: typ, jazyk: EN ? 'en' : 'cs', data: data }) }, 2).then(function (r) {
      id = r.id; hl = { 'X-Klic': r.klic };
      return soubory.reduce(function (p, s, n) {
        return p.then(function () { return zmensi(s[1]); }).then(function (f) {
          return volej(api + '/registrace/' + id + '/soubor', { method: 'POST', headers: hl, body: JSON.stringify({ pole: s[0], nazev: f.name, velikost: f.size }) }, 2).then(function (o) {
            return base64(f).then(function (b) {
              var q = Promise.resolve();
              for (var i = 0; i < o.casti; i++) (function (i) {
                q = q.then(function () {
                  hlas(t('Nahrávám soubor ', 'Uploading file ') + (n + 1) + t(' z ', ' of ') + soubory.length + (o.casti > 1 ? ' (' + Math.round(i / o.casti * 100) + ' %)' : '') + '…');
                  return volej(api + '/registrace/' + id + '/soubor/' + o.id + '/' + i, { method: 'POST', headers: hl, body: b.substr(i * o.kus, o.kus) }, 0);
                });
              })(i);
              return q;
            });
          });
        });
      }, Promise.resolve());
    }).then(function () { return volej(api + '/registrace/' + id + '/hotovo', { method: 'POST', headers: hl }, 2); }).then(function () { return id; });
  }
  function chyba(e) {
    if (e.message === 'moc_pokusu') return t('Z tohoto připojení přišlo hodně registrací za sebou. Zkuste to prosím za hodinu.', 'Too many registrations from this connection. Please try again in an hour.');
    if (e.message === 'plno') return t('Úložiště pro test je plné. Smažte v administraci starší registrace nebo odešlete žádost bez příloh.', 'The test storage is full. Delete older registrations in the admin or submit without attachments.');
    if (e.message === 'povinne') return t('Chybí některý povinný údaj. Zkontrolujte prosím jméno, e-mail a fotku.', 'A required detail is missing. Please check the name, e-mail and photo.');
    return t('Odeslání se nepodařilo. Zkontrolujte připojení a zkuste to znovu, vyplněné údaje tu zůstaly.', 'Sending failed. Check your connection and try again; your details are still here.');
  }
  // po odeslání nahradí formulář potvrzením
  function hotovo(form, id) {
    var d = document.createElement('div'), blok = form.closest('.rs, .kontakt-grid') || form;
    d.className = 'reg-hotovo'; d.tabIndex = -1; d.setAttribute('role', 'status');
    d.innerHTML = '<h2>' + t('Registrace č. ', 'Registration no. ') + id + t(' je odeslaná', ' has been sent') + '</h2><p>' +
      t('Teď čeká na schválení. Otevřete administraci a podívejte se, jak ji uvidí ESM.', 'It is now awaiting approval. Open the admin to see it the way ESM will.') +
      '</p><div class="tlacitka"><a class="btn" href="' + form.dataset.administrace + '?id=' + id + '">' + t('Otevřít administraci', 'Open the admin') +
      '</a><a class="btn btn--obrys" href="' + location.pathname + '">' + t('Nová registrace', 'New registration') + '</a></div>';
    blok.hidden = true; blok.parentNode.insertBefore(d, blok);
    $$('.reg-typy, .rs-typ-popis, .reg-test').forEach(function (x) { x.hidden = true; });
    d.focus({ preventScroll: true }); d.scrollIntoView({ block: 'center' });
  }
  return { odesli: odesli, chyba: chyba, hotovo: hotovo };
})();

// zkušební údaje, aby šlo kroky projít bez vypisování
(function () {
  var b = document.querySelector('[data-vyplnit]');
  if (!b) return;
  var h = { jmeno: 'Jan', prijmeni: 'Zkušební', narozeni: '1999-05-14', prislusnost: t('Česko', 'Czechia'), pobyt: t('Česko', 'Czechia'), mesto: 'Praha', telefon: '+420 000 000 000',
    email: 'jan.zkusebni@example.com', sport: 'MMA', klub: t('Zkušební klub', 'Test Club'), zivotopis: t('Zkušební text o kariéře.', 'Test text about the career.'), zapasy: '12', vyhry: '9', prohry: '3',
    vyska: '182', vaha: '77', treninky: '8', cile: t('Zkušební text o cílech.', 'Test text about goals.'),
    funkce: t('Jednatel', 'Director'), ico: '00000000', firma_1: t('Zkušební firma', 'Test Company'), investor_1: t('Zkušební investor', 'Test Investor') };
  b.addEventListener('click', function () {
    var form = $$('.rs-form').filter(function (f) { return !f.closest('.rs').hidden; })[0];
    if (!form) return;
    $$('input[id], select, textarea', form).forEach(function (el) {
      if (el.type === 'file') {
        if (!el.required || !window.DataTransfer) return;
        var c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = c.height = 600; x.fillStyle = '#1b150a'; x.fillRect(0, 0, 600, 600); x.fillStyle = '#eaa922';
        x.beginPath(); x.arc(300, 230, 95, 0, 7); x.fill(); x.beginPath(); x.arc(300, 590, 210, 0, 7); x.fill();
        c.toBlob(function (bl) {
          var dt = new DataTransfer(); dt.items.add(new File([bl], t('zkusebni-foto.jpg', 'test-photo.jpg'), { type: 'image/jpeg' }));
          el.files = dt.files; el.dispatchEvent(new Event('change', { bubbles: true }));
        }, 'image/jpeg', .9);
        return;
      }
      if (el.name === 'pohlavi') el.selectedIndex = [].findIndex.call(el.options, function (o) { return /^(Muž|Male|Man)$/i.test(o.text); });
      else if (el.type === 'checkbox') { if (el.required) el.checked = true; }
      else if (h[el.name] && el.tagName !== 'SELECT') el.value = h[el.name];
      else if (el.tagName === 'SELECT' && !el.hasAttribute('data-zdravi')) el.selectedIndex = Math.min(1, el.options.length - 1);
      else if (el.required) el.value = t('Zkušební údaj', 'Test entry');
      el.dispatchEvent(new Event('change', { bubbles: true }));
    });
    b.nextElementSibling.textContent = t('Vyplněno. Projděte kroky tlačítkem Pokračovat, cokoli můžete přepsat.', 'Filled in. Go through the steps with Continue; you can change anything.');
  });
})();

// ---------- formuláře: demo režim neodesílá nic ----------
(function () {
  $$('form.formular:not([data-objednavka])').forEach(function (f) {
    var stav = f.querySelector('.formular-stav');
    f.addEventListener('submit', function (e) {
      var endpoint = f.getAttribute('data-endpoint');
      var demo = f.getAttribute('data-demo') === '1';
      var past = f.querySelector('.past input');
      e.preventDefault();
      if (past && past.value) return;   // robot
      if (f.dataset.registrace) {
        var typ = f.querySelector('fieldset[data-typ]:not([disabled])').dataset.typ, tlac = f.querySelector('[type="submit"]');
        tlac.disabled = true; stav.textContent = t('Odesílám…', 'Sending…');
        Registrace.odesli(f.dataset.registrace, typ, f, function () {}).then(function (id) { Registrace.hotovo(f, id); })
          .catch(function (x) { tlac.disabled = false; stav.textContent = Registrace.chyba(x); });
        return;
      }
      if (demo || !endpoint) {
        stav.textContent = f.getAttribute('data-demo-text') || t('Ukázka formuláře: nic se neodesílá. Po spuštění webu bude zpráva doručena na e-mail firmy.', 'Form preview: nothing is sent. Once the site is live, messages will go to the company e-mail.');
        return;
      }
      stav.textContent = t('Odesílám…', 'Sending…');
      fetch(endpoint, { method: 'POST', body: new FormData(f), headers: { Accept: 'application/json' } })
        .then(function (r) { if (!r.ok) throw new Error(r.status); f.reset(); stav.textContent = t('Děkujeme, zpráva byla odeslána.', 'Thank you, your message has been sent.'); })
        .catch(function () { stav.textContent = t('Odeslání se nepodařilo. Napište nám prosím e-mailem.', 'Sending failed. Please e-mail us instead.'); });
    });
  });
})();

// ---------- krokové formuláře: registrace a žádost o sportovce ----------
$$('.rs-form').forEach(function (form) {
  var koren = form.closest('.rs');
  var MAX = 10 * 1024 * 1024;
  var panely = $$('.rs-panel', form);
  var boky = $$('.rs-kroky button', koren);
  koren.classList.add('bezi');
  var dal = form.querySelector('.rs-dal'), zpet = form.querySelector('.rs-zpet');
  var stav = form.querySelector('.formular-stav');
  var ted = 0;
  var klid = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  form.noValidate = true;

  function chybaPole(el) {
    if (el.type === 'file' && el.files[0]) {
      if (el.files[0].size > MAX) return t('Soubor je větší než 10 MB.', 'The file is larger than 10 MB.');
      var pripony = el.accept.split(','), jmeno = el.files[0].name.toLowerCase();
      if (!pripony.some(function (p) { return jmeno.slice(-p.length) === p; })) return t('Tento typ souboru nejde nahrát.', 'This file type is not supported.');
    }
    if (el.name === 'narozeni' && el.value && new Date(el.value) > new Date()) return t('Datum narození nemůže být v budoucnosti.', 'Date of birth cannot be in the future.');
    if (el.name === 'souhlas_zdravi' && !el.checked && $$('[data-zdravi]', form).some(function (z) { return z.value.trim(); })) {
      return t('Vyplnili jste zdravotní údaje, potřebujeme k nim váš souhlas.', 'You filled in health information, so we need your consent.');
    }
    if (el.required && el.type !== 'checkbox' && el.type !== 'file' && !el.value.trim()) return t('Vyplňte prosím toto pole.', 'Please fill in this field.');
    if (el.validity.valid) return '';
    if (el.validity.valueMissing) return el.type === 'checkbox' ? t('Bez potvrzení nejde žádost odeslat.', 'The application cannot be sent without this.') : t('Vyplňte prosím toto pole.', 'Please fill in this field.');
    if (el.type === 'email') return t('Zkontrolujte prosím e-mail.', 'Please check the e-mail address.');
    if (el.type === 'url') return t('Zadejte celý odkaz včetně https://', 'Enter the full link including https://');
    return t('Zkontrolujte prosím hodnotu.', 'Please check the value.');
  }
  function ukaz(el, text) {
    var pole = el.closest('.rs-pole');
    if (!pole) return;
    var p = pole.querySelector('.rs-chyba');
    pole.classList.toggle('chyba', !!text);
    if (!text) { if (p) p.remove(); el.removeAttribute('aria-invalid'); el.removeAttribute('aria-describedby'); return; }
    if (!p) { p = document.createElement('p'); p.className = 'rs-chyba'; p.id = el.id + '-chyba'; pole.appendChild(p); }
    p.textContent = text;
    el.setAttribute('aria-invalid', 'true');
    el.setAttribute('aria-describedby', p.id);
  }
  function over(i, potichu) {
    var prvni = null;
    $$('input[id], select, textarea', panely[i]).forEach(function (el) {
      var ch = chybaPole(el);
      if (!potichu) ukaz(el, ch);
      if (ch && !prvni) prvni = el;
    });
    return prvni;
  }
  function otevri(i, posun) {
    ted = i;
    panely.forEach(function (p, n) {
      var ano = n === i;
      p.classList.toggle('otevreny', ano);
      var h = p.querySelector('h2 button');
      if (h) h.setAttribute('aria-expanded', ano ? 'true' : 'false');
      p.querySelector('.rs-telo').hidden = !ano;
    });
    boky.forEach(function (b, n) {
      if (n === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.parentNode.classList.toggle('hotovo', n < i && !over(n, true));
    });
    $$('.rs-postup em', form).forEach(function (e, n) { e.classList.toggle('plny', n <= i); });
    form.querySelector('[data-krok]').textContent = i + 1;
    zpet.disabled = i === 0;
    dal.querySelector('span').textContent = i === panely.length - 1 ? dal.dataset.odeslat : panely[i].dataset.dal || dal.dataset.dal;
    stav.textContent = '';
    form.dispatchEvent(new CustomEvent('krok', { detail: i }));
    if (posun) {
      (panely[i].querySelector('h2 button') || panely[i].querySelector('h2')).focus({ preventScroll: true });
      panely[i].scrollIntoView({ behavior: klid ? 'auto' : 'smooth', block: 'start' });
    }
  }
  $$('[data-na]', koren).forEach(function (b) { b.addEventListener('click', function () { otevri(+b.dataset.na, true); }); });
  zpet.addEventListener('click', function () { if (ted) otevri(ted - 1, true); });

  form.addEventListener('change', function (e) {
    var el = e.target;
    if (el.type === 'file') {
      var nazev = el.parentNode.querySelector('[data-nazev-souboru]');
      nazev.dataset.puvodni = nazev.dataset.puvodni || nazev.textContent;
      nazev.textContent = el.files[0] ? el.files[0].name : nazev.dataset.puvodni;
      var nahled = el.closest('.rs-soubor').querySelector('.rs-nahled');
      var ch = chybaPole(el);
      ukaz(el, ch);
      if (nahled) {
        if (nahled.dataset.url) URL.revokeObjectURL(nahled.dataset.url);
        var u = el.files[0] && !ch ? URL.createObjectURL(el.files[0]) : '';
        nahled.dataset.url = u;
        nahled.style.backgroundImage = u ? 'url(' + u + ')' : '';
        nahled.classList.toggle('ma', !!u);
      }
    } else if (el.id && el.closest('.chyba')) ukaz(el, chybaPole(el));
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var spatne = over(ted);
    if (spatne) { spatne.focus(); return; }
    if (ted < panely.length - 1) { otevri(ted + 1, true); return; }
    for (var i = 0; i < panely.length; i++) {
      spatne = over(i);
      if (spatne) {
        otevri(i, true);
        spatne.focus({ preventScroll: true });
        stav.textContent = t('V tomto kroku ještě něco chybí. Doplňte prosím označená pole.', 'Something is still missing in this step. Please complete the highlighted fields.');
        return;
      }
    }
    if (form.querySelector('.past input').value) return;
    if (!form.dataset.registrace) { stav.textContent = form.dataset.demoText; return; }
    dal.disabled = zpet.disabled = true;
    stav.textContent = t('Odesílám…', 'Sending…');
    Registrace.odesli(form.dataset.registrace, form.dataset.typReg, form, function (x) { stav.textContent = x; })
      .then(function (id) { Registrace.hotovo(form, id); })
      .catch(function (x) { dal.disabled = zpet.disabled = false; stav.textContent = Registrace.chyba(x); });
  });
  $$('textarea[maxlength]', form).forEach(function (a) {
    var p = document.getElementById(a.id + '-pocet');
    function pocet() { p.textContent = a.value.length + ' / ' + a.maxLength + t(' znaků', ' characters'); }
    a.addEventListener('input', pocet); pocet();
  });
  otevri(0, false);
});

// ---------- ukázka portálů: přepínání pohledů a poctivá hláška u částí, které ještě neběží ----------
$$('.pt').forEach(function (pt) {
  var hlaska = pt.querySelector('.pt-hlaska'), casovac;
  function pohled(id, posun) {
    var cil = pt.querySelector('[data-pohled-blok="' + id + '"]');
    if (!cil) return;
    $$('[data-pohled-blok]', pt).forEach(function (b) { b.hidden = b !== cil; });
    $$('.pt-menu [data-pohled]', pt).forEach(function (b) { if (b.dataset.pohled === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); });
    if (posun) { var h = cil.querySelector('h2'); h.focus({ preventScroll: true }); pt.scrollIntoView({ block: 'start' }); }
  }
  pt.addEventListener('click', function (e) {
    var b = e.target.closest('[data-pohled], [data-ukazka]');
    if (!b) return;
    if (b.dataset.pohled) { pohled(b.dataset.pohled, true); return; }
    hlaska.textContent = pt.dataset.hlaska;
    clearTimeout(casovac); casovac = setTimeout(function () { hlaska.textContent = ''; }, 4000);
  });
  $$('.pt-hledat', pt).forEach(function (f) { f.addEventListener('submit', function (e) { e.preventDefault(); }); });
  var start = new URLSearchParams(location.search).get('pohled');
  if (start) pohled(start, false);
});

// žádost o sportovce: přehled akce a závěrečný souhrn se berou z vyplněných polí
(function () {
  var form = document.getElementById('zadost-sportovec');
  if (!form) return;
  var koren = form.closest('.rs'), souhrn = form.querySelector('[data-souhrn]');
  function hodnota(el) {
    if (el.type === 'date' && el.value) { var d = el.value.split('-'); return EN ? new Date(+d[0], d[1] - 1, +d[2]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : +d[2] + '. ' + +d[1] + '. ' + d[0]; }
    return el.value.trim();
  }
  function prehled() {
    $$('[data-z-pole]', koren).forEach(function (x) { x.textContent = hodnota(form.elements[x.dataset.zPole]) || '–'; });
  }
  form.addEventListener('input', prehled); form.addEventListener('change', prehled); prehled();
  form.addEventListener('krok', function (e) {
    var panely = $$('.rs-panel', form);
    if (e.detail !== panely.length - 1) return;
    souhrn.textContent = '';
    panely.slice(0, -1).forEach(function (p) {
      $$('.rs-pole', p).forEach(function (pole) {
        var volby = $$('.rs-checks input:checked', pole), el = pole.querySelector('input, select, textarea');
        var h = pole.querySelector('.rs-checks') ? volby.map(function (v) { return v.value; }).join(', ') : hodnota(el);
        if (!h) return;
        var x = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
        dt.textContent = pole.querySelector('label, legend').textContent.replace('*', '').trim(); dd.textContent = h;
        if (h.length > 60) x.className = 'siroke';
        x.append(dt, dd); souhrn.appendChild(x);
      });
    });
  });
})();

// ---------- výběr partnerského balíčku se propíše do objednávky ----------
(function () {
  var form = document.getElementById('objednavka');
  if (form && form.tagName !== 'FORM') form = form.querySelector('form');
  var zprava = form && form.querySelector('textarea[name="zprava"]');
  if (!zprava) return;
  var posledni = '';
  function zapis(id) {
    var a = document.querySelector('[data-balicek="' + id + '"]');
    if (!a) return;
    var veta = t('Mám zájem o partnerský balíček ', 'I am interested in the partner package ') + a.dataset.balicekText + '.';
    zprava.value = posledni && zprava.value.indexOf(posledni) > -1 ? zprava.value.replace(posledni, veta) : (zprava.value ? zprava.value + '\n' : '') + veta;
    posledni = veta;
  }
  $$('[data-balicek]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      zapis(a.dataset.balicek);
      document.getElementById('objednavka').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  });
  var b = new URLSearchParams(location.search).get('balicek');
  if (/^(bronze|silver|gold)$/.test(b || '')) zapis(b);
})();

// ---------- reveal ----------
(function () {
  var prvky = $$('.odhal');
  if (!prvky.length) return;
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    prvky.forEach(function (p) { p.classList.add('videt'); });
    return;
  }
  var io = new IntersectionObserver(function (zaznamy) {
    zaznamy.forEach(function (z) { if (z.isIntersecting) { z.target.classList.add('videt'); io.unobserve(z.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  prvky.forEach(function (p) { io.observe(p); });
})();
