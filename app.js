/* Кликабельный прототип: экраны рендерятся из дерева слоёв Figma (data.js: SCREENS, META),
   логика — FLOW (этапы, старты) + действия на узлах (hs). */
(function () {
  const W = 375, H = 812;
  const SYS = '-apple-system, BlinkMacSystemFont, "SF Pro Text", system-ui, "Helvetica Neue", Arial, sans-serif';
  const SYSD = '-apple-system, BlinkMacSystemFont, "SF Pro Display", system-ui, "Helvetica Neue", Arial, sans-serif';
  const WEIGHT = { Thin: 100, Ultralight: 200, Light: 300, Regular: 400, Book: 400, Medium: 500, Semibold: 600, 'Semi Bold': 600, SemiBold: 600, Bold: 700, Heavy: 800, Black: 900 };
  const px = v => Math.round(v * 100) / 100 + 'px';

  // ---------- заливки ----------
  function paintCss(el, fills, n, isText) {
    const bgs = []; let color = null;
    for (const p of fills) {
      if (p.startsWith('img:')) {
        const [, hash, mode, op, tf] = p.split(':');
        const url = `url(${ASSET('img_' + hash + '.png')})`;
        if (mode === 'CROP' && tf) {
          const [a, d, tx, ty] = tf.split(',').map(Number);
          const bw = n.w / a, bh = n.h / d;
          bgs.push(`${url} ${px(-tx * bw)} ${px(-ty * bh)} / ${px(bw)} ${px(bh)} no-repeat`);
        } else {
          const size = mode === 'FIT' ? 'contain' : mode === 'TILE' ? 'auto' : 'cover';
          bgs.push(`${url} center/${size} ${mode === 'TILE' ? 'repeat' : 'no-repeat'}`);
        }
      } else if (p.startsWith('GL:') || p.startsWith('GR:')) {
        const [kind, ang, st] = [p.slice(0, 2), p.split(':')[1], p.split(':').slice(2).join(':')];
        const stops = st.split(',').map(s => { const [c, pos] = s.split('@'); return `${c} ${Math.round(parseFloat(pos) * 100)}%`; });
        bgs.push(kind === 'GL' ? `linear-gradient(${ang}deg, ${stops.join(', ')})` : `radial-gradient(${stops.join(', ')})`);
      } else { color = p; bgs.push(`linear-gradient(${p}, ${p})`); }
    }
    if (isText) { if (color) el.style.color = color; return; }
    if (bgs.length) el.style.background = bgs.reverse().join(', ');
  }

  function fontCss(el, font, fs, lh, ls) {
    const f = font || 'SF Pro Text Regular';
    const style = f.split(' ').slice(-1)[0];
    el.style.fontFamily = /Display/.test(f) || fs >= 20 ? SYSD : SYS;
    el.style.fontWeight = WEIGHT[style] || (/Bold/.test(f) ? 700 : /Medium/.test(f) ? 500 : 400);
    if (/Italic/.test(f)) el.style.fontStyle = 'italic';
    if (fs) el.style.fontSize = px(fs);
    if (lh) el.style.lineHeight = lh === 'auto' ? 'normal' : String(lh).endsWith('%') ? (parseFloat(lh) / 100) : px(parseFloat(lh));
    if (ls) el.style.letterSpacing = ls.endsWith('%') ? (parseFloat(ls) / 100) + 'em' : ls;
  }

  function renderText(el, n) {
    el.classList.add('t');
    fontCss(el, n.font, n.fs, n.lh, n.ls);
    el.style.textAlign = { L: 'left', C: 'center', R: 'right', J: 'justify' }[n.ta] || 'left';
    if (n.f) paintCss(el, n.f, n, true);
    if (n.td === 'UNDERLINE') el.style.textDecoration = 'underline';
    if (n.td === 'STRIKETHROUGH') el.style.textDecoration = 'line-through';
    if (n.tc === 'UPPER') el.style.textTransform = 'uppercase';
    const lineH = n.lh === 'auto' || String(n.lh).endsWith('%') ? n.fs * 1.2 : parseFloat(n.lh);
    const inner = document.createElement('span');
    inner.className = 'ti';
    if (n.seg) {
      for (const s of n.seg) {
        const sp = document.createElement('span');
        sp.textContent = n.text.slice(s.s, s.e);
        if (s.font !== n.font || s.fs !== n.fs || s.lh !== n.lh || s.ls !== n.ls) fontCss(sp, s.font, s.fs, s.lh, s.ls);
        if (s.f) paintCss(sp, s.f, n, true);
        if (s.td === 'STRIKETHROUGH') sp.style.textDecoration = 'line-through';
        if (s.td === 'UNDERLINE') sp.style.textDecoration = 'underline';
        inner.appendChild(sp);
      }
    } else inner.textContent = n.text;
    el.appendChild(inner);
    if (n.ar || n.h < lineH * 1.6) el.classList.add('single');
    if (n.tt) { inner.style.display = '-webkit-box'; inner.style.webkitLineClamp = n.tt; inner.style.webkitBoxOrient = 'vertical'; inner.style.overflow = 'hidden'; if (n.tt === 1) el.classList.add('ell'); }
    if (n.tv === 'C' || n.tv === 'B') { el.style.display = 'flex'; el.style.flexDirection = 'column'; el.style.justifyContent = n.tv === 'C' ? 'center' : 'flex-end'; }
  }

  function renderNode(n, ox, oy, ctx) {
    const isImg = n.icon || n.raster;
    const el = document.createElement(isImg ? 'img' : 'div');
    el.className = 'n';
    el.dataset.n = n.n;
    el.style.left = px(n.x - ox); el.style.top = px(n.y - oy);
    el.style.width = px(n.w); el.style.height = px(n.h);
    if (n.raster) { el.src = ASSET('ras_' + n.raster + '.png'); el.alt = ''; el.draggable = false; }
    if (n.icon) { el.src = ASSET('ico_' + n.icon + '.svg'); el.alt = ''; el.draggable = false; }
    if (n.op !== undefined) el.style.opacity = n.op;
    if (n.r !== undefined) el.style.borderRadius = Array.isArray(n.r) ? n.r.map(px).join(' ') : px(n.r);
    if (n.t === 'Elli' && !isImg) el.style.borderRadius = '50%';
    if (n.text !== undefined) renderText(el, n);
    else if (n.f && !isImg) paintCss(el, n.f, n, false);
    const sh = [];
    if (n.s && n.text === undefined && !isImg) {
      const w = Array.isArray(n.sw) ? n.sw : [n.sw || 1, n.sw || 1, n.sw || 1, n.sw || 1];
      if (n.sd) { el.style.border = `${w[0]}px dashed ${n.s[0]}`; el.style.boxSizing = 'border-box'; }
      else if (n.sa === 'OUTSIDE') sh.push(`0 0 0 ${w[0]}px ${n.s[0]}`);
      else if (Array.isArray(n.sw)) { el.style.boxSizing = 'border-box'; el.style.borderStyle = 'solid'; el.style.borderColor = n.s[0]; el.style.borderWidth = w.map(px).join(' '); }
      else sh.push(`inset 0 0 0 ${w[0]}px ${n.s[0]}`);
    }
    if (n.fx) for (const e of n.fx) {
      const [type, a, c] = e.split(':');
      if (type === 'BB') el.style.backdropFilter = el.style.webkitBackdropFilter = `blur(${parseFloat(a) / 2}px)`;
      if (type === 'DS' || type === 'IS') { const [x, y, r, s] = a.split(','); sh.push(`${type === 'IS' ? 'inset ' : ''}${x}px ${y}px ${r}px ${s}px ${c}`); }
    }
    if (sh.length) {
      if (isImg) el.style.filter = sh.filter(s => !s.startsWith('inset')).map(s => `drop-shadow(${s.split(' ').slice(0, 3).join(' ')} ${s.split(' ').slice(4).join(' ')})`).join(' ');
      else el.style.boxShadow = sh.join(', ');
    }
    if (n.clip) el.style.overflow = 'hidden';
    if (n.scroll === 'HORIZONTAL') { el.style.overflowX = 'auto'; el.style.overflowY = 'hidden'; el.classList.add('hscroll'); }
    if (n.scroll === 'VERTICAL' && n.clip) { el.style.overflowY = 'auto'; el.style.overflowX = 'hidden'; el.classList.add('vscroll'); }
    if (n.scroll === 'BOTH' && n.clip) { el.style.overflow = 'auto'; el.classList.add('vscroll'); }
    if (n.hs) for (const h of n.hs) ctx.bind(el, h);
    if (n.c) for (const c of n.c) el.appendChild(renderNode(c, n.x, n.y, ctx));
    return el;
  }

  function maxBottom(n) {
    let b = n.y + n.h;
    if (n.c && !n.clip) for (const c of n.c) b = Math.max(b, maxBottom(c));
    return b;
  }

  // ---------- экран ----------
  function buildScreen(key) {
    const tree = SCREENS[key];
    const el = document.createElement('div');
    el.className = 'screen';
    el.dataset.key = key;
    if (META[key]) el.dataset.n = META[key].name;
    if (!tree) {
      el.classList.add('placeholder');
      el.innerHTML = '<div class="ph"><div class="ph-k">Экрана пока нет</div><div class="ph-t"></div><div class="ph-h">Нажмите, чтобы вернуться</div></div>';
      el.querySelector('.ph-t').textContent = key;
      el.addEventListener('click', () => app.back());
      return el;
    }
    if (tree.f) paintCss(el, tree.f, tree, false);
    const timers = [];
    const ctx = { bind: (node, h) => bindHotspot(node, h, timers) };
    const scroller = document.createElement('div');
    scroller.className = 'scroller' + (tree.scroll === 'VERTICAL' ? ' v' : '');
    const content = document.createElement('div');
    content.className = 'content';
    let bottom = META[key].h;
    const fixedLayer = document.createElement('div');
    fixedLayer.className = 'fixed';
    for (const c of tree.c || []) {
      if (c.fixed) { fixedLayer.appendChild(renderNode(c, 0, 0, ctx)); continue; }
      content.appendChild(renderNode(c, 0, 0, ctx));
      if (!c.clip) bottom = Math.max(bottom, maxBottom(c));
    }
    content.style.height = px(tree.scroll === 'VERTICAL' ? bottom : META[key].h);
    scroller.appendChild(content);
    el.appendChild(scroller);
    el.appendChild(fixedLayer);
    if (tree.hs) for (const h of tree.hs) {
      if (h.tr === 'timeout') timers.push({ el: null, h });
      else { el.classList.add('hot'); el.addEventListener('click', () => app.run(h.do, el)); }
    }
    el._timers = timers;
    return el;
  }

  function bindHotspot(el, h, timers) {
    if (h.tr === 'timeout') { timers.push({ el, h }); return; }
    el.classList.add('hot');
    el.addEventListener('click', ev => { ev.stopPropagation(); app.run(h.do, el); });
  }

  // ---------- навигация и состояние ----------
  const app = {
    stack: [], overlays: [], timers: [], stage: '1', device: null,

    resolve(k) {
      const st = FLOW.stages[this.stage] || {};
      if (k === '@main') return st.main;
      if (k === '@detail') return st.detail;
      if (k === '@history') { const h = st.history || {}; return h.pending || h.success || h.rejected || null; }
      if (k === '@promoDetail') return FLOW.promoDetail[this.stage];
      return k;
    },

    begin(start) {
      this.stage = start.stage;
      this.reset();
      const keys = start.stack.map(k => this.resolve(k)).filter(Boolean);
      keys.forEach((k, i) => { if (i < keys.length - 1) this.stack.push({ key: k, el: null }); });
      this.show(keys[keys.length - 1], 'none');
      this.startId = start.id;
      syncPanel();
    },

    reset() {
      this.clearTimers();
      this.overlays.forEach(o => o.remove()); this.overlays = [];
      this.device.querySelectorAll('.screen').forEach(s => s.remove());
      this.stack = [];
    },

    setStage(s, keepKind = true) {
      const cur = this.top();
      const kind = cur && this.kindOf(cur.key);
      this.stage = s;
      this.closeAllOverlays(true);
      if (keepKind && cur) {
        const target = this.resolve('@' + kind) || this.resolve('@main');
        // стек: главный банка → главный рефералки → текущий
        const base = ['00', this.resolve('@main')];
        this.reset();
        base.forEach(k => { if (k !== target) this.stack.push({ key: k, el: null }); });
        this.show(target, 'fade');
      }
      syncPanel();
    },

    kindOf(key) {
      for (const st of Object.values(FLOW.stages)) {
        if (st.main === key) return 'main';
        if (st.detail === key) return 'detail';
        if (st.history && Object.values(st.history).includes(key)) return 'history';
      }
      if (key === '00') return 'bank';
      return 'main';
    },

    nextStage(side) {
      const order = FLOW.stageOrder;
      if (this.stage === '3') return this.setStage(side === 'right' ? 'B' : 'A');
      const i = order.indexOf(this.stage);
      if (i < 0 || i >= order.length - 1) return toast('Это финал. Этап можно выбрать в панели');
      this.setStage(order[i + 1]);
    },

    top() { return this.stack[this.stack.length - 1]; },

    show(key, tr = 'push', opts = {}) {
      if (!key) return;
      const prev = this.top();
      const el = buildScreen(key);
      addModeratorZone(el);
      this.device.querySelector('.stage').appendChild(el);
      if (opts.keep && prev && prev.el) {
        const a = prev.el.querySelectorAll('.scroller, .vscroll'), b = el.querySelectorAll('.scroller, .vscroll');
        a.forEach((s, i) => { if (b[i]) b[i].scrollTop = s.scrollTop; });
      }
      this.closeAllOverlays(true);
      this.clearTimers();
      if (prev && prev.el) { const pel = prev.el; animate(pel, el, tr).then(() => pel.remove()); prev.el = null; }
      if (opts.replace && prev) this.stack[this.stack.length - 1] = { key, el };
      else this.stack.push({ key, el });
      this.armTimers(el);
      history.replaceState(null, '', '#' + key);
      syncPanel();
    },

    back() {
      if (this.overlays.length) return this.closeTop();
      if (this.stack.length < 2) return;
      const cur = this.stack.pop();
      const prev = this.top();
      this.clearTimers();
      const el = buildScreen(prev.key);
      addModeratorZone(el);
      this.device.querySelector('.stage').appendChild(el);
      if (prev.scroll) el.querySelectorAll('.scroller, .vscroll').forEach((s, i) => { if (prev.scroll[i]) s.scrollTop = prev.scroll[i]; });
      animate(cur.el, el, 'pushback').then(() => cur.el && cur.el.remove());
      prev.el = el;
      history.replaceState(null, '', '#' + prev.key);
      syncPanel();
    },

    openOverlay(key) {
      const layer = document.createElement('div');
      layer.className = 'overlay bottom dim';
      const sheet = buildScreen(key);
      sheet.classList.add('sheet');
      sheet.style.height = px(META[key] ? Math.min(META[key].h, H) : H);
      layer.appendChild(sheet);
      layer.addEventListener('click', e => { if (e.target === layer) this.closeTop(); });
      addGrabberDrag(sheet, layer);
      this.device.querySelector('.stage').appendChild(layer);
      void layer.offsetWidth; requestAnimationFrame(() => layer.classList.add('in'));
      this.overlays.push(layer);
      layer._key = key;
      this.armTimers(sheet, layer);
      syncPanel();
    },

    swapOverlay(key) {
      const top = this.overlays.pop();
      if (top) { top.classList.add('swap-out'); setTimeout(() => top.remove(), 200); }
      this.openOverlay(key);
      const nw = this.overlays[this.overlays.length - 1];
      nw.classList.add('instant', 'in');
    },

    closeTop() {
      const top = this.overlays.pop();
      if (!top) return;
      (top._timers || []).forEach(clearTimeout);
      top.classList.remove('in');
      setTimeout(() => top.remove(), 300);
      syncPanel();
    },

    closeAllOverlays(instant) {
      while (this.overlays.length) {
        const o = this.overlays.pop();
        (o._timers || []).forEach(clearTimeout);
        if (instant) o.remove(); else { o.classList.remove('in'); setTimeout(() => o.remove(), 300); }
      }
    },

    tab(name) {
      const st = FLOW.stages[this.stage] || {};
      const key = st.history && st.history[name];
      const cur = this.top();
      if (key && cur && key === cur.key) return;
      if (key) return this.show(key, 'none', { replace: true });
      toast('В этой вкладке пока ничего нет');
    },

    run(actions, srcEl) {
      for (const a of actions) {
        if (a.back) return this.back();
        if (a.close) return this.closeTop();
        if (a.hide) { if (srcEl) srcEl.classList.add('gone'); continue; }
        if (a.tab) return this.tab(a.tab);
        if (a.stage) return a.stage === 'next' ? this.nextStage() : this.setStage(a.stage);
        if (a.sheet) { const k = this.resolve(a.sheet); return k && SCREENS[k] ? this.openOverlay(k) : toast('Шторки пока нет'); }
        if (a.swap) { const k = this.resolve(a.swap); return k ? this.swapOverlay(k) : null; }
        if (a.go) {
          const k = this.resolve(a.go);
          if (!k) return toast('Экрана пока нет');
          // сохранить скролл текущего экрана для «назад»
          const cur = this.top();
          if (cur && cur.el && !a.keep) cur.scroll = [...cur.el.querySelectorAll('.scroller, .vscroll')].map(s => s.scrollTop);
          if (k === '00' || k === this.resolve('@main')) {
            // возврат на уже открытый экран стека — как «назад»
            const idx = this.stack.findIndex(s => s.key === k);
            if (idx >= 0 && idx === this.stack.length - 2 && !this.overlays.length) return this.back();
          }
          return this.show(k, a.tr || 'push', { keep: !!a.keep, replace: !!a.keep });
        }
      }
    },

    armTimers(el, layer) {
      for (const { el: node, h } of el._timers || []) {
        const t = setTimeout(() => {
          if (node) { for (const a of h.do) if (a.hide) node.classList.add('gone'); const rest = h.do.filter(a => !a.hide); if (rest.length) this.run(rest, node); }
          else this.run(h.do);
        }, (h.t || 0) * 1000 + 300);
        if (layer) (layer._timers = layer._timers || []).push(t); else this.timers.push(t);
      }
    },
    clearTimers() { this.timers.forEach(clearTimeout); this.timers = []; },
  };

  function animate(from, to, tr) {
    let cls = { push: 'push', pushback: 'push-back', fade: 'fade' }[tr] || 'instant';
    if (cls === 'instant') { to.classList.add('instant'); return Promise.resolve(); }
    to.classList.add(cls); from.classList.add(cls + '-from');
    return new Promise(res => {
      void to.offsetWidth;
      requestAnimationFrame(() => { to.classList.add('go'); from.classList.add('go'); });
      setTimeout(() => { to.classList.remove(cls, 'go'); res(); }, 380);
    });
  }

  // модератор: тап по статус-бару (9:41) — следующий этап; на этапе 3 левая половина → финал А, правая → финал Б
  function addModeratorZone(el) {
    const z = document.createElement('div');
    z.className = 'mod-zone';
    z.title = 'Модератор: следующий этап';
    z.addEventListener('click', ev => { ev.stopPropagation(); const r = z.getBoundingClientRect(); app.nextStage(ev.clientX - r.left > r.width / 2 ? 'right' : 'left'); });
    el.appendChild(z);
  }

  // свайп шторки вниз за верхнюю часть
  function addGrabberDrag(sheet, layer) {
    let y0 = null, dy = 0;
    sheet.addEventListener('pointerdown', e => { const r = sheet.getBoundingClientRect(); if ((e.clientY - r.top) / (r.height / sheet.offsetHeight) > 40) return; y0 = e.clientY; dy = 0; sheet.style.transition = 'none'; sheet.setPointerCapture(e.pointerId); });
    sheet.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
    const end = () => { if (y0 === null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = ''; if (dy > 80) app.closeTop(); };
    sheet.addEventListener('pointerup', end); sheet.addEventListener('pointercancel', end);
  }

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'proto-toast'; t.textContent = text;
    app.device.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 1800);
  }

  // ---------- панель модератора ----------
  function syncPanel() {
    document.querySelectorAll('[data-start]').forEach(b => b.classList.toggle('on', b.dataset.start === app.startId));
    document.querySelectorAll('[data-stage]').forEach(b => b.classList.toggle('on', b.dataset.stage === app.stage));
    const cur = app.top();
    const lbl = document.querySelector('.now');
    if (lbl) lbl.textContent = (cur ? (META[cur.key] ? META[cur.key].name : cur.key) : '') + (app.overlays.length ? ' + ' + (META[app.overlays[app.overlays.length - 1]._key] || {}).name : '');
  }

  function init() {
    app.device = document.querySelector('.device');
    const list = document.querySelector('.starts'), extra = document.querySelector('.starts-extra');
    for (const s of FLOW.starts) {
      const b = document.createElement('button');
      b.innerHTML = '<b></b><span></span>';
      b.querySelector('b').textContent = s.label; b.querySelector('span').textContent = s.hint || FLOW.stages[s.stage].label;
      b.dataset.start = s.id;
      b.addEventListener('click', () => { app.begin(s); document.body.classList.remove('menu-open'); });
      (s.extra ? extra : list).appendChild(b);
    }
    const stg = document.querySelector('.stages');
    for (const [id, st] of Object.entries(FLOW.stages)) {
      const b = document.createElement('button');
      b.textContent = { A: 'А', B: 'Б' }[id] || id; b.title = st.label; b.dataset.stage = id;
      b.addEventListener('click', () => app.setStage(id));
      stg.appendChild(b);
    }
    document.querySelector('.menu-toggle').addEventListener('click', () => document.body.classList.toggle('menu-open'));
    document.querySelector('.hints').addEventListener('change', e => document.body.classList.toggle('show-hot', e.target.checked));
    app.device.addEventListener('click', e => {
      if (e.target.closest('.hot') || e.target.closest('.placeholder') || e.target.closest('.mod-zone')) return;
      document.body.classList.add('flash'); setTimeout(() => document.body.classList.remove('flash'), 400);
    });
    const fit = () => {
      const phone = window.innerWidth < 500;
      const s = phone ? Math.min(window.innerWidth / W, window.innerHeight / H) : Math.min(1, (window.innerHeight - 24) / H, (window.innerWidth - (window.innerWidth > 900 ? 340 : 0) - 24) / W);
      document.documentElement.style.setProperty('--scale', s);
      document.body.classList.toggle('phone', phone);
    };
    window.addEventListener('resize', fit); fit();
    const q = new URLSearchParams(location.search);
    const start = FLOW.starts.find(s => s.id === q.get('t') || s.id === 'z' + q.get('t')) || FLOW.starts[0];
    app.begin(start);
    if (q.get('stage') && FLOW.stages[q.get('stage')]) app.setStage(q.get('stage'));
  }

  window.ASSET = window.ASSET || (f => 'assets/' + f);
  window.app = app;
  document.addEventListener('DOMContentLoaded', init);
})();
