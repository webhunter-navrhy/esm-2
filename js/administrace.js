// ESM – administrace registrací a objednávek (testovací provoz). Data jdou z workeru esm-registrace, vše se vkládá jako text.
(function () {
  var koren = document.getElementById('adm');
  if (!koren) return;
  var EN = document.documentElement.lang === 'en';
  function t(cs, en) { return EN ? en : cs; }
  var cfg = JSON.parse(document.getElementById('adm-cfg').textContent), api = cfg.api;
  var token = '', seznam = [], filtr = 'vse', hledat = '', otevrene = 0, dny = 14, adresy = [], beh = 0;
  try { token = sessionStorage.getItem('esm-adm') || ''; } catch (e) { /* iframe bez úložiště */ }
  var REZIMY = {
    registrace: { nazev: t('Registrace', 'Registrations'), stavy: { nova: t('Čeká na schválení', 'Awaiting approval'), schvaleno: t('Schváleno', 'Approved'), zamitnuto: t('Zamítnuto', 'Rejected') },
      chipy: [['nova', t('Čekají', 'Awaiting')], ['schvaleno', t('Schválené', 'Approved')], ['zamitnuto', t('Zamítnuté', 'Rejected')]],
      hledat: t('Hledat jméno, e-mail, sport', 'Search name, e-mail, sport'), vyber: t('Vyberte registraci ze seznamu.', 'Select a registration from the list.'),
      nic: t('Zatím žádná registrace. Vyplňte formulář na stránce Registrace a objeví se tady.', 'No registrations yet. Fill in the form on the Sign up page and it will appear here.'),
      cislo: t('Registrace č. ', 'Registration no. '),
      akce: [['schvaleno', t('Schválit', 'Approve'), t('Schváleno. Během testu se žadateli e-mail neposílá.', 'Approved. No e-mail is sent to the applicant during the test.')], ['zamitnuto', t('Zamítnout', 'Reject'), t('Zamítnuto. Během testu se žadateli e-mail neposílá.', 'Rejected. No e-mail is sent to the applicant during the test.')], ['nova', t('Vrátit mezi čekající', 'Move back to awaiting'), t('Registrace zase čeká na schválení.', 'The registration is awaiting approval again.')]],
      samo: t('Zkušební registrace se samy smažou po ', 'Test registrations are deleted automatically after '), smaz: t('Smazat registraci', 'Delete registration'), opravdu: t('Opravdu smazat registraci i se soubory? Vrátit to nejde.', 'Delete this registration and its files? This cannot be undone.'), smazano: t('Registrace je smazaná.', 'Registration deleted.') },
    objednavky: { nazev: t('Objednávky', 'Orders'), stavy: { nova: t('Nová', 'New'), vyrizena: t('Vyřízená', 'Completed'), zrusena: t('Zrušená', 'Cancelled') },
      chipy: [['nova', t('Nové', 'New')], ['vyrizena', t('Vyřízené', 'Completed')], ['zrusena', t('Zrušené', 'Cancelled')]],
      hledat: t('Hledat jméno, e-mail, číslo', 'Search name, e-mail, number'), vyber: t('Vyberte objednávku ze seznamu.', 'Select an order from the list.'),
      nic: t('Zatím žádná objednávka. Objednejte něco v e-shopu a objeví se tady.', 'No orders yet. Order something in the shop and it will appear here.'),
      cislo: t('Objednávka č. ', 'Order no. '),
      akce: [['vyrizena', t('Označit jako vyřízenou', 'Mark as completed'), t('Objednávka je vyřízená. Během testu se zákazníkovi e-mail neposílá.', 'Order completed. No e-mail is sent to the customer during the test.')], ['zrusena', t('Zrušit objednávku', 'Cancel order'), t('Objednávka je zrušená. Během testu se zákazníkovi e-mail neposílá.', 'Order cancelled. No e-mail is sent to the customer during the test.')], ['nova', t('Vrátit mezi nové', 'Move back to new'), t('Objednávka je zase mezi novými.', 'The order is new again.')]],
      samo: t('Zkušební objednávky se samy smažou po ', 'Test orders are deleted automatically after '), smaz: t('Smazat objednávku', 'Delete order'), opravdu: t('Opravdu smazat objednávku? Vrátit to nejde.', 'Delete this order? This cannot be undone.'), smazano: t('Objednávka je smazaná.', 'Order deleted.') }
  };
  var dotaz = new URLSearchParams(location.search), rezim = dotaz.has('objednavka') ? 'objednavky' : 'registrace', R = REZIMY[rezim];
  function kc(n) { return n.toLocaleString(EN ? 'en-GB' : 'cs-CZ') + (EN ? ' CZK' : ' Kč'); }
  function druh(r) { return rezim === 'objednavky' ? [r.kusu + t(' ks', r.kusu === 1 ? ' item' : ' items'), kc(r.celkem)] : [TYPY[r.typ], r.popis]; }
  var TYPY = {}; cfg.typy.forEach(function (x) { TYPY[x.id] = x.nazev; });

  function el(tag, trida, text) { var e = document.createElement(tag); if (trida) e.className = trida; if (text != null) e.textContent = text; return e; }
  function tl(text, trida, fn) { var b = el('button', trida, text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function kdy(ms) { return new Date(ms).toLocaleString(EN ? 'en-GB' : 'cs-CZ', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  function volej(cesta, o) {
    o = o || {}; o.headers = { Authorization: 'Bearer ' + token };
    return fetch(api + cesta, o).then(function (r) {
      if (r.status === 401 && cesta !== '/login') { uloz(''); prihlaseni(t('Přihlášení vypršelo, zadejte heslo znovu.', 'Your session has expired, please enter the password again.')); throw new Error('odhlaseno'); }
      if (!r.ok) throw new Error(r.status);
      return /json/.test(r.headers.get('Content-Type')) ? r.json() : r.text();
    });
  }
  function uloz(x) { token = x; try { if (x) sessionStorage.setItem('esm-adm', x); else sessionStorage.removeItem('esm-adm'); } catch (e) { /* zůstane v paměti */ } }
  function vypadek(kam) { return function (e) { if (e.message !== 'odhlaseno') kam.textContent = t('Nepodařilo se to. Zkontrolujte připojení a zkuste to znovu.', 'That did not work. Check your connection and try again.'); }; }

  // ---- přihlášení ----
  function prihlaseni(hlaska) {
    koren.textContent = '';
    var f = el('form', 'formular adm-login'), l = el('label', 'cela', t('Heslo ', 'Password ')), i = el('input'), b = el('button', 'btn', t('Vstoupit', 'Enter')), s = el('p', 'formular-stav', hlaska || '');
    i.type = 'password'; i.name = 'heslo'; i.required = true; i.autocomplete = 'current-password'; b.type = 'submit'; s.setAttribute('role', 'status');
    l.appendChild(i); f.append(l, b, s); koren.appendChild(f);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); b.disabled = true; s.textContent = '';
      fetch(api + '/login', { method: 'POST', body: JSON.stringify({ heslo: i.value }) }).then(function (r) {
        b.disabled = false;
        if (r.status === 401) { s.textContent = t('Heslo nesedí.', 'Wrong password.'); i.select(); return; }
        if (r.status === 429) { s.textContent = t('Příliš mnoho pokusů. Zkuste to za čtvrt hodiny.', 'Too many attempts. Try again in 15 minutes.'); return; }
        if (!r.ok) throw new Error(r.status);
        return r.json().then(function (d) { uloz(d.token); prehled(); });
      }).catch(function (e) { b.disabled = false; vypadek(s)(e); });
    });
  }

  // ---- seznam ----
  var chipy, radky, detail, hlaska, plocha;
  function prehled() {
    koren.textContent = '';
    var prep = el('div', 'adm-rezim'); prep.setAttribute('role', 'group'); prep.setAttribute('aria-label', t('Co zobrazit', 'What to show'));
    Object.keys(REZIMY).forEach(function (k) {
      var b = tl(REZIMY[k].nazev, 'chip', function () { if (k === rezim) return; rezim = k; R = REZIMY[k]; seznam = []; filtr = 'vse'; hledat = ''; prehled(); koren.querySelector('.adm-rezim [aria-pressed="true"]').focus(); });
      b.setAttribute('aria-pressed', k === rezim ? 'true' : 'false'); prep.appendChild(b);
    });
    var lista = el('div', 'adm-lista'), h = el('input'), akce = el('div', 'adm-akce');
    chipy = el('div', 'adm-filtr'); chipy.setAttribute('role', 'group'); chipy.setAttribute('aria-label', t('Stav', 'Status'));
    h.type = 'search'; h.placeholder = R.hledat; h.setAttribute('aria-label', h.placeholder); h.value = hledat;
    h.addEventListener('input', function () { hledat = h.value; vypis(); });
    akce.append(tl(t('Obnovit', 'Refresh'), 'btn btn--obrys', nacti), tl(t('Odhlásit', 'Log out'), 'btn btn--text', function () { volej('/admin/odhlasit', { method: 'POST' }).catch(function () {}); uloz(''); otevrene = 0; prihlaseni(); }));
    lista.append(chipy, h, akce);
    hlaska = el('p', 'formular-stav'); hlaska.setAttribute('role', 'status');
    plocha = el('div', 'adm-plocha'); radky = el('ul', 'adm-seznam'); radky.setAttribute('role', 'list'); detail = el('div', 'adm-detail');
    plocha.append(radky, detail); koren.append(prep, lista, hlaska, plocha);
    prazdny(); nacti().then(function () {
      var id = +dotaz.get(rezim === 'objednavky' ? 'objednavka' : 'id');
      if (id && seznam.some(function (r) { return r.id === id; })) otevri(id);
    });
  }
  function prazdny() { otevrene = 0; beh++; uvolni(); plocha.classList.remove('ma-detail'); detail.textContent = ''; detail.appendChild(el('p', 'muted', R.vyber)); }
  function nacti() {
    hlaska.textContent = t('Načítám…', 'Loading…');
    var muj = rezim;
    return volej('/admin/' + muj).then(function (d) { if (muj !== rezim) return; seznam = d[muj]; dny = d.drzet_dnu; hlaska.textContent = ''; vypis(); }).catch(vypadek(hlaska));
  }
  function vypis() {
    chipy.textContent = '';
    [['vse', t('Vše', 'All')]].concat(R.chipy).forEach(function (f) {
      var n = seznam.filter(function (r) { return f[0] === 'vse' || r.stav === f[0]; }).length;
      var b = tl(f[1] + ' ' + n, 'chip', function () { filtr = f[0]; vypis(); });
      b.setAttribute('aria-pressed', filtr === f[0] ? 'true' : 'false'); chipy.appendChild(b);
    });
    var q = hledat.trim().toLowerCase();
    var vidim = seznam.filter(function (r) { return (filtr === 'vse' || r.stav === filtr) && (!q || [r.jmeno, r.email, r.id].concat(druh(r)).join(' ').toLowerCase().indexOf(q) >= 0); });
    radky.textContent = '';
    vidim.forEach(function (r) {
      var li = el('li'), b = tl('', 'adm-radek', function () { otevri(r.id, true); });
      b.setAttribute('aria-current', r.id === otevrene ? 'true' : 'false');
      b.append(el('strong', '', r.jmeno), el('span', 'adm-stav adm-stav--' + r.stav, R.stavy[r.stav]), el('small', '', druh(r).filter(Boolean).join(', ')), el('small', 'adm-kdy', kdy(r.vytvoreno)));
      li.appendChild(b); radky.appendChild(li);
    });
    if (!vidim.length) radky.appendChild(el('li', 'adm-nic muted', seznam.length ? t('Nic takového tu není.', 'Nothing matches.') : R.nic));
  }

  // ---- detail ----
  function uvolni() { adresy.forEach(URL.revokeObjectURL); adresy = []; }
  function otevri(id, klik) {
    var muj = ++beh;
    hlaska.textContent = t('Načítám…', 'Loading…');
    volej('/admin/' + rezim + '/' + id).then(function (r) {
      if (muj !== beh) return;
      hlaska.textContent = ''; otevrene = id; uvolni(); vypis(); kresli(r, muj); plocha.classList.add('ma-detail');
      if (klik && plocha.getBoundingClientRect().top < 0 || klik && window.innerWidth <= 940) koren.scrollIntoView({ block: 'start' });
      if (klik) detail.querySelector('h2').focus({ preventScroll: true });
    }).catch(vypadek(hlaska));
  }
  function hodnota(v) {
    var d = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v);
    return Array.isArray(v) ? v.join(', ') : d ? new Date(+d[1], d[2] - 1, +d[3]).toLocaleDateString(EN ? 'en-GB' : 'cs-CZ') : v;
  }
  function velikost(b) { return b > 1048576 ? (b / 1048576).toFixed(1).replace('.', EN ? '.' : ',') + ' MB' : Math.max(1, Math.round(b / 1024)) + ' kB'; }
  function skupina(nazev, dvojice) {
    dvojice = dvojice.filter(function (d) { return d[1] != null && d[1] !== ''; });
    if (!dvojice.length) return;
    var s = el('section', 'adm-skupina'), dl = el('dl');
    dvojice.forEach(function (d) { var x = el('div', String(hodnota(d[1])).length > 60 ? 'siroke' : ''); x.append(el('dt', '', d[0]), el('dd', '', hodnota(d[1]))); dl.appendChild(x); });
    s.append(el('h3', '', nazev), dl); detail.appendChild(s);
  }
  function kresli(r, muj) {
    detail.textContent = '';
    var d = r.data, ano = t('Ano', 'Yes'), cesta = rezim;
    detail.appendChild(tl(t('Zpět na seznam', 'Back to the list'), 'btn btn--obrys adm-zpet', function () { prazdny(); vypis(); }));
    var hl = el('header', 'adm-hlava'), foto = el('div', 'adm-foto'), txt = el('div'), nad = el('h2', '', r.jmeno), stav = el('span');
    nad.tabIndex = -1;
    if (rezim === 'registrace' && (r.typ === 'sportovec' || r.soubory.some(function (f) { return f.pole === 'foto'; }))) hl.appendChild(foto);
    txt.append(nad, el('p', 'muted', druh(r).filter(Boolean).join(', ')), el('p', 'muted', R.cislo + r.id + ', ' + kdy(r.vytvoreno)), stav);
    hl.appendChild(txt); detail.appendChild(hl);

    // rozhodnutí
    var roz = el('div', 'adm-rozhodnuti'), tla = el('div', 'tlacitka'), info = el('p', 'formular-stav'), l = el('label', 'pole', t('Interní poznámka ', 'Internal note ')), p = el('textarea');
    info.setAttribute('role', 'status'); p.rows = 2; p.value = r.poznamka; l.appendChild(p);
    function uprav(zmena, text) {
      info.textContent = t('Ukládám…', 'Saving…'); zmena.poznamka = p.value;
      volej('/admin/' + cesta + '/' + r.id, { method: 'POST', body: JSON.stringify(zmena) }).then(function (o) {
        r.stav = o.stav; r.poznamka = o.poznamka; if (cesta === rezim) seznam.forEach(function (x) { if (x.id === r.id) x.stav = o.stav; });
        if (cesta !== rezim) return;
        vypis(); tlacitka(); info.textContent = text;
      }).catch(vypadek(info));
    }
    function tlacitka() {
      stav.className = 'adm-stav adm-stav--' + r.stav; stav.textContent = R.stavy[r.stav]; tla.textContent = '';
      R.akce.forEach(function (a, i) { if (r.stav !== a[0]) tla.appendChild(tl(a[1], i ? 'btn btn--obrys' : 'btn', function () { uprav({ stav: a[0] }, a[2]); })); });
      tla.appendChild(tl(t('Uložit poznámku', 'Save note'), 'btn btn--text', function () { uprav({}, t('Poznámka je uložená.', 'Note saved.')); }));
    }
    tlacitka(); roz.append(l, tla, info); detail.appendChild(roz);

    if (rezim === 'objednavky') {
      var zb = el('section', 'adm-skupina'), po = el('ul', 'adm-polozky'); po.setAttribute('role', 'list');
      d.polozky.forEach(function (x) { var li = el('li'); li.append(el('span', '', x.ks + '× ' + x.nazev + (x.velikost ? ', ' + t('velikost ', 'size ') + x.velikost : '')), el('span', '', kc(x.cena * x.ks))); po.appendChild(li); });
      var ce = el('li'); ce.append(el('span', '', t('Celkem za zboží', 'Items total')), el('span', '', kc(r.celkem))); po.appendChild(ce);
      zb.append(el('h3', '', t('Zboží', 'Items')), po); detail.appendChild(zb);
      skupina(t('Doručení a kontakt', 'Delivery and contact'), [[t('Jméno a příjmení', 'Full name'), d.jmeno], ['E-mail', d.email], [t('Telefon', 'Phone'), d.telefon], [t('Adresa', 'Address'), d.ulice + ', ' + d.psc + ' ' + d.mesto + ', ' + d.zeme], [t('Poznámka', 'Notes'), d.poznamka]]);
    } else {
    // údaje
    // krokové registrace mají příjmení zvlášť, starší krátký formulář ne
    var kroky = r.typ === 'sportovec' || d.prijmeni ? cfg.kroky[r.typ] : null;
    if (kroky) kroky.forEach(function (k) {
      skupina(k.sekce, k.pole.filter(function (f) { return f.n; }).map(function (f) { return [f.l, f.t === 'souhlas' ? (d[f.n] ? ano : '') : d[f.n]]; }));
    }); else {
      var ty = cfg.typy.filter(function (x) { return x.id === r.typ; })[0];
      skupina(t('Kontakt', 'Contact'), [[t('Jméno a příjmení', 'Full name'), d.jmeno], ['E-mail', d.email], [t('Telefon', 'Phone'), d.telefon], [t('Země', 'Country'), d.zeme]]);
      skupina(ty.nazev, ty.pole.map(function (n, i) { return [n, d[r.typ + '_' + (i + 1)]]; }));
      skupina(t('Ostatní', 'Other'), [[t('Poznámka', 'Notes'), d.zprava], [t('Souhlas se zpracováním údajů', 'Consent to data processing'), d.souhlas ? ano : '']]);
    }

    // soubory: stahují se po kusech s přihlášením, nemají veřejnou adresu
    if (r.soubory.length) {
      var s = el('section', 'adm-skupina'), ul = el('ul', 'adm-soubory'); ul.setAttribute('role', 'list');
      s.append(el('h3', '', t('Soubory', 'Files')), ul); detail.appendChild(s);
      var popisy = {}; (cfg.kroky[r.typ] || []).forEach(function (k) { k.pole.forEach(function (f) { popisy[f.n] = f.l; }); });
      r.soubory.reduce(function (q, f) {
        var li = el('li'), a = el('a', '', f.nazev), st = el('small', '', t('načítám…', 'loading…'));
        li.append(el('span', '', popisy[f.pole] || f.pole), a, st); ul.appendChild(li);
        return q.then(function () { return stahni(f, muj); }).then(function (u) {
          if (!u) return;
          a.href = u; a.target = '_blank'; a.rel = 'noopener'; st.textContent = velikost(f.velikost);
          if (f.pole === 'foto') { var im = el('img'); im.alt = (r.typ === 'sportovec' ? t('Profilová fotka: ', 'Profile photo: ') : 'Logo: ') + r.jmeno; im.src = u; foto.appendChild(im); }
        }).catch(function (e) { if (e.message !== 'odhlaseno') st.textContent = t('soubor se nepodařilo načíst', 'the file could not be loaded'); });
      }, Promise.resolve());
    }

    }

    // smazání s potvrzením přímo ve stránce
    var sm = el('div', 'adm-smazat');
    function klid() {
      sm.textContent = '';
      if (dny) sm.appendChild(el('p', 'muted', R.samo + dny + t(' dnech.', ' days.')));
      sm.appendChild(tl(R.smaz, 'btn btn--text adm-nebezpeci', function () {
        sm.textContent = '';
        var ne = tl(t('Nechat', 'Keep'), 'btn btn--obrys', klid), i2 = el('p', 'formular-stav');
        sm.append(el('p', '', R.opravdu), tl(t('Ano, smazat', 'Yes, delete'), 'btn', function () {
          volej('/admin/' + cesta + '/' + r.id, { method: 'DELETE' }).then(function () { if (cesta !== rezim) return; prazdny(); nacti().then(function () { hlaska.textContent = R.smazano; }); }).catch(vypadek(i2));
        }), ne, i2); ne.focus();
      }));
    }
    klid(); detail.appendChild(sm);
  }
  function stahni(f, muj) {
    var casti = [], q = Promise.resolve();
    for (var i = 0; i < f.casti; i++) (function (i) { q = q.then(function () { return muj === beh && volej('/admin/soubor/' + f.id + '/' + i); }).then(function (x) { casti.push(x); }); })(i);
    return q.then(function () {
      if (muj !== beh) return '';
      var kusy = casti.map(function (x) { var b = atob(x), p = new Uint8Array(b.length); for (var n = 0; n < b.length; n++) p[n] = b.charCodeAt(n); return p; });
      var u = URL.createObjectURL(new Blob(kusy, { type: f.typ })); adresy.push(u); return u;
    });
  }
  if (token) prehled(); else prihlaseni();
})();
