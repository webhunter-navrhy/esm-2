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

// ---------- e-shop (ukázkový košík) ----------
(function () {
  var lista = document.querySelector('.eshop-kosik');
  if (!lista) return;
  var pocet = 0, suma = 0;
  $$('.produkt').forEach(function (p) {
    var vel = $$('.velikosti .chip', p);
    vel.forEach(function (c) {
      c.addEventListener('click', function () { vel.forEach(function (x) { x.setAttribute('aria-pressed', x === c ? 'true' : 'false'); }); });
    });
    var btn = p.querySelector('[data-do-kosiku]');
    var hlaska = p.querySelector('.produkt-hlaska');
    btn.addEventListener('click', function () {
      var zvolena = vel.filter(function (c) { return c.getAttribute('aria-pressed') === 'true'; })[0];
      if (vel.length && !zvolena) { hlaska.textContent = t('Vyberte prosím velikost.', 'Please choose a size.'); return; }
      pocet++;
      suma += parseInt(p.dataset.cena, 10);
      hlaska.textContent = t('Přidáno do košíku', 'Added to cart') + (zvolena ? ' (' + zvolena.textContent + ')' : '') + '.';
      lista.querySelector('[data-s="pocet"]').textContent = pocet;
      lista.querySelector('[data-s="suma"]').textContent = kc(suma);
    });
  });
  var pokladna = lista.querySelector('button');
  if (pokladna) pokladna.addEventListener('click', function () {
    lista.querySelector('.eshop-hlaska').textContent = pocet ? t('Ukázka: tady naváže pokladna s dopravou a platební bránou. Nic se neobjednává.', 'Preview: checkout with shipping and a payment gateway follows here. Nothing is ordered.') : t('Košík je zatím prázdný.', 'Your cart is empty.');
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
      var typ = form.querySelector('input[name="typ"]');
      if (typ) typ.value = t.dataset.nazev || h;
      var predmet = form.querySelector('input[name="_subject"]');
      if (predmet) predmet.value = (predmet.dataset.zaklad || predmet.value) + ' – ' + (t.dataset.nazev || h);
      $$('[data-typ]', form).forEach(function (fs) {
        var ano = fs.dataset.typ === h;
        fs.hidden = !ano;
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

// ---------- formuláře: demo režim neodesílá nic ----------
(function () {
  $$('form.formular').forEach(function (f) {
    var stav = f.querySelector('.formular-stav');
    f.addEventListener('submit', function (e) {
      var endpoint = f.getAttribute('data-endpoint');
      var demo = f.getAttribute('data-demo') === '1';
      var past = f.querySelector('.past input');
      e.preventDefault();
      if (past && past.value) return;   // robot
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
