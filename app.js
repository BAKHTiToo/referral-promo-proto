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
    const free = n.ar && n.ta === 'C';   // однострочный по центру (авто-ширина): системный шрифт шире — расходится в обе стороны, без обрезки
    if (free) el.classList.add('free');
    if (n.tt && !free) { inner.style.display = '-webkit-box'; inner.style.webkitLineClamp = n.tt; inner.style.webkitBoxOrient = 'vertical'; inner.style.overflow = 'hidden'; if (n.tt === 1) el.classList.add('ell'); }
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
    if (n.clip && !(n.c && n.c.length === 1 && n.c[0].text !== undefined && n.c[0].ar && n.c[0].ta === 'C')) el.style.overflow = 'hidden';
    if (n.scroll === 'HORIZONTAL') { el.style.overflowX = 'auto'; el.style.overflowY = 'hidden'; el.classList.add('hscroll'); }
    if (n.scroll === 'VERTICAL' && n.clip) { el.style.overflowY = 'auto'; el.style.overflowX = 'hidden'; el.classList.add('vscroll'); }
    if (n.scroll === 'BOTH' && n.clip) { el.style.overflow = 'auto'; el.classList.add('vscroll'); }
    if (n.hs) for (const h of n.hs) ctx.bind(el, h);
    if (n.c) for (const c of n.c) el.appendChild(renderNode(c, n.x, n.y, ctx));
    if (n.scroll === 'VERTICAL' && n.clip && n.c && n.c.length && n.y + n.h > 760) {
      // нижний отступ под home indicator: последний блок («Подробнее») не уходит под полоску
      const sp = document.createElement('div');
      sp.className = 'n vpad';
      sp.style.left = '0'; sp.style.width = '1px'; sp.style.height = px(34);
      sp.style.top = px(Math.max(...n.c.map(c => c.y + c.h)) - n.y);
      el.appendChild(sp);
    }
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
    const FH = META[key].h;
    if (tree.sbh) el.style.setProperty('--sb', px(tree.sbh));
    el._topc = tree.topc;
    const scroller = document.createElement('div');
    scroller.className = 'scroller v';   // корневой скролл всегда: на телефоне экран бывает ниже 812
    const content = document.createElement('div');
    content.className = 'content';
    let bottom = FH, fills = 0, bottomRest = 0;
    const fixedLayer = document.createElement('div');
    fixedLayer.className = 'fixed';
    for (const c of tree.c || []) {
      const node = renderNode(c, 0, 0, ctx);
      if (c.fixed) {
        // нижние закреплённые (таббар, индикатор «домой», кнопка внизу, оверлей во весь кадр) — прижаты к низу окна
        if (c.y + c.h / 2 > FH / 2 || c.h >= 700) { node.style.top = 'auto'; node.style.bottom = px(FH - (c.y + c.h)); }
        fixedLayer.appendChild(node); continue;
      }
      // вложенный вертикальный скролл до низа кадра (VerticalListWrapper SuperApp): высота = по окну
      if (FH <= 813 && c.clip && (c.scroll === 'VERTICAL' || c.scroll === 'BOTH') && c.y + c.h >= FH - 40 && c.h > 200) {
        node.style.height = `calc(var(--hv, 812px) + var(--sbx, 0px) - ${px(c.y)})`;
        fills++;
      } else bottomRest = Math.max(bottomRest, c.clip ? c.y + c.h : maxBottom(c));
      content.appendChild(node);
      if (!c.clip) bottom = Math.max(bottom, maxBottom(c));
    }
    if (fills) content.style.height = `max(calc(var(--hv, 812px) + var(--sbx, 0px)), ${px(bottomRest)})`;
    else content.style.height = `max(calc(var(--hv, 812px) + var(--sbx, 0px)), ${px(tree.scroll === 'VERTICAL' ? bottom : FH)})`;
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

    resolve(k) { const r = this._resolve(k); return (this.over && r && this.over[r]) || r; },
    _resolve(k) {
      const st = FLOW.stages[this.stage] || {};
      if (k === '@main') return st.main;
      if (k === '@detail') return st.detail;
      if (k === '@history') { const h = st.history || {}; return h[st.historyDefault] || h.pending || h.success || h.rejected || null; }
      if (k && k.startsWith('@hist:')) { const h = st.history || {}; return h[k.slice(6)] || h[st.historyDefault] || null; }
      if (k === '@promoDetail') return FLOW.promoDetail[this.stage];
      if (k && k[0] === '@' && FLOW[k.slice(1)] && typeof FLOW[k.slice(1)] === 'object') return FLOW[k.slice(1)][this.stage] || null;
      return k;
    },

    begin(start) {
      this.stage = start.stage; this.over = null;
      this.reset();
      const keys = start.stack.map(k => this.resolve(k)).filter(Boolean);
      this.startId = start.id;
      keys.forEach((k, i) => { if (i < keys.length - 1) this.stack.push({ key: k, el: null }); });
      this.show(keys[keys.length - 1], 'none');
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
      this._prevStage = this.stage;
      this.stage = s; this.over = null;
      this.closeAllOverlays(true);
      if (keepKind && cur) {
        let target = kind === 'bank' ? '00' : (this.resolve('@' + kind) || this.resolve('@main'));
        if (kind === 'history') { const prevSt = FLOW.stages[this._prevStage] || {}; const tab = Object.keys(prevSt.history || {}).find(t => prevSt.history[t] === cur.key); const h = (FLOW.stages[s] || {}).history || {}; if (tab && h[tab]) target = h[tab]; }
        // стек: главный банка → главный рефералки → текущий
        const base = target === '00' ? [] : ['00', this.resolve('@main')];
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
      const pm = (FLOW.promote || {})[key];
      if (pm) { this.over = Object.assign(this.over || {}, pm); this.stack.forEach((s, i) => { if (i < this.stack.length - 1 && pm[s.key]) s.key = pm[s.key]; }); this.stack = this.stack.filter((s, i, a) => i === a.length - 1 || s.key !== a[i + 1].key); }   // из дублей остаётся верхний (у него живой элемент)
      this.armTimers(el);
      syncUrl(key);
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
      if (cur.el) animate(cur.el, el, 'pushback').then(() => cur.el && cur.el.remove()); else el.classList.add('instant');
      prev.el = el;
      if (prev.reopen) {
        // пришли из шторки — шторка остаётся раскрытой, как была
        const ks = prev.reopen; prev.reopen = null;
        ks.forEach(k => { if (!SCREENS[k]) return; this.openOverlay(k); this.overlays[this.overlays.length - 1].classList.add('instant', 'in'); });
      }
      syncUrl(prev.key);
      syncPanel();
    },

    openOverlay(key) {
      const layer = document.createElement('div');
      layer.className = 'overlay bottom dim';
      const sheet = buildScreen(key);
      sheet.classList.add('sheet');
      const hvNow = app.hv || H;
      const mh = META[key] ? META[key].h : H;
      const GAP = 44;   // над высокой шторкой остаётся полоса затемнения: тап мимо закрывает
      const shH = Math.min(mh, hvNow - GAP);
      sheet.style.height = px(shH); sheet.style.setProperty('--hv', px(shH));
      if (mh > hvNow - GAP) sheet.classList.add('tall');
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
      // 18.12: своего текста не показываем — у вкладки без кадра просто ничего не происходит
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
          if (cur && !a.keep) cur.reopen = this.overlays.length ? this.overlays.map(o => o._key) : null;
          {
            // возврат на экран, который уже есть в стеке, — как «назад» до него (18.12: без петель 08 → история → 08 → история)
            const idx = this.stack.findIndex(s => s.key === k);
            if (idx >= 0 && idx < this.stack.length - 1 && !this.overlays.length && !a.keep) {
              const topS = this.stack.pop(); this.stack.splice(idx + 1); this.stack.push(topS);
              return this.back();
            }
          }
          return this.show(k, a.tr || 'push', { keep: !!a.keep, replace: !!a.keep || this._timer });   // 18.12: переход по таймеру (загрузка → результат) не копит экраны в стеке
        }
      }
    },

    armTimers(el, layer) {
      for (const { el: node, h } of el._timers || []) {
        const t = setTimeout(() => {
          if (node) { for (const a of h.do) if (a.hide) node.classList.add('gone'); const rest = h.do.filter(a => !a.hide); if (rest.length) { this._timer = true; try { this.run(rest, node); } finally { this._timer = false; } } }
          else { this._timer = true; try { this.run(h.do); } finally { this._timer = false; } }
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
    return;   // 18.12: смена этапа тапом по 9:41 убрана — путала респондентов (этап — только ссылкой &stage=)
    const z = document.createElement('div');
    z.className = 'mod-zone';
    z.title = 'Модератор: следующий этап';
    z.addEventListener('click', ev => { ev.stopPropagation(); const r = z.getBoundingClientRect(); app.nextStage(ev.clientX - r.left > r.width / 2 ? 'right' : 'left'); });
    el.appendChild(z);
  }

  // свайп шторки вниз за верхнюю часть
  function addGrabberDrag(sheet, layer) {
    const g = document.createElement('div');
    g.className = 'grab';
    sheet.appendChild(g);
    let y0 = null, dy = 0, x0 = 0;
    g.addEventListener('pointerdown', e => { y0 = e.clientY; x0 = e.clientX; dy = 0; sheet.style.transition = 'none'; g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sheet.style.transform = `translateY(${dy}px)`; });
    const end = e => {
      if (y0 === null) return; y0 = null; sheet.style.transition = ''; sheet.style.transform = '';
      if (dy > 60) return app.closeTop();
      if (e.type === 'pointerup' && dy < 6) {   // тап по крестику или кнопке под зоной
        g.style.pointerEvents = 'none';
        const under = document.elementFromPoint(x0, e.clientY);
        g.style.pointerEvents = '';
        if (under && under !== g) under.click();
      }
    };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    g.addEventListener('click', e => e.stopPropagation());
  }

  function toast(text) {
    const t = document.createElement('div');
    t.className = 'proto-toast'; t.textContent = text;
    app.device.appendChild(t);
    requestAnimationFrame(() => t.classList.add('in'));
    setTimeout(() => { t.classList.remove('in'); setTimeout(() => t.remove(), 300); }, 1800);
  }

  function syncUrl(key) {
    const q = new URLSearchParams(location.search);
    const sid = app.startId || 'z1';
    q.set('t', /^z\d$/.test(sid) ? sid.slice(1) : sid);
    const st = FLOW.starts.find(s => s.id === sid);
    if (st && st.stage !== app.stage) q.set('stage', app.stage); else q.delete('stage');
    try { history.replaceState(history.state, '', '?' + q.toString() + '#' + (key || (app.top() || {}).key || '')); } catch (e) { /* file:// */ }
  }

  // ---------- панель модератора ----------
  const STAGE_NAME = { A: 'А', B: 'Б' };
  const taskLabel = id => { const m = /^z(\d)$/.exec(id || ''); return m ? 'Задание ' + m[1] : 'Показ'; };
  function syncPanel() {
    const b = document.body;
    document.querySelectorAll('[data-start]').forEach(x => x.classList.toggle('on', x.dataset.start === app.startId));
    document.querySelectorAll('[data-stage]').forEach(x => x.classList.toggle('on', x.dataset.stage === app.stage));
    const cur = app.top();
    const name = (cur ? (META[cur.key] ? META[cur.key].name : cur.key) : '') + (app.overlays.length ? ' + ' + ((META[app.overlays[app.overlays.length - 1]._key] || {}).name || '') : '');
    document.querySelectorAll('.now').forEach(l => l.textContent = name);
    const t = document.querySelector('.pbar-task'); if (t) t.textContent = taskLabel(app.startId);
    const r = document.querySelector('.pbar-r'); if (r) r.textContent = '';
    const sn = document.querySelector('.m-stage-name'); if (sn) sn.textContent = (FLOW.stages[app.stage] || {}).label || '';
    b.classList.toggle('stage3', app.stage === '3');
    // цвет верха: системная полоска браузера сливается с шапкой экрана
    const topc = b.classList.contains('phone') && !b.classList.contains('clean') ? '#000000' : ((cur && cur.el && cur.el._topc) || '#000000');
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = topc;
    if (b.classList.contains('phone')) b.style.background = topc;
  }

  // след тапов для модератора: первый тап задания и последние 10
  const trace = { first: null, list: [] };
  function logTap(e) {
    if (e.target.closest('.grab')) return;
    const hot = e.target.closest('.hot');
    const cur = app.top();
    const scr = app.overlays.length ? (META[app.overlays[app.overlays.length - 1]._key] || {}).name : (cur && META[cur.key] ? META[cur.key].name : '');
    const nm = hot ? (hot.dataset.n || '') : (e.target.dataset && e.target.dataset.n) || '';
    const txt = (hot || e.target).textContent.replace(/\s+/g, ' ').trim().slice(0, 28);
    const rec = { hit: !!hot, s: (scr || '').replace(/^Шторка · /, 'шт. ').slice(0, 26), n: txt || nm };
    if (!trace.first) trace.first = rec;
    trace.list.push(rec); if (trace.list.length > 10) trace.list.shift();
    renderTrace();
  }
  function renderTrace() {
    const row = (r, cls) => { const d = document.createElement('div'); d.className = (r.hit ? '' : 'miss ') + (cls || ''); d.textContent = (r.hit ? '✓ ' : '✗ мимо · ') + r.s + ' → ' + r.n; return d; };
    document.querySelectorAll('.trace').forEach(box => {
      box.textContent = '';
      if (!trace.first) { box.textContent = 'пока нет'; return; }
      const f = row(trace.first, 'first'); f.textContent = 'Первый: ' + f.textContent; box.appendChild(f);
      trace.list.slice().reverse().forEach(r => box.appendChild(row(r)));
    });
  }

  // лист модератора (телефон)
  function openSheet() { document.body.classList.add('msheet-open'); syncPanel(); }
  function closeSheet() { const s = document.querySelector('.msheet'); s.style.transform = ''; document.body.classList.remove('msheet-open'); }
  function setMod(open) { document.body.classList.toggle('mod-open', open); try { sessionStorage.setItem('protoMod', open ? '1' : '0'); } catch (e) { } }

  function init() {
    app.device = document.querySelector('.device');
    const q = new URLSearchParams(location.search);
    const body = document.body;
    if (q.get('ui') === '0') body.classList.add('clean');
    if (q.get('hints') === '1') body.classList.add('hints-on');
    if (q.get('mod') !== '1') body.classList.add('no-mod');   // 18.12: блок «Для модератора» на телефоне — только по ссылке &mod=1
    const begin = s => { trace.first = null; trace.list = []; renderTrace(); app.begin(s); body.classList.remove('menu-open'); };

    // десктоп: панель слева
    const list = document.querySelector('.starts');
    const mTasks = document.querySelector('.m-tasks');
    for (const s of FLOW.starts.filter(x => !x.extra)) {   // 18.12: в интерфейсе только три задания
      const b = document.createElement('button');
      b.innerHTML = '<b></b><span></span>';
      b.querySelector('b').textContent = taskLabel(s.id); b.querySelector('span').remove();   // 18.12: без подписей сценария — их видит респондент
      b.dataset.start = s.id;
      b.addEventListener('click', () => begin(s));
      list.appendChild(b);
      // телефон: задания без подписей сценария; доп. старты — только в «Для модератора»
      const m = document.createElement('button'); m.type = 'button'; m.dataset.start = s.id;
      m.textContent = taskLabel(s.id);
      m.addEventListener('click', () => { begin(s); closeSheet(); });
      mTasks.appendChild(m);
    }
    document.querySelector('.menu-toggle').addEventListener('click', () => body.classList.toggle('menu-open'));
    const syncOpts = () => { document.querySelectorAll('.opt-hot').forEach(x => x.checked = body.classList.contains('show-hot')); document.querySelectorAll('.opt-hints').forEach(x => x.checked = body.classList.contains('hints-on')); };
    document.querySelectorAll('.opt-hot').forEach(x => x.addEventListener('change', e => { body.classList.toggle('show-hot', e.target.checked); syncOpts(); }));
    document.querySelectorAll('.opt-hints').forEach(x => x.addEventListener('change', e => { body.classList.toggle('hints-on', e.target.checked); syncOpts(); }));
    syncOpts();

    // полоска и лист
    document.querySelector('.pbar-pill').addEventListener('click', openSheet);
    document.querySelector('.msheet-dim').addEventListener('click', closeSheet);
    document.querySelector('.msheet-x').addEventListener('click', closeSheet);
    document.querySelector('.m-restart').addEventListener('click', () => { const s = FLOW.starts.find(x => x.id === app.startId) || FLOW.starts[0]; begin(s); closeSheet(); });
    let modOpen = q.get('mod') === '1'; try { if (sessionStorage.getItem('protoMod') === '1') modOpen = true; } catch (e) { }
    setMod(modOpen);
    document.querySelector('.m-mod-toggle').addEventListener('click', () => setMod(!body.classList.contains('mod-open')));
    document.querySelector('.m-copy').addEventListener('click', e => {
      const url = location.href.split('#')[0];
      const done = () => { e.target.textContent = 'Ссылка скопирована'; setTimeout(() => e.target.textContent = 'Скопировать ссылку на это состояние', 1500); };
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, () => prompt('Ссылка', url)); else prompt('Ссылка', url);
    });
    // свайп листа вниз за верх
    (() => {
      const sh = document.querySelector('.msheet'); let y0 = null, dy = 0;
      for (const h of [sh.querySelector('.msheet-grab'), sh.querySelector('.msheet-head')]) {
        h.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; y0 = e.clientY; dy = 0; sh.style.transition = 'none'; h.setPointerCapture(e.pointerId); });
        h.addEventListener('pointermove', e => { if (y0 === null) return; dy = Math.max(0, e.clientY - y0); sh.style.transform = `translateY(${dy}px)`; });
        const end = () => { if (y0 === null) return; y0 = null; sh.style.transition = ''; if (dy > 60) closeSheet(); else sh.style.transform = ''; };
        h.addEventListener('pointerup', end); h.addEventListener('pointercancel', end);
      }
    })();
    // без полоски (?ui=0): лист — долгое касание двумя пальцами 0,7 с
    (() => {
      let t = null, p0 = null;
      document.addEventListener('touchstart', e => {
        if (e.touches.length !== 2) { clearTimeout(t); t = null; return; }
        p0 = [...e.touches].map(x => [x.clientX, x.clientY]);
        t = setTimeout(() => { t = null; openSheet(); }, 700);
      }, { passive: true });
      document.addEventListener('touchmove', e => {
        if (!t || !p0) return;
        if ([...e.touches].some((x, i) => p0[i] && Math.hypot(x.clientX - p0[i][0], x.clientY - p0[i][1]) > 10)) { clearTimeout(t); t = null; }
      }, { passive: true });
      document.addEventListener('touchend', () => { clearTimeout(t); t = null; }, { passive: true });
    })();
    document.addEventListener('gesturestart', e => e.preventDefault());
    document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });

    // тап мимо: подсветка зон только с подсказками (?hints=1 или тумблер)
    app.device.addEventListener('click', e => {
      logTap(e);
      if (!body.classList.contains('hints-on')) return;
      if (e.target.closest('.hot') || e.target.closest('.placeholder') || e.target.closest('.mod-zone')) return;
      body.classList.add('flash'); setTimeout(() => body.classList.remove('flash'), 400);
    }, true);

    // десктоп: клавиши 1/2/3 — задания, H — зоны
    document.addEventListener('keydown', e => {
      if (e.target.closest && e.target.closest('input, textarea')) return;
      const z = FLOW.starts.find(s => s.id === 'z' + e.key);
      if (z) return begin(z);
      if (e.key === 'h' || e.key === 'H' || e.key === 'р' || e.key === 'Р') { body.classList.toggle('show-hot'); syncOpts(); }
      if (e.key === 'Escape') { if (body.classList.contains('msheet-open')) closeSheet(); else app.back(); }
    });

    // размер: на телефоне — по ширине окна, высота — сколько влезло; на десктопе — телефон в рамке по центру
    const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
    const fit = () => {
      const vv = window.visualViewport;
      const vw = Math.round(vv ? vv.width : innerWidth), vh = Math.round(vv ? vv.height : innerHeight);
      const coarse = matchMedia('(pointer: coarse)').matches;
      const land = coarse && vw > vh && vh < 500;
      const phone = !land && vw < 600 && vh >= vw;
      body.classList.toggle('landscape', land);
      body.classList.toggle('phone', phone);
      body.classList.toggle('standalone', standalone);
      const root = document.documentElement;
      if (phone) {
        body.classList.add('cut-sb');
        const pb = document.querySelector('.pbar');
        const bar = body.classList.contains('clean') ? (standalone ? 0 : 0) : (pb.offsetHeight || 32);
        let sc = vw / W, hv = (vh - bar) / sc, dx = 0;
        if (hv < 480) { sc = Math.min(vw / W, (vh - bar) / H); hv = H; dx = (vw - W * sc) / 2; }   // совсем низкое окно: вписать целиком
        app.hv = hv;
        root.style.setProperty('--scale', sc);
        root.style.setProperty('--hv', px(hv));
        root.style.setProperty('--bar', bar + 'px');
        root.style.setProperty('--dx', px(dx));
      } else {
        body.classList.remove('cut-sb');
        app.hv = H;
        root.style.setProperty('--hv', H + 'px');
        const s = Math.min(1, (vh - 32) / H, (vw - (vw > 900 ? 340 : 0) - 32) / W);
        root.style.setProperty('--scale', s);
      }
      // открытые шторки — под новую высоту
      app.overlays.forEach(o => { const k = o._key, sh = o.querySelector('.sheet'); if (!sh || !META[k]) return; const mh = META[k].h; const h = Math.min(mh, app.hv - 44); sh.style.height = px(h); sh.style.setProperty('--hv', px(h)); });
      const modz = app.device.querySelectorAll('.mod-zone'); if (phone) modz.forEach(z => z.remove());
      syncPanel();
    };
    // обёртки страницы не прокручиваются (scrollIntoView, фокус): иначе телефон в рамке «уезжает» вверх
    for (const el of [document.querySelector('.main'), document.querySelector('.layout'), document.body, document.documentElement]) el.addEventListener('scroll', () => { if (el.scrollTop || el.scrollLeft) { el.scrollTop = 0; el.scrollLeft = 0; } }, { passive: true });
    window.addEventListener('scroll', () => { if (scrollY || scrollX) scrollTo(0, 0); }, { passive: true });
    // вертикальные списки не уезжают вбок (контент шире экрана из-за каруселей; тап/фокус прокручивал их по X)
    document.addEventListener('scroll', e => { const t = e.target; if (t && t.classList && (t.classList.contains('vscroll') || t.classList.contains('scroller')) && t.scrollLeft && getComputedStyle(t).overflowX === 'hidden') t.scrollLeft = 0; }, { capture: true, passive: true });
    window.addEventListener('resize', fit);
    window.addEventListener('orientationchange', () => setTimeout(fit, 200));
    if (window.visualViewport) visualViewport.addEventListener('resize', fit);
    document.addEventListener('fullscreenchange', () => setTimeout(fit, 100));
    fit();

    // старт: ?t=1|2|3 (или id старта), &stage=
    const start = FLOW.starts.find(s => s.id === q.get('t') || s.id === 'z' + q.get('t')) || FLOW.starts[0];
    app.begin(start);
    if (q.get('stage') && FLOW.stages[q.get('stage')] && q.get('stage') !== start.stage) app.setStage(q.get('stage'));
    renderTrace();

    // системный «назад» (свайп от края в Safari, кнопка Android) = шаг назад в прототипе
    // запись-сторож кладём по жесту пользователя (Chrome пропускает записи без жеста); после «назад» — сразу (Safari) и ещё раз по следующему тапу
    let armed = false;
    const push = () => { try { history.pushState({ g: 1 }, '', location.href); } catch (e) { } };
    const guard = () => { if (armed) return; push(); armed = true; };
    document.addEventListener('click', guard, true);
    document.addEventListener('pointerup', guard, true);
    window.addEventListener('popstate', () => {
      if (body.classList.contains('msheet-open')) closeSheet(); else app.back();
      setTimeout(push, 0); armed = false;
    });

    // обложка «Начать»: на телефоне при первом открытии в сессии
    let seen = false; try { seen = sessionStorage.getItem('protoCover') === '1'; } catch (e) { }
    if (body.classList.contains('phone') && q.get('cover') !== '0' && !seen) {
      body.classList.add('cover-on');
      document.querySelector('.cover-k').textContent = taskLabel(app.startId);
      document.querySelector('.cover-go').addEventListener('click', async () => {
        body.classList.remove('cover-on');
        try { sessionStorage.setItem('protoCover', '1'); } catch (e) { }
        const ua = navigator.userAgent;
        if (/Android/i.test(ua) && document.documentElement.requestFullscreen) {
          try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch (e) { }
          try { await screen.orientation.lock('portrait'); } catch (e) { }
        }
        try { if (navigator.wakeLock) navigator.wakeLock.request('screen'); } catch (e) { }
        setTimeout(fit, 150);
      });
    }
  }

  window.ASSET = window.ASSET || (f => 'assets/' + f);
  window.app = app;
  document.addEventListener('DOMContentLoaded', init);
})();
