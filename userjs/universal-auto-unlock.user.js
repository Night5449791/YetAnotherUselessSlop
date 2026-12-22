// ==UserScript==
// @name         Universal Auto Unlock
// @namespace    https://github.com/Night5449791/YetAnotherSlop
// @version      2.4.0
// @description  自动或拟人化完成受支持的解锁页（Rekonise、Linkvertise、LootLabs、Work.ink 等）。mode 为 'manual' 时像真人一样通过页面按钮逐步操作（不调用接口）；'auto' 为接口自动模式。
// @match        https://rekonise.com/*
// @match        https://www.rekonise.com/*
// @match        https://linkvertise.com/*
// @match        https://www.linkvertise.com/*
// @match        *://work.ink/*
// @match        *://*.work.ink/*
// @match        *://lootlabs.gg/*
// @match        *://*.lootlabs.gg/*
// @match        *://loot-link.com/*
// @match        *://*.loot-link.com/*
// @match        *://loot-links.com/*
// @match        *://*.loot-links.com/*
// @match        *://lootlinks.co/*
// @match        *://*.lootlinks.co/*
// @match        *://lootlink.com/*
// @match        *://*.lootlink.com/*
// @match        *://lootdest.org/*
// @match        *://*.lootdest.org/*
// @match        *://lootdest.com/*
// @match        *://*.lootdest.com/*
// @match        *://loot-labs.com/*
// @match        *://*.loot-labs.com/*
// @match        *://cuty.io/*
// @match        *://*.cuty.io/*
// @match        *://cety.app/*
// @match        *://*.cety.app/*
// @match        *://cuttty.com/*
// @match        *://*.cuttty.com/*
// @match        *://lockr.so/*
// @match        *://*.lockr.so/*
// @match        *://lockr.net/*
// @match        *://*.lockr.net/*
// @match        *://lockr.to/*
// @match        *://*.lockr.to/*
// @match        *://link-unlock.com/*
// @match        *://*.link-unlock.com/*
// @run-at       document-idle
// @grant        GM_openInTab
// @grant        unsafeWindow
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  const Config = {
    // ===== 解锁模式 =====
    // 'manual': 像真人一样滚动、移动鼠标、带随机延迟点击页面按钮（不调用解锁接口，规避检测）
    // 'auto':   直接调用接口/远程服务自动完成
    mode: 'manual',

    // ===== Linkvertise（仅 auto 模式） =====
    linkvertise: {
      useLocal: true,          // true: 本地 GraphQL 直连；false: 交给远程解锁
      maxSteps: 24,            // 最多处理的任务步数
      retries: 2,              // 本地失败后的重试次数
    },

    // ===== 远程解锁服务（仅 auto 模式：LootLabs / Work.ink 等，也作为 Linkvertise 后备） =====
    remote: {
      enabled: true,
      endpoint: 'https://trw.lat/api/bypass',
      origin: 'Userscript',
      mode: 'stream',
      waitSeconds: 5,          // 请求前等待秒数，避免请求过快被检测
      secureMode: false,        // true 时固定等待 15 秒（同 F.E.A.R SecureMode）
      retries: 0,              // 失败重试次数，0 表示只尝试一次
      fallbackOnLocalError: true, // Linkvertise 本地失败后自动切换远程
    },

    // ===== Rekonise 页面点击 =====
    rekonise: {
      settleMs: 700,           // 页面稳定后再开始点击
      clickCooldownMs: 600,    // 两次点击最小间隔
      unlockTimeoutMs: 8000,   // 等待解锁结果的超时
      maxUnlockAttempts: 2,    // 解锁按钮最多点击次数
    },

    // ===== 通用界面 / 行为 =====
    ui: {
      tickMs: 400,             // 状态轮询间隔
      showPanel: true,         // 显示右下角状态面板
      autoOpen: true,          // 解锁后自动在新标签页打开结果
      human: {                 // manual 模式的拟人节奏
        minDelayMs: 700,       // 点击前最短等待
        maxDelayMs: 1800,      // 点击前最长等待
        hoverMs: 250,          // 悬停多久后按下
      },
    },

    debug: false,              // true 时在控制台输出调试信息
  };

  function isManualMode() {
    return String(Config.mode || '').toLowerCase() === 'manual';
  }

  function cfgNumber(value, fallback, min) {
    const n = Number(value);
    return Number.isFinite(n) && n >= min ? n : fallback;
  }

  function debugLog() {
    if (!Config.debug) return;
    try { console.log.apply(console, ['[Universal Auto Unlock]'].concat(Array.prototype.slice.call(arguments))); } catch (e) { /* ignore */ }
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function randomBetween(min, max) {
    const lo = cfgNumber(min, 0, 0);
    const hi = Math.max(lo, cfgNumber(max, lo, 0));
    return lo + Math.random() * (hi - lo);
  }

  const humanCursor = { x: 0, y: 0, ready: false };

  // manual 模式：滚动到可见区域、移动鼠标、悬停、按下/松开，再触发点击。
  async function humanClick(el) {
    const doc = el.ownerDocument || document;
    const win = doc.defaultView || window;
    const human = Config.ui.human || {};
    try { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); }
    catch (e) { try { el.scrollIntoView(); } catch (e2) { /* ignore */ } }

    await sleep(randomBetween(human.minDelayMs, human.maxDelayMs));

    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width * (0.35 + Math.random() * 0.3);
    const y = rect.top + rect.height * (0.35 + Math.random() * 0.3);
    if (!humanCursor.ready) {
      humanCursor.x = (win.innerWidth || 1024) * (0.2 + Math.random() * 0.6);
      humanCursor.y = (win.innerHeight || 768) * (0.2 + Math.random() * 0.6);
      humanCursor.ready = true;
    }

    const MouseEvt = win.MouseEvent || MouseEvent;
    const steps = 6;
    for (let i = 1; i <= steps; i++) {
      const px = humanCursor.x + (x - humanCursor.x) * (i / steps) + (Math.random() - 0.5) * 4;
      const py = humanCursor.y + (y - humanCursor.y) * (i / steps) + (Math.random() - 0.5) * 4;
      try { doc.dispatchEvent(new MouseEvt('mousemove', { bubbles: true, clientX: px, clientY: py })); } catch (e) { /* ignore */ }
      await sleep(randomBetween(18, 55));
    }
    humanCursor.x = x;
    humanCursor.y = y;

    const eventOpts = { bubbles: true, cancelable: true, view: win, clientX: x, clientY: y, button: 0 };
    try { el.dispatchEvent(new MouseEvt('mouseover', eventOpts)); } catch (e) { /* ignore */ }
    try { el.dispatchEvent(new MouseEvt('mouseenter', eventOpts)); } catch (e) { /* ignore */ }
    try { if (typeof el.focus === 'function') el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }

    const hoverMs = cfgNumber(human.hoverMs, 250, 0);
    await sleep(randomBetween(hoverMs, hoverMs + 350));

    try { el.dispatchEvent(new MouseEvt('mousedown', eventOpts)); } catch (e) { /* ignore */ }
    await sleep(randomBetween(45, 130));
    try { el.dispatchEvent(new MouseEvt('mouseup', eventOpts)); } catch (e) { /* ignore */ }
    try { el.click(); } catch (e) { /* ignore */ }
    await sleep(randomBetween(250, 700));
  }

  function clickElement(el) {
    if (!el) return;
    if (!isManualMode()) {
      el.click();
      return;
    }
    return humanClick(el);
  }

  const OPEN_EVENT = 'universal-auto-unlock:open';
  const TICK_MS = cfgNumber(Config.ui.tickMs, 400, 100);
  const SETTLE_MS = cfgNumber(Config.rekonise.settleMs, 700, 0);
  const CLICK_COOLDOWN_MS = cfgNumber(Config.rekonise.clickCooldownMs, 600, 0);
  const UNLOCK_TIMEOUT_MS = cfgNumber(Config.rekonise.unlockTimeoutMs, 8000, 500);
  const MAX_UNLOCK_ATTEMPTS = Math.max(1, Math.floor(cfgNumber(Config.rekonise.maxUnlockAttempts, 2, 1)));

  const pageWin = typeof unsafeWindow !== 'undefined' && unsafeWindow ? unsafeWindow : window;

  const state = {
    active: false,
    providerId: null,
    providerLabel: '',
    startedAt: 0,
    status: '',
    steps: [],
    doneCount: 0,
    total: 0,
    result: null,
    links: [],
    lastClickAt: 0,
    busy: false,
    unlockClicks: 0,
    unlockClickedAt: 0,
    unlockInFlight: false,
    unlockRetryAt: 0,
    unlockDone: false,
    panel: null,
    panelDismissed: false,
    lastRenderKey: '',
  };

  // ---------- 新标签页打开与 window.open 接管 ----------

  function openTab(url, active) {
    if (Config.ui.autoOpen === false) return;
    try {
      if (typeof GM_openInTab === 'function') {
        GM_openInTab(url, { active: !!active, insert: true });
        return;
      }
    } catch (e) { /* fall through */ }
    try {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (e) { /* ignore */ }
  }

  // 在页面上下文中执行：合成点击触发的 window.open 会被弹窗拦截，这里转交给 GM_openInTab。
  function pageHook() {
    if (window.__universalUnlockHooked) return;
    var nativeOpen = window.open;
    window.__universalUnlockHooked = true;
    window.open = function (url, target, features) {
      var href = '';
      try { href = url == null ? '' : String(url); } catch (e) {}
      if (/^https?:\/\//i.test(href) || href.charAt(0) === '/') {
        try {
          document.dispatchEvent(new CustomEvent('universal-auto-unlock:open', { detail: href }));
          return {
            closed: false,
            focus: function () {},
            blur: function () {},
            close: function () {},
            location: { href: href },
          };
        } catch (e) { /* fall through */ }
      }
      return nativeOpen ? nativeOpen.call(window, url, target, features) : null;
    };
  }

  function installOpenHook() {
    try {
      const s = document.createElement('script');
      s.textContent = '(' + pageHook.toString() + ')();';
      (document.head || document.documentElement).appendChild(s);
      s.remove();
    } catch (e) { /* ignore */ }

    let hooked = false;
    try { hooked = pageWin.__universalUnlockHooked === true; } catch (e) { /* ignore */ }
    if (hooked) return;

    // 注入被 CSP 拦截时的后备方案
    try {
      const nativeOpen = pageWin.open ? pageWin.open.bind(pageWin) : null;
      pageWin.open = function (url, target, features) {
        const raw = url == null ? '' : String(url);
        if (/^https?:\/\//i.test(raw)) {
          handleOpenRequest(raw);
          return { closed: false, focus() {}, blur() {}, close() {} };
        }
        return nativeOpen ? nativeOpen(url, target, features) : null;
      };
    } catch (e) { /* ignore */ }
  }

  function handleOpenRequest(raw) {
    let href;
    try { href = new URL(raw, location.href).href; } catch (e) { return; }
    if (!/^https?:\/\//i.test(href)) return;

    const final = state.unlockInFlight;
    state.links.push({ url: href, final });
    if (final) {
      state.unlockInFlight = false;
      state.unlockDone = true;
      state.status = Config.ui.autoOpen === false ? '已解锁，结果已显示在面板中。' : '已解锁，下载链接已在新标签页打开。';
    }
    openTab(href, final);
    render();
  }

  function onOpenEvent(event) {
    let raw = '';
    try { raw = String(event && event.detail != null ? event.detail : ''); } catch (e) { return; }
    handleOpenRequest(raw);
  }

  // ---------- 平台适配器 ----------
  //
  // 新增平台（Linkvertise / LootLabs / AdMaven 等）时向 AUTO_PROVIDERS 或 MANUAL_PROVIDERS 追加对象：
  //   { id, label, match(location) => boolean, snapshot(document) }
  // snapshot 返回 null 表示当前页面不是该平台的解锁页；否则返回：
  //   {
  //     steps: [{ name, state: 'done' | 'loading' | 'pending', action?: () => void }],
  //     canUnlock: boolean,
  //     unlock: () => void,
  //     waitMessage?: string,               // 可选：等待中的提示语
  //     result?: { kind: 'text', value }    // 可选：结果不是新标签链接时的文本结果
  //   }

  function stepLabel(btn) {
    if (!btn) return '';
    const raw = (btn.getAttribute('aria-label') || btn.textContent || '').trim();
    return raw
      .replace(/\.\s*(Completed|Done|Checking)\s*$/i, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isOverlayDialogOpen(doc) {
    return !!doc.querySelector('.cdk-overlay-container mat-dialog-container, .cdk-overlay-container .mat-mdc-dialog-container');
  }

  const REKONISE = {
    id: 'rekonise',
    label: 'Rekonise',
    match(loc) {
      return /^(www\.)?rekonise\.com$/i.test(loc.hostname);
    },
    snapshot(doc) {
      // 仅限真正的解锁详情页；首页/营销页里的演示组件不算。
      const root = doc.querySelector(
        'app-social-unlock-detail-page app-social-unlock, app-social-unlock-custom-slug-detail-page app-social-unlock'
      );
      if (!root) return null;

      const steps = [];
      let waitMessage = '';

      const stepEls = root.querySelectorAll(
        'app-action-button, app-sponsored-ad-button, .email-button-wrapper, app-watch-video'
      );

      stepEls.forEach((el) => {
        const tag = el.tagName.toLowerCase();

        if (tag === 'app-action-button') {
          const btn = el.querySelector('button');
          const done = el.classList.contains('completed') ||
            !!el.querySelector('.action-button-wrapper.completed') ||
            /\.\s*Completed$/i.test((btn && btn.getAttribute('aria-label')) || '');
          const loading = !done && (!!btn && (btn.getAttribute('aria-busy') === 'true' || /Checking…/.test(el.textContent || '')));
          const clickable = !done && !loading && !el.classList.contains('step-upcoming') && !!btn && !btn.disabled;
          steps.push({
            name: stepLabel(btn) || '步骤',
            state: done ? 'done' : loading ? 'loading' : 'pending',
            action: clickable ? () => clickElement(btn) : null,
          });
          return;
        }

        if (tag === 'app-sponsored-ad-button') {
          const btn = el.querySelector('button');
          const label = (btn && btn.getAttribute('aria-label')) || '';
          const done = !!el.querySelector('.sponsored-step.completed') || /\.\s*Done$/i.test(label);
          const loading = !done && (!!btn && (btn.getAttribute('aria-busy') === 'true' || /\.\s*Checking$/i.test(label)));
          const clickable = !done && !loading && !el.classList.contains('step-upcoming') && !!btn && !btn.disabled;
          steps.push({
            name: stepLabel(btn) || 'Sponsored',
            state: done ? 'done' : loading ? 'loading' : 'pending',
            action: clickable ? () => clickElement(btn) : null,
          });
          return;
        }

        if (tag === 'app-watch-video') {
          const done = !!el.querySelector('.wv-check');
          const openBtn = el.querySelector('button.wv-open');
          if (!done && !openBtn) {
            waitMessage = '等待视频观看完成；若视频没有自动播放，请手动点击播放。';
          }
          steps.push({
            name: 'Watch video',
            state: done ? 'done' : openBtn ? 'pending' : 'loading',
            action: !done && openBtn ? () => clickElement(openBtn) : null,
          });
          return;
        }

        // .email-button-wrapper：邮箱步骤需在弹窗中手动填写，脚本只负责打开弹窗并等待。
        const btn = el.querySelector('button');
        const done = !!el.querySelector('.email-check-icon');
        const loading = !done && !!el.querySelector('app-spinner');
        const clickable = !done && !loading && !el.classList.contains('step-upcoming') && !!btn && !btn.disabled;
        if (loading && isOverlayDialogOpen(doc)) {
          waitMessage = '请在弹出的窗口中填写邮箱并提交，脚本会自动继续。';
        }
        steps.push({
          name: stepLabel(btn) || 'Join email list',
          state: done ? 'done' : loading ? 'loading' : 'pending',
          action: clickable ? () => clickElement(btn) : null,
        });
      });

      let result = null;
      const snippetEl = doc.querySelector('app-snippet-unlock-modal code');
      if (snippetEl) result = { kind: 'text', value: snippetEl.textContent || '' };

      const cta = root.querySelector('button.cta-button');
      const allDone = steps.every((s) => s.state === 'done');

      return {
        steps,
        waitMessage,
        result,
        canUnlock: allDone && !!cta && !cta.disabled,
        unlock: () => clickElement(cta),
      };
    },
  };

  function makeLinkvertiseProvider() {
    const GQL_URL = 'https://publisher.linkvertise.com/graphql';
    const Q_CONTENT = [
      'query getContent($identifier: PublicLinkIdentificationInput!) {',
      '  getContent(input: $identifier) {',
      '    ... on ContentAccessTaskSet { __typename tasks { __typename id ... on WaitTask { status adsTotal } ... on AdTask { status adIndex adsTotal } ... on PremiumTask { status } } }',
      '    ... on DetailPageTargetData { type url paste }',
      '  }',
      '}',
    ].join('\n');
    const Q_COMPLETE = [
      'mutation completeTask($identifier: PublicLinkIdentificationInput!, $task_id: String!, $task_args: TaskArgument) {',
      '  completeTask(input: $identifier, task_id: $task_id, task_args: $task_args) {',
      '    id ... on AdTask { __typename status } ... on WaitTask { __typename status } ... on PremiumTask { __typename status }',
      '  }',
      '}',
    ].join('\n');

    let job = null;

    function parse(loc) {
      if (!/^(www\.)?linkvertise\.com$/i.test(loc.hostname)) return null;
      const m = (loc.pathname || '').match(/^\/(?:access\/)?(\d+)\/([^/]+)\/?$/);
      if (!m) return null;
      return { key: loc.pathname + loc.search, userId: m[1], slug: decodeURIComponent(m[2]) };
    }

    function gql(operationName, query, variables) {
      const doFetch = pageWin && typeof pageWin.fetch === 'function' ? pageWin.fetch.bind(pageWin) : fetch;
      return doFetch(GQL_URL, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ operationName, query, variables }),
      }).then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then((json) => {
        if (json && json.errors && json.errors.length) throw new Error(json.errors[0].message || 'GraphQL 错误');
        return json && json.data;
      });
    }

    function uid() {
      try { return crypto.randomUUID().replace(/-/g, '').slice(0, 16); }
      catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
    }

    async function run(current) {
      const ident = { userIdAndUrl: { user_id: current.userId, url: current.slug } };
      const maxSteps = Math.max(1, Math.floor(cfgNumber(Config.linkvertise.maxSteps, 24, 1)));
      const maxAttempts = 1 + Math.max(0, Math.floor(cfgNumber(Config.linkvertise.retries, 2, 0)));
      let failures = 0;
      while (!current.cancelled && !current.result && job === current) {
        try {
          let resolved = false;
          for (let guard = 0; guard < maxSteps && !current.cancelled && job === current; guard++) {
            const data = await gql('getContent', Q_CONTENT, { identifier: ident });
            const content = data && data.getContent;
            if (!content) throw new Error('空响应');
            if (content.url || content.paste) {
              current.result = content.type === 'TEXT' || (!content.url && content.paste)
                ? { kind: 'text', value: String(content.paste || '') }
                : { kind: 'link', value: String(content.url) };
              if (!current.completed.length) current.completed.push('读取解锁结果');
              current.active = '';
              current.message = '已解锁。';
              resolved = true;
              break;
            }
            const tasks = Array.isArray(content.tasks) ? content.tasks : [];
            const task = tasks.find((t) => t && t.status === 'IN_PROGRESS' && (t.__typename === 'AdTask' || t.__typename === 'WaitTask'));
            if (!task) {
              await sleep(600);
              continue;
            }
            const label = task.__typename === 'AdTask'
              ? '广告步骤 ' + (task.adIndex || '?') + '/' + (task.adsTotal || '?')
              : '等待验证';
            current.active = label;
            current.message = '正在完成：' + label + '…';
            const res = await gql('completeTask', Q_COMPLETE, {
              identifier: ident,
              task_id: task.id,
              task_args: { action_id: uid() },
            });
            const done = res && res.completeTask;
            if (!done || done.status !== 'DONE') throw new Error('任务未完成');
            current.completed.push(label);
            current.active = '读取解锁结果…';
            current.message = '已完成：' + label + '，正在读取最终链接…';
          }
          if (resolved) break;
          if (!current.cancelled && job === current) throw new Error('步骤数量超出预期');
        } catch (err) {
          failures += 1;
          const reason = err && err.message ? err.message : '未知错误';
          if (failures >= maxAttempts) {
            if (Config.remote.enabled !== false && Config.remote.fallbackOnLocalError !== false) {
              current.fallback = startRemoteJob('lt:' + current.key, current.url, 'Linkvertise', current.completed);
              current.active = '';
              current.message = '本地接口失败（' + reason + '），已切换远程解锁…';
              debugLog('Linkvertise 本地失败，切换远程解锁', reason);
              break;
            }
            current.failed = true;
            current.active = '请求失败';
            current.message = '解锁失败：' + reason + '。请刷新页面重试。';
            break;
          }
          current.active = '重试中';
          current.message = '接口请求失败（' + reason + '），正在重试 ' + failures + '/' + (maxAttempts - 1) + '…';
          await sleep(1200 * failures);
        }
      }
    }

    return {
      id: 'linkvertise',
      label: 'Linkvertise',
      match(loc) {
        return !!parse(loc);
      },
      snapshot() {
        const parsed = parse(location);
        if (!parsed) {
          if (job) {
            job.cancelled = true;
            if (job.fallback) cancelRemoteJob(job.fallback);
            job = null;
          }
          return null;
        }
        if (!job || job.key !== parsed.key) {
          if (job) {
            job.cancelled = true;
            if (job.fallback) cancelRemoteJob(job.fallback);
          }
          job = {
            key: parsed.key,
            url: location.href,
            userId: parsed.userId,
            slug: parsed.slug,
            completed: [],
            active: '连接 Linkvertise…',
            message: '正在请求解锁步骤…',
            result: null,
            fallback: null,
            failed: false,
            cancelled: false,
          };
          run(job);
        }
        if (job.fallback) return buildRemoteSnapshot(job.fallback);

        const steps = job.completed.map((name) => ({ name, state: 'done' }));
        if (!job.result) steps.push({ name: job.active || '处理中…', state: 'loading' });
        return {
          steps,
          canUnlock: false,
          unlock: null,
          waitMessage: job.message,
          result: job.result,
        };
      },
    };
  }

  const LINKVERTISE = makeLinkvertiseProvider();

  // ---------- 远程解锁（LootLabs / Work.ink 等，以及 Linkvertise 后备） ----------

  let remoteJob = null;

  function remotePlatform(loc) {
    const host = String(loc.hostname || '').toLowerCase();
    const path = String(loc.pathname || '');
    if (/^(www\.)?linkvertise\.com$/i.test(host)) {
      if (Config.linkvertise.useLocal !== false) return null;
      if (!/^\/(?:access\/)?\d+\/[^/]+\/?$/.test(path)) return null;
      return { key: 'linkvertise', label: 'Linkvertise' };
    }
    if (host === 'work.ink' || host === 'www.work.ink') {
      if (/^\/token(\/|$)/i.test(path)) return null;
      return { key: 'workink', label: 'Work.ink' };
    }
    if (/(^|\.)(lootlabs\.gg|loot-link\.com|loot-links\.com|lootlinks\.co|lootlink\.com|lootdest\.org|lootdest\.com|loot-labs\.com)$/i.test(host)) {
      return { key: 'lootlabs', label: 'LootLabs' };
    }
    if (/(^|\.)(cuty\.io|cety\.app|cuttty\.com|lockr\.(so|net|to)|link-unlock\.com)$/i.test(host)) {
      return { key: 'others', label: host.replace(/^www\./i, '') };
    }
    return null;
  }

  function remoteWaitMs() {
    const seconds = Config.remote.secureMode
      ? 15
      : Math.max(0, cfgNumber(Config.remote.waitSeconds, 0, 0));
    return seconds * 1000;
  }

  function cancelRemoteJob(target) {
    if (!target) return;
    target.cancelled = true;
    if (remoteJob === target) remoteJob = null;
  }

  function startRemoteJob(key, url, label, seedCompleted) {
    if (remoteJob && remoteJob.key === key && !remoteJob.result && !remoteJob.failed && !remoteJob.cancelled) {
      return remoteJob;
    }
    if (remoteJob) remoteJob.cancelled = true;
    const job = {
      key: key,
      url: url,
      label: label || '远程解锁',
      completed: Array.isArray(seedCompleted) ? seedCompleted.slice() : [],
      active: '准备远程解锁',
      message: '准备请求远程解锁服务…',
      result: null,
      failed: false,
      cancelled: false,
    };
    remoteJob = job;
    runRemoteJob(job);
    return job;
  }

  function buildRemoteSnapshot(job) {
    const steps = job.completed.map((name) => ({ name, state: 'done' }));
    if (!job.result) steps.push({ name: job.active || '远程解锁中…', state: 'loading' });
    return {
      steps,
      canUnlock: false,
      unlock: null,
      waitMessage: job.message,
      result: job.result,
    };
  }

  async function requestRemoteBypass(job) {
    const endpoint = new URL(Config.remote.endpoint || 'https://trw.lat/api/bypass', location.href);
    endpoint.searchParams.set('url', job.url);
    endpoint.searchParams.set('mode', Config.remote.mode || 'stream');
    endpoint.searchParams.set('origin', Config.remote.origin || 'Userscript');
    const doFetch = pageWin && typeof pageWin.fetch === 'function' ? pageWin.fetch.bind(pageWin) : fetch;
    const res = await doFetch(endpoint.href, { method: 'GET', credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    const handleEvent = (ev) => {
      if (!ev || typeof ev !== 'object') return false;
      if (ev.status === 'success' && ev.success) {
        const value = String(ev.result == null ? '' : ev.result);
        job.result = /^https?:\/\//i.test(value) ? { kind: 'link', value } : { kind: 'text', value };
        if (!job.completed.length) job.completed.push(job.label + ' 远程解锁');
        job.active = '';
        job.message = '已解锁。';
        return true;
      }
      if (ev.status === 'error') throw new Error(ev.result || '远程服务返回错误');
      if (ev.status === 'verbose' && ev.message) job.message = String(ev.message);
      else if (ev.status === 'processing' || ev.status === 'started') job.message = '远程服务处理中…';
      return false;
    };

    const handleLine = (line) => {
      if (!line || !line.startsWith('data:')) return false;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return false;
      let ev;
      try { ev = JSON.parse(payload); } catch (e) { return false; }
      return handleEvent(ev);
    };

    if (!res.body || typeof res.body.getReader !== 'function') {
      const text = await res.text();
      for (const line of text.split(/\r?\n/)) {
        if (handleLine(line)) return;
      }
      throw new Error('远程服务没有返回结果');
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      buffer += decoder.decode(chunk.value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (handleLine(line)) {
          try { reader.cancel(); } catch (e) { /* ignore */ }
          return;
        }
      }
    }
    if (buffer && handleLine(buffer)) return;
    throw new Error('远程服务没有返回结果');
  }

  async function runRemoteJob(job) {
    const waitMs = remoteWaitMs();
    if (waitMs > 0) {
      const waitStart = Date.now();
      while (!job.cancelled) {
        const left = Math.ceil((waitMs - (Date.now() - waitStart)) / 1000);
        if (left <= 0) break;
        job.active = '等待 ' + left + ' 秒';
        job.message = '等待 ' + left + ' 秒后请求远程解锁服务…';
        await sleep(250);
      }
    }
    if (job.cancelled) return;

    const retries = Math.max(0, Math.floor(cfgNumber(Config.remote.retries, 0, 0)));
    const maxAttempts = 1 + retries;
    for (let attempt = 1; attempt <= maxAttempts && !job.cancelled && !job.result; attempt++) {
      try {
        job.active = '远程服务解锁中';
        job.message = attempt > 1 ? '正在重试远程解锁（' + attempt + '/' + maxAttempts + '）…' : '正在请求远程解锁服务…';
        await requestRemoteBypass(job);
        if (!job.result) throw new Error('远程服务没有返回结果');
      } catch (err) {
        const reason = err && err.message ? err.message : '未知错误';
        debugLog('远程解锁失败', job.url, reason);
        if (job.cancelled) return;
        if (attempt >= maxAttempts) {
          job.failed = true;
          job.active = '远程解锁失败';
          job.message = '解锁失败：' + reason + '。';
          return;
        }
        job.message = '远程解锁失败（' + reason + '），准备重试…';
        await sleep(1500);
      }
    }
  }

  const REMOTE = {
    id: 'remote',
    label: '远程解锁',
    enabled() {
      return Config.remote.enabled !== false;
    },
    match(loc) {
      return !!remotePlatform(loc);
    },
    labelFor(loc) {
      const platform = remotePlatform(loc);
      return platform ? platform.label : '远程解锁';
    },
    snapshot() {
      const platform = remotePlatform(location);
      if (!platform) {
        if (remoteJob) cancelRemoteJob(remoteJob);
        return null;
      }
      const key = location.href;
      if (!remoteJob || remoteJob.key !== key) {
        cancelRemoteJob(remoteJob);
        startRemoteJob(key, location.href, platform.label);
      }
      return buildRemoteSnapshot(remoteJob);
    },
  };

  function makeHumanProvider() {
    const ACTION_RE = /^(?:continue|continue to destination|continue to link|continue to download|continue to content|continue to unlock|next|next step|proceed|unlock|unlock now|unlock content|unlock link|get link|get content|get download|get link now|generate link|claim|claim link|claim now|access content|click here to continue|click to continue|click here|click to unlock|go to link|go to destination|open link|skip ad|skip|verify|verify now|confirm|i'?m not a robot|im not a robot|watch ad|watch video|start download|继续|继续前往|下一步|解锁|获取链接|领取|点击继续|跳过广告|跳过|验证|确认|观看视频)(?:\s*\(\d+\))?$/i;
    const EXCLUDE_SELECTOR = 'nav, header, footer, [role="navigation"], [role="banner"], [role="contentinfo"], [aria-hidden="true"], [id*="cookie"], [class*="cookie"], [id*="consent"], [class*="consent"], #universal-auto-unlock-panel';
    const humanState = { key: '', clicked: new WeakSet(), done: [] };

    function matchKnownHost(loc) {
      const host = String(loc.hostname || '').toLowerCase();
      return /(^|\.)(linkvertise\.com|work\.ink|lootlabs\.gg|loot-link\.com|loot-links\.com|lootlinks\.co|lootlink\.com|lootdest\.org|lootdest\.com|loot-labs\.com|cuty\.io|cety\.app|cuttty\.com|lockr\.so|lockr\.net|lockr\.to|link-unlock\.com)$/i.test(host);
    }

    function labelFor(loc) {
      const host = String(loc.hostname || '').replace(/^www\./i, '').toLowerCase();
      if (/linkvertise\.com$/.test(host)) return 'Linkvertise';
      if (/work\.ink$/.test(host)) return 'Work.ink';
      if (/loot/.test(host)) return 'LootLabs';
      return host;
    }

    function elementText(el) {
      let raw = '';
      try {
        raw = el.innerText || el.textContent || el.value || el.getAttribute('aria-label') || '';
      } catch (e) { /* ignore */ }
      return String(raw)
        .replace(/\s+/g, ' ')
        .replace(/[»›→➜▸]+$/g, '')
        .replace(/^[«‹←]+/g, '')
        .trim();
    }

    function isVisible(el) {
      let rect;
      try { rect = el.getBoundingClientRect(); } catch (e) { return false; }
      if (!rect || rect.width < 4 || rect.height < 4) return false;
      const win = el.ownerDocument && el.ownerDocument.defaultView;
      if (win && typeof win.getComputedStyle === 'function') {
        try {
          const cs = win.getComputedStyle(el);
          if (cs && (cs.display === 'none' || cs.visibility === 'hidden' || cs.visibility === 'collapse' ||
            Number(cs.opacity) === 0 || cs.pointerEvents === 'none')) return false;
        } catch (e) { /* ignore */ }
      }
      return true;
    }

    function collectDocs(doc) {
      const docs = [];
      const walk = (d, depth) => {
        if (!d || depth > 2 || docs.indexOf(d) !== -1) return;
        docs.push(d);
        let frames;
        try { frames = d.querySelectorAll('iframe'); } catch (e) { return; }
        for (let i = 0; i < frames.length && i < 20; i++) {
          let sub = null;
          try { sub = frames[i].contentDocument; } catch (e) { /* cross-origin */ }
          if (sub) walk(sub, depth + 1);
        }
      };
      walk(doc, 0);
      return docs;
    }

    function findCandidate(doc) {
      let best = null;
      collectDocs(doc).forEach((d) => {
        let els;
        try {
          els = d.querySelectorAll('button, [role="button"], a, input[type="button"], input[type="submit"]');
        } catch (e) { return; }
        for (let i = 0; i < els.length; i++) {
          const el = els[i];
          if (humanState.clicked.has(el)) continue;
          if (el.disabled || el.getAttribute('aria-disabled') === 'true') continue;
          const text = elementText(el);
          if (!text || text.length > 48 || !ACTION_RE.test(text)) continue;
          try { if (el.closest(EXCLUDE_SELECTOR)) continue; } catch (e) { /* ignore */ }
          if (!isVisible(el)) continue;
          const score = (el.tagName === 'BUTTON' ? 10 : 0) + (el.closest('main, [role="main"]') ? 3 : 0);
          if (!best || score > best.score) best = { el: el, label: text, score: score };
        }
      });
      return best;
    }

    return {
      id: 'human',
      label: '拟人解锁',
      labelFor: labelFor,
      match: matchKnownHost,
      snapshot(doc) {
        const key = location.href;
        if (humanState.key !== key) {
          humanState.key = key;
          humanState.clicked = new WeakSet();
          humanState.done = [];
        }
        const found = findCandidate(doc);
        const steps = humanState.done.map((name) => ({ name: name, state: 'done' }));
        if (found) {
          const label = found.label;
          steps.push({
            name: label,
            state: 'pending',
            action: () => {
              humanState.clicked.add(found.el);
              humanState.done.push(label);
              return clickElement(found.el);
            },
          });
        } else {
          steps.push({
            name: humanState.done.length ? '等待下一步…' : '查找页面按钮…',
            state: 'loading',
          });
        }
        return {
          steps: steps,
          canUnlock: false,
          unlock: null,
          waitMessage: found ? '' : '手动模式：等待页面出现可操作按钮（遇到验证码或广告倒计时请稍候）。',
        };
      },
    };
  }

  const HUMAN = makeHumanProvider();
  const AUTO_PROVIDERS = [REKONISE, LINKVERTISE, REMOTE];
  const MANUAL_PROVIDERS = [REKONISE, HUMAN];

  // ---------- 状态面板 ----------

  function ensurePanel() {
    if (Config.ui.showPanel === false) return;
    if (state.panelDismissed) return;
    if (state.panel && document.body.contains(state.panel)) return;

    const panel = document.createElement('div');
    panel.id = 'universal-auto-unlock-panel';
    panel.setAttribute('role', 'complementary');
    panel.setAttribute('aria-label', '自动解锁状态');
    panel.style.cssText = [
      'position:fixed', 'right:12px', 'bottom:12px', 'z-index:2147483647',
      'width:min(300px, calc(100vw - 24px))', 'box-sizing:border-box',
      'padding:10px 12px', 'border-radius:12px', 'background:#18181b', 'color:#f4f4f5',
      'border:1px solid #3f3f46', 'box-shadow:0 8px 24px rgba(0,0,0,.35)',
      'font:12px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif', 'text-align:left',
    ].join(';');

    const style = document.createElement('style');
    style.textContent = '#universal-auto-unlock-panel :focus-visible{outline:2px solid #93c5fd;outline-offset:2px}';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:8px';

    const title = document.createElement('strong');
    title.dataset.title = '';
    title.textContent = (state.providerLabel || '') + (isManualMode() ? ' 解锁助手' : ' 自动解锁');
    title.style.cssText = 'font-size:13px;font-weight:600;flex:1 1 auto';

    const badge = document.createElement('span');
    badge.dataset.badge = '';
    badge.style.cssText = 'font-size:11px;color:#a1a1aa;flex:0 0 auto';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '关闭状态面板');
    closeBtn.textContent = '×';
    closeBtn.style.cssText = 'flex:0 0 auto;cursor:pointer;background:transparent;border:1px solid transparent;color:#a1a1aa;font-size:16px;line-height:1;padding:2px 6px;border-radius:6px';
    closeBtn.addEventListener('click', () => {
      state.panelDismissed = true;
      panel.remove();
      state.panel = null;
    });

    header.append(title, badge, closeBtn);

    const status = document.createElement('div');
    status.dataset.status = '';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.style.cssText = 'margin-top:4px;color:#d4d4d8;overflow-wrap:anywhere';

    const stepsEl = document.createElement('ul');
    stepsEl.dataset.steps = '';
    stepsEl.style.cssText = 'list-style:none;margin:8px 0 0;padding:0;display:grid;gap:4px';

    const linksEl = document.createElement('div');
    linksEl.dataset.links = '';
    linksEl.style.cssText = 'margin-top:8px;display:none;gap:4px';

    panel.append(style, header, status, stepsEl, linksEl);
    document.body.appendChild(panel);
    state.panel = panel;
  }

  function displayUrl(url) {
    const short = url.replace(/^https?:\/\/(www\.)?/i, '');
    return short.length > 56 ? short.slice(0, 30) + '…' + short.slice(-20) : short;
  }

  function render() {
    if (!state.active || state.panelDismissed) return;
    ensurePanel();
    const panel = state.panel;
    if (!panel) return;

    const stepsKey = state.steps.map((s) => s.name + ':' + s.state).join('|');
    const linksKey = state.links.map((l) => (l.final ? 'F:' : '') + l.url).join('|');
    const resultKey = state.result ? state.result.kind + ':' + state.result.value : '';
    const key = [state.providerLabel, state.status, state.doneCount, state.total, stepsKey, linksKey, resultKey].join('§');
    if (key === state.lastRenderKey) return;
    state.lastRenderKey = key;

    const title = panel.querySelector('[data-title]');
    const badge = panel.querySelector('[data-badge]');
    const status = panel.querySelector('[data-status]');
    const stepsEl = panel.querySelector('[data-steps]');
    const linksEl = panel.querySelector('[data-links]');

    title.textContent = (state.providerLabel || '') + (isManualMode() ? ' 解锁助手' : ' 自动解锁');
    badge.textContent = state.unlockDone ? '已解锁' : state.doneCount + '/' + state.total;
    badge.style.color = state.unlockDone ? '#4ade80' : '#a1a1aa';
    status.textContent = state.status;

    stepsEl.textContent = '';
    state.steps.forEach((s) => {
      const li = document.createElement('li');
      const stateWord = s.state === 'done' ? '已完成' : s.state === 'loading' ? '验证中' : '待完成';
      li.setAttribute('aria-label', s.name + '：' + stateWord);
      li.style.cssText = 'display:flex;gap:6px;align-items:flex-start;color:' +
        (s.state === 'done' ? '#a1a1aa' : s.state === 'loading' ? '#fbbf24' : '#e4e4e7');

      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      mark.style.cssText = 'flex:0 0 auto;width:14px;text-align:center;color:' +
        (s.state === 'done' ? '#4ade80' : s.state === 'loading' ? '#fbbf24' : '#71717a');
      mark.textContent = s.state === 'done' ? '✓' : s.state === 'loading' ? '…' : '○';

      const label = document.createElement('span');
      label.style.cssText = 'min-width:0;overflow-wrap:anywhere';
      label.textContent = s.name;

      li.append(mark, label);
      stepsEl.appendChild(li);
    });

    linksEl.textContent = '';
    const resultText = state.result && state.result.kind === 'text' ? state.result.value : '';
    if (resultText || state.links.length) {
      linksEl.style.display = 'grid';
      if (resultText) {
        const heading = document.createElement('div');
        heading.textContent = '解锁结果';
        heading.style.cssText = 'font-size:11px;color:#a1a1aa';
        const pre = document.createElement('pre');
        pre.textContent = resultText;
        pre.style.cssText = 'max-height:140px;overflow:auto;margin:4px 0 0;padding:8px;border-radius:8px;background:#27272a;color:#e4e4e7;font:11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text';
        linksEl.append(heading, pre);
      }
      if (state.links.length) {
        const heading = document.createElement('div');
        heading.textContent = '已打开的链接';
        heading.style.cssText = 'font-size:11px;color:#a1a1aa';
        linksEl.appendChild(heading);
        state.links.forEach((link) => {
          const a = document.createElement('a');
          a.href = link.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.title = link.url;
          a.textContent = (link.final ? '解锁结果：' : '') + displayUrl(link.url);
          a.style.cssText = 'color:#93c5fd;text-decoration:underline;overflow-wrap:anywhere;font-size:12px;padding:2px 0';
          linksEl.appendChild(a);
        });
      }
    } else {
      linksEl.style.display = 'none';
    }
  }

  // ---------- 通用引擎 ----------

  function activate(provider, now, label) {
    if (state.panel) state.panel.remove();
    state.active = true;
    state.providerId = provider.id;
    state.providerLabel = label || provider.label;
    state.startedAt = now;
    state.status = '准备中…';
    state.steps = [];
    state.doneCount = 0;
    state.total = 0;
    state.result = null;
    state.links = [];
    state.lastClickAt = 0;
    state.busy = false;
    state.unlockClicks = 0;
    state.unlockClickedAt = 0;
    state.unlockInFlight = false;
    state.unlockRetryAt = 0;
    state.unlockDone = false;
    state.panel = null;
    state.panelDismissed = false;
    state.lastRenderKey = '';
    ensurePanel();
  }

  function deactivate() {
    if (state.panel) state.panel.remove();
    state.active = false;
    state.providerId = null;
    state.providerLabel = '';
    state.status = '';
    state.steps = [];
    state.doneCount = 0;
    state.total = 0;
    state.result = null;
    state.links = [];
    state.busy = false;
    state.panel = null;
    state.lastRenderKey = '';
  }

  function tick() {
    const now = Date.now();
    const providers = isManualMode() ? MANUAL_PROVIDERS : AUTO_PROVIDERS;
    const provider = providers.find((p) => {
      try { return (!p.enabled || p.enabled()) && p.match(location); } catch (e) { return false; }
    });
    const providerLabel = provider ? (provider.labelFor ? provider.labelFor(location) : provider.label) : '';
    let snap = null;
    if (provider) {
      try { snap = provider.snapshot(document); } catch (e) { snap = null; }
    }
    if (!snap) {
      if (state.active) deactivate();
      return;
    }

    if (!state.active || state.providerId !== provider.id) activate(provider, now, providerLabel);
    else state.providerLabel = providerLabel;

    state.steps = snap.steps.map((s) => ({ name: s.name, state: s.state }));
    state.doneCount = state.steps.filter((s) => s.state === 'done').length;
    state.total = state.steps.length;

    if (state.unlockDone) {
      render();
      return;
    }

    if (snap.result) {
      state.unlockInFlight = false;
      state.unlockDone = true;
      state.result = snap.result;
      if (snap.result.kind === 'link' && snap.result.value) {
        const url = String(snap.result.value);
        if (!state.links.some((l) => l.url === url && l.final)) {
          state.links.push({ url, final: true });
          openTab(url, true);
        }
        state.status = Config.ui.autoOpen === false ? '已解锁，结果已显示在面板中。' : '已解锁，结果已在新标签页打开。';
      } else {
        state.status = snap.result.kind === 'text' ? '已解锁，结果已显示在面板中。' : '已解锁。';
      }
      render();
      return;
    }

    if (now - state.startedAt < SETTLE_MS || document.readyState !== 'complete') {
      const settling = state.steps.find((s) => s.state === 'loading');
      state.status = settling && snap.waitMessage ? snap.waitMessage : '等待页面加载完成…';
      render();
      return;
    }

    if (state.busy) {
      render();
      return;
    }

    if (state.unlockInFlight) {
      if (now - state.unlockClickedAt > UNLOCK_TIMEOUT_MS) {
        state.unlockInFlight = false;
        if (state.unlockClicks < MAX_UNLOCK_ATTEMPTS) {
          state.unlockRetryAt = now + 2000;
          state.status = '解锁请求超时，2 秒后重试…';
        } else {
          state.status = '解锁失败：没有收到下载链接。请刷新页面重试。';
        }
      } else {
        state.status = '已发送解锁请求，等待结果…';
      }
      render();
      return;
    }

    const loadingStep = state.steps.find((s) => s.state === 'loading');
    if (loadingStep) {
      state.status = snap.waitMessage || ('正在验证：' + loadingStep.name + '…');
      render();
      return;
    }

    const nextStep = snap.steps.find((s) => s.state === 'pending' && typeof s.action === 'function');
    if (nextStep) {
      if (now - state.lastClickAt < CLICK_COOLDOWN_MS) {
        render();
        return;
      }
      const result = nextStep.action();
      if (result && typeof result.then === 'function') {
        state.busy = true;
        state.status = '正在操作：' + nextStep.name + '…';
        render();
        const finish = () => {
          state.busy = false;
          state.lastClickAt = Date.now();
          render();
        };
        result.then(finish, finish);
        return;
      }
      state.lastClickAt = now;
      if (!state.unlockDone) state.status = '已点击：' + nextStep.name + '，等待页面验证…';
      render();
      return;
    }

    const allDone = snap.steps.every((s) => s.state === 'done');
    if (allDone && snap.canUnlock && typeof snap.unlock === 'function') {
      if (state.unlockClicks >= MAX_UNLOCK_ATTEMPTS) {
        state.status = '解锁失败：没有收到下载链接。请刷新页面重试。';
        render();
        return;
      }
      if (state.unlockRetryAt && now < state.unlockRetryAt) {
        render();
        return;
      }
      state.unlockClicks += 1;
      state.unlockClickedAt = now;
      state.unlockInFlight = true;
      const unlockResult = snap.unlock();
      if (unlockResult && typeof unlockResult.then === 'function') {
        state.busy = true;
        state.status = state.unlockClicks > 1 ? '正在重试解锁…' : '全部步骤已完成，正在解锁…';
        render();
        const finishUnlock = () => {
          state.busy = false;
          state.unlockClickedAt = Date.now();
          state.lastClickAt = Date.now();
          render();
        };
        unlockResult.then(finishUnlock, finishUnlock);
        return;
      }
      if (!state.unlockDone) {
        state.status = state.unlockClicks > 1 ? '正在重试解锁…' : '全部步骤已完成，正在解锁…';
      }
      render();
      return;
    }

    if (state.total) {
      state.status = allDone
        ? '进度 ' + state.doneCount + '/' + state.total + '，等待解锁按钮可用…'
        : '进度 ' + state.doneCount + '/' + state.total + '，等待下一步可用…';
    } else {
      state.status = snap.waitMessage || '等待解锁步骤加载…';
    }
    render();
  }

  document.addEventListener(OPEN_EVENT, onOpenEvent, true);
  installOpenHook();
  setInterval(tick, TICK_MS);
})();
