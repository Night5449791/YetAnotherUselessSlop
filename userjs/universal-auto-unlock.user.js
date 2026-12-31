// ==UserScript==
// @name         Universal Auto Unlock
// @namespace    https://github.com/Night5449791/YetAnotherSlop
// @version      2.5.10
// @description  自动完成受支持的解锁页（Rekonise、Work.ink、Linkvertise、LootLabs 等）。
// @author       Night5449791
// @license      MIT
// @run-at       document-start
// @match        *://rekonise.com/*
// @match        *://www.rekonise.com/*
// @match        *://linkvertise.com/*
// @match        *://links.lootlabs.gg/*
// @match        *://cuty.io/*
// @match        *://www.cuty.io/*
// @match        *://cety.app/*
// @match        *://cuttty.com/*
// @match        *://work.ink/*
// @match        *://red-square.space/vm/Z*
// @match        *://kys.linkvertise.lol/vm/Z*
// @match        *://lockr.so/*
// @match        *://lockr.net/*
// @match        *://lockr.to/*
// @match        *://link-unlock.com/*
// @match        *://trw.lat/cdn-cgi/trace
// @exclude      *://tria.ge/*
// @exclude      *://*.google.*/*
// @exclude      *://work.ink/token/*
// @grant        unsafeWindow
// @grant        GM_openInTab
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_deleteValue
// @grant        GM_xmlhttpRequest
// @grant        GM.xmlHttpRequest
// @connect      127.0.0.1
// @connect      localhost
// @downloadURL  https://raw.githubusercontent.com/Night5449791/YetAnotherUselessSlop/main/userjs/universal-auto-unlock.user.js
// @updateURL    https://raw.githubusercontent.com/Night5449791/YetAnotherUselessSlop/main/userjs/universal-auto-unlock.user.js
// ==/UserScript==

const LANG = ((typeof unsafeWindow !== "undefined" && unsafeWindow ? unsafeWindow : window).LANG = (function () {
  const langs = [].concat(
    typeof navigator !== "undefined" ? (navigator.languages || [navigator.language]) : [],
    typeof navigator !== "undefined" ? [navigator.userLanguage, navigator.browserLanguage] : []
  ).filter(Boolean).map(function (l) { return String(l).toLowerCase(); });
  const zh = langs.some(function (l) { return /^zh\b|^cmn\b|^yue\b/.test(l); });
  return function (en, cn) { return zh ? cn : en; };
})());

const CONFIG = {
  wait: 0, // normal wait, in seconds, before requesting the bypass
  interval: 500, // how often to check the result when the page is slow (raise to 1000 or 2000)

  Patch_UI_Detections: false, // true hides the work.ink client-side bypass UI
  // work.ink checks whether the UI exists. It now lives in a closed shadow root, so it is harder to see.
  // If that is not enough, set this to true and the UI is not shown in detectable areas.

  REFParamtr: "UAU_IDENTIFIER",
  verbose_Api: true,

  RUN_IN_VMS: false, // It is not designed for complex virtual machines
  // such as the one used by Red-Square LootLabs; however
  // it does manage to bypass some simple... less robust sandboxes. 
  // It should be noted that this option allows this script to run within all sandboxes/VMs, which may potentially make it more detectable.
  // The userscript requests the payload from your browser. That avoids the LootLabs and work.ink IP check.

  LootLabs: true,
  WorkInk: true,
  localLinkvertise: true,

  // DO NOT CHANGE
  UVersion: "V3.5 MODIFIED",
  CS_Workink_HST: "https://work-direct.ink"
};

function vmRunner() {
  // We're working on a Universal Bypass for VMs - MoonBrick (1529681311848075288) is the one who is going to do that
  const ok = true
}

if (!CONFIG.RUN_IN_VMS) {
  if (window.self !== window.top) {
    return;
  }

} else {
  vmRunner()
}


// Status panel shared by all providers (centered, auto-sized).
const UAU_PANEL = (function () {
  const state = {
    panel: null,
    panelDismissed: false,
    lastKey: '',
    title: '',
    status: '',
    badge: '',
    steps: [],
    result: '',
    links: [],
    finished: false,
    extraBuilder: null,
  };

  function displayUrl(url) {
    const short = String(url || '').replace(/^https?:\/\/(www\.)?/i, '');
    return short.length > 56 ? short.slice(0, 30) + '…' + short.slice(-20) : short;
  }

  function ensurePanel() {
    if (state.panelDismissed) return null;
    if (state.panel && state.panel.isConnected) return state.panel;

    const panel = document.createElement('div');
    panel.id = 'universal-auto-unlock-panel';
    panel.setAttribute('role', 'complementary');
    panel.setAttribute('aria-label', LANG('Auto unlock status', '自动解锁状态'));
    panel.style.cssText = [
      'position:fixed', 'top:50%', 'left:50%', 'transform:translate(-50%,-50%)', 'z-index:2147483647',
      'width:min(560px, calc(100vw - 32px))', 'max-height:min(680px, calc(100vh - 32px))', 'height:auto',
      'display:flex', 'flex-direction:column', 'gap:8px', 'overflow:auto', 'overscroll-behavior:contain',
      'box-sizing:border-box', 'padding:14px 16px', 'border-radius:14px', 'background:#18181b', 'color:#f4f4f5',
      'border:1px solid #3f3f46', 'box-shadow:0 8px 24px rgba(0,0,0,.35)',
      'font:13px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif', 'text-align:left',
    ].join(';');

    const style = document.createElement('style');
    style.textContent = '#universal-auto-unlock-panel :focus-visible{outline:2px solid #93c5fd;outline-offset:2px}' +
      '#universal-auto-unlock-panel [data-extra]:empty,#universal-auto-unlock-panel [data-status]:empty{display:none}';

    const header = document.createElement('div');
    header.style.cssText = 'flex:0 0 auto;display:flex;align-items:center;justify-content:space-between;gap:8px';

    const title = document.createElement('strong');
    title.dataset.title = '';
    title.style.cssText = 'font-size:13px;font-weight:600;flex:1 1 auto';

    const badge = document.createElement('span');
    badge.dataset.badge = '';
    badge.style.cssText = 'font-size:11px;color:#a1a1aa;flex:0 0 auto';

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', LANG('Close status panel', '关闭状态面板'));
    closeBtn.textContent = '×';
    closeBtn.style.cssText = 'flex:0 0 auto;cursor:pointer;background:transparent;border:1px solid transparent;color:#a1a1aa;font-size:16px;line-height:1;padding:2px 6px;border-radius:6px';
    closeBtn.addEventListener('click', () => {
      state.panelDismissed = true;
      panel.remove();
      state.panel = null;
      state.lastKey = '';
    });

    header.append(title, badge, closeBtn);

    const status = document.createElement('div');
    status.dataset.status = '';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.style.cssText = 'flex:0 0 auto;margin-top:0;color:#d4d4d8;overflow-wrap:anywhere';

    const stepsEl = document.createElement('ul');
    stepsEl.dataset.steps = '';
    stepsEl.style.cssText = 'flex:0 0 auto;list-style:none;margin:0;padding:0;display:grid;gap:4px';

    const extra = document.createElement('div');
    extra.dataset.extra = '';
    extra.style.cssText = 'flex:0 0 auto;margin-top:0;display:grid;gap:6px';

    const linksEl = document.createElement('div');
    linksEl.dataset.links = '';
    linksEl.style.cssText = 'flex:0 0 auto;margin-top:0;display:none;gap:4px';

    panel.append(style, header, status, stepsEl, extra, linksEl);
    (document.body || document.documentElement).appendChild(panel);
    state.panel = panel;
    state.lastKey = '';

    if (typeof state.extraBuilder === 'function') {
      try { state.extraBuilder(extra); } catch (e) { console.warn('[UAU] panel extra failed', e); }
    }
    return panel;
  }

  function render() {
    if (state.panelDismissed) return;
    const panel = ensurePanel();
    if (!panel) return;

    const steps = Array.isArray(state.steps) ? state.steps : [];
    const done = steps.filter((s) => s.state === 'done').length;
    const total = steps.length;
    const stepsKey = steps.map((s) => s.name + ':' + s.state).join('|');
    const linksKey = state.links.map((l) => (l.final ? 'F:' : '') + l.url).join('|');
    const key = [state.title, state.badge, state.status, done, total, stepsKey, linksKey, state.result, state.finished].join('§');
    if (key === state.lastKey) return;
    state.lastKey = key;

    const title = panel.querySelector('[data-title]');
    const badge = panel.querySelector('[data-badge]');
    const status = panel.querySelector('[data-status]');
    const stepsEl = panel.querySelector('[data-steps]');
    const linksEl = panel.querySelector('[data-links]');

    title.textContent = state.title || LANG('Auto Unlock', '自动解锁');
    badge.textContent = state.badge !== '' ? state.badge : (state.finished ? LANG('Unlocked', '已解锁') : done + '/' + total);
    badge.style.color = state.finished ? '#4ade80' : '#a1a1aa';
    status.textContent = state.status;

    stepsEl.textContent = '';
    steps.forEach((s) => {
      const li = document.createElement('li');
      const stateWord = s.state === 'done' ? LANG('Done', '已完成')
        : s.state === 'loading' ? LANG('Verifying', '验证中') : LANG('Pending', '待完成');
      li.setAttribute('aria-label', s.name + ': ' + stateWord);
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
    const resultText = state.result || '';
    if (resultText || state.links.length) {
      linksEl.style.display = 'grid';
      if (resultText) {
        const heading = document.createElement('div');
        heading.textContent = LANG('Unlock result', '解锁结果');
        heading.style.cssText = 'font-size:11px;color:#a1a1aa';
        const pre = document.createElement('pre');
        pre.textContent = resultText;
        pre.style.cssText = 'max-height:140px;overflow:auto;margin:4px 0 0;padding:8px;border-radius:8px;background:#27272a;color:#e4e4e7;font:11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text';
        linksEl.append(heading, pre);
      }
      if (state.links.length) {
        const heading = document.createElement('div');
        heading.textContent = LANG('Opened links', '已打开的链接');
        heading.style.cssText = 'font-size:11px;color:#a1a1aa';
        linksEl.appendChild(heading);
        state.links.forEach((link) => {
          const a = document.createElement('a');
          a.href = link.url;
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.title = link.url;
          a.textContent = (link.final ? LANG('Unlock result: ', '解锁结果：') : '') + displayUrl(link.url);
          a.style.cssText = 'color:#93c5fd;text-decoration:underline;overflow-wrap:anywhere;font-size:12px;padding:2px 0';
          linksEl.appendChild(a);
        });
      }
    } else {
      linksEl.style.display = 'none';
    }
  }

  function remove() {
    if (state.panel) state.panel.remove();
    state.panel = null;
    state.lastKey = '';
  }

  function reset(opts) {
    opts = opts || {};
    state.title = opts.title || state.title || LANG('Auto Unlock', '自动解锁');
    state.status = '';
    state.badge = '';
    state.steps = [];
    state.result = '';
    state.links = [];
    state.finished = false;
    state.panelDismissed = false;
    state.extraBuilder = null;
    remove();
    configure(opts);
  }

  function configure(opts) {
    if (!opts) opts = {};
    if (opts.title !== undefined) state.title = opts.title == null ? '' : String(opts.title);
    if (opts.status !== undefined) state.status = opts.status == null ? '' : String(opts.status);
    if (opts.badge !== undefined) state.badge = opts.badge == null ? '' : String(opts.badge);
    if (opts.steps !== undefined) state.steps = Array.isArray(opts.steps) ? opts.steps : [];
    if (opts.result !== undefined) state.result = opts.result == null ? '' : String(opts.result);
    if (opts.links !== undefined) state.links = Array.isArray(opts.links) ? opts.links : [];
    if (opts.finished !== undefined) state.finished = !!opts.finished;
    render();
  }

  function mountExtra(builder) {
    state.extraBuilder = typeof builder === 'function' ? builder : null;
    const hadPanel = !!(state.panel && state.panel.isConnected);
    const panel = ensurePanel();
    if (!panel || !hadPanel || !state.extraBuilder) return;
    const extra = panel.querySelector('[data-extra]');
    if (!extra) return;
    extra.textContent = '';
    try { state.extraBuilder(extra); } catch (e) { console.warn('[UAU] panel extra failed', e); }
  }

  return {
    configure,
    reset,
    remove,
    mountExtra,
    render,
    makeButton(label) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = label;
      btn.style.cssText = 'width:100%;padding:8px 12px;border-radius:8px;border:1px solid #52525b;background:#27272a;color:#f4f4f5;font:12px/1.4 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer';
      return btn;
    },
  };
})();

// Client-Side Bypasses

if (CONFIG.WorkInk && location.hostname == "work.ink") {
  // work.ink
  const gmXhr = typeof GM !== "undefined" && GM.xmlHttpRequest ? GM.xmlHttpRequest.bind(GM) : typeof GM_xmlhttpRequest !== "undefined" ? GM_xmlhttpRequest : null,
    NATIVE_WEBSOCKET = unsafeWindow.WebSocket,
    TURNSTILE_SITEKEY = "0x4AAAAAAAJoXhmMXwq7jgK9",
    FCHAIN_POPUP_WAIT_MS = 0x2710,
    MODAL_CSS = {
      overlay: "position:fixed;top:0;left:0;width:100vw;height:100vh;background:rgba(0,0,0,0.7);display:flex;align-items:center;justify-content:center;z-index:999999;font-family:\"Roboto Mono\",monospace;padding:20px",
      box: "background:#1a1a1a;border:1px solid #3a3a3a;border-radius:12px;padding:30px;max-width:500px;width:100%;box-shadow:0 8px 32px rgba(0,0,0,0.8)",
      title: "color:#fff;margin:0 0 10px;font-size:1.3em;letter-spacing:1px",
      desc: "color:#aaa;margin:0 0 20px;font-size:0.95em;line-height:1.6",
      input: "width:100%;padding:12px;background:#0c0c0c;border:1px solid #2a2a2a;border-radius:6px;color:#fff;font-family:\"Roboto Mono\",monospace;font-size:0.95em;box-sizing:border-box;margin-bottom:15px",
      primaryBtn: "width:100%;padding:12px 24px;background:linear-gradient(180deg,#0077dd 0%,#0055aa 100%);border:none;border-radius:6px;color:#fff;font-family:\"Roboto Mono\",monospace;font-weight:600;font-size:0.9em;letter-spacing:1px;cursor:pointer"
    };

  function sleep(ms) {
    return new Promise(resolve => {
      return setTimeout(resolve, ms)
    })
  }

  function isLiveToken(token) {
    if (!token) {
      return !0x1
    }
    try {
      const parts = token.split("."),
        {
          exp
        } = JSON.parse(atob(parts[0x1]));
      return parts.length === 0x3 && typeof exp === "number" && Math.floor(Date.now() / 0x3e8) < exp
    } catch (e) {
      console.warn("[UAU] bad session token", e);
      return !0x1
    }
  }

  function saveToken(token, source) {
    localStorage.setItem("customerToken", token);
    localStorage.setItem("customerTokenSource", source)
  }

  function stripQuotes(text) {
    return String(text || "").trim().replace(new RegExp("^['\"`]|['\"`]$", "g"), "")
  }

  function parseUSCArg(item, name) {
    const match = String(item).match(new RegExp("^USC:" + name + "[ao]?\\(([\\s\\S]*)\\)$"));
    return match ? stripQuotes(match[0x1]) : null
  }

  function completeEngine(URL) {
    console.log("[OFFER_Engine]: Spoofed " + URL);
    try {
      const target = new window.URL(URL, document.baseURI);
      if (!["http:", "https:"].includes(target.protocol)) {
        throw new TypeError("Protocolo inv\xE1lido (solo http/https)")
      }
      return new Promise((resolve, reject) => {
        gmXhr({
          method: "GET",
          url: target.href,
          timeout: 0x3a98,
          headers: {
            Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
            "Sec-Fetch-User": "?1",
            "Sec-Fetch-Dest": "document",
            "Sec-Fetch-Mode": "navigate",
            "Sec-Fetch-Site": "cross-site",
            Referer: window.location.href
          },
          onload: response => {
            resolve({
              status: response.status,
              finalUrl: response.finalUrl || target.href,
              headers: response.responseHeaders || {},
              html: response.responseText || ""
            })
          },
          onerror: () => {
            return reject(new Error("Error de red"))
          },
          ontimeout: () => {
            return reject(new Error("Timeout"))
          }
        })
      })
    } catch (e) {
      reject(e)
    }
  }
  unsafeWindow.completeEngine = completeEngine;

  function makeModal(title, description) {
    const overlay = document.createElement("div");
    overlay.style.cssText = MODAL_CSS.overlay;
    const box = document.createElement("div");
    box.style.cssText = MODAL_CSS.box;
    const heading = document.createElement("h2");
    heading.style.cssText = MODAL_CSS.title;
    heading.textContent = title;
    const text = document.createElement("p");
    text.style.cssText = MODAL_CSS.desc;
    text.textContent = description;
    box.append(heading, text);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    return {
      overlay,
      box
    }
  }

  function showTextInputDialog(title, description) {
    return new Promise(resolve => {
      const {
        overlay,
        box
      } = makeModal(title, description), input = document.createElement("input");
      input.type = "text";
      input.style.cssText = MODAL_CSS.input;
      const button = document.createElement("button");
      button.textContent = LANG("CONTINUE", "继续");
      button.style.cssText = MODAL_CSS.primaryBtn;
      const submit = () => {
        const value = input.value.trim();
        if (!value) {
          return
        }
        overlay.remove();
        resolve(value)
      };
      input.onkeypress = event => {
        if (event.key === "Enter") {
          submit()
        }
      };
      button.onclick = submit;
      box.append(input, button);
      input.focus()
    })
  }

  function getTurnstile() {
    return [unsafeWindow.turnstile, window.turnstile].find(turnstile => {
      return typeof turnstile?.render === "function"
    })
  }

  function loadTurnstileScript() {
    return new Promise(resolve => {
      if (getTurnstile()) {
        resolve();
        return
      }
      const script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = !0x0;
      script.defer = !0x0;
      script.onerror = () => {
        return resolve()
      };
      script.onload = async () => {
        for (let tries = 0x0; tries < 0x64 && !getTurnstile(); tries++) await sleep(0x64);
        resolve()
      };
      document.head.appendChild(script)
    })
  }
  async function showTurnstileEmailDialog() {
    await loadTurnstileScript();
    return new Promise(resolve => {
      const {
        overlay,
        box
      } = makeModal(LANG("Account Expired - Register to Continue", "登录已过期 - 注册后继续"), LANG("Your work.ink login has expired, and they now require you to log in for every link you complete. Enter your email here; work.ink will send you a code, and you will enter it on the next page. This is completely \"offline\"; your email is not sent to any external server except work.ink.", "你的 work.ink 登录已过期，现在每次解锁都需要登录。在此输入邮箱；work.ink 会发送验证码，下一步输入即可。此操作完全在本地进行，邮箱仅发送给 work.ink，不会发往其他外部服务器。")), input = document.createElement("input");
      input.type = "email";
      input.placeholder = "your@email.com";
      input.style.cssText = MODAL_CSS.input;
      const mount = document.createElement("div");
      mount.style.cssText = "display:flex;justify-content:center;min-height:70px;margin-bottom:15px";
      const button = document.createElement("button");
      button.textContent = LANG("CONTINUE", "继续");
      button.style.cssText = MODAL_CSS.primaryBtn + ";opacity:0.5;cursor:not-allowed";
      let turnstileToken = null;
      const isReady = () => {
        return !!(input.value.trim() && turnstileToken)
      },
        refresh = () => {
          button.style.opacity = isReady() ? "1" : "0.5";
          button.style.cursor = isReady() ? "pointer" : "not-allowed"
        },
        setToken = token => {
          turnstileToken = token;
          refresh()
        };
      input.oninput = refresh;
      button.onclick = () => {
        if (!isReady()) {
          return
        }
        overlay.remove();
        resolve({
          email: input.value.trim(),
          turnstileToken
        })
      };
      box.append(input, mount, button);
      input.focus();
      const turnstile = getTurnstile();
      if (!turnstile) {
        const error = document.createElement("p");
        error.style.cssText = "color:#ff6b6b;font-size:0.85em;margin:0 0 15px";
        error.textContent = LANG("Failed to load the captcha. Reload the page and try again.", "验证码加载失败，请刷新页面重试。");
        box.insertBefore(error, mount);
        return
      }
      try {
        turnstile.render(mount, {
          sitekey: TURNSTILE_SITEKEY,
          action: "premium_login",
          callback: setToken,
          "expired-callback": () => {
            return setToken(null)
          },
          "error-callback": () => {
            return setToken(null)
          }
        })
      } catch (e) {
        console.warn("[UAU] turnstile render failed", e)
      }
    })
  }
  async function logIn(redirectUrl) {
    try {
      const {
        email,
        turnstileToken
      } = await showTurnstileEmailDialog(), sent = await (await fetch("https://work.ink/_api/v2/premium/sendLoginCode", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          email,
          turnstileToken
        })
      })).json();
      if (!sent.mailSent) {
        alert(LANG("Failed to send login code. Please try again.", "登录验证码发送失败，请重试。"));
        return
      }
      const code = await showTextInputDialog(LANG("Verify Email", "验证邮箱"), LANG("Check your email for a login code from Work.ink. Copy the code and paste it here.", "查收 Work.ink 发来的登录验证码，复制并粘贴到此处。")),
        login = await (await fetch("https://work.ink/_api/v2/premium/login", {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            code,
            email
          })
        })).json();
      if (!login.token) {
        alert(LANG("Login failed. Please try again.", "登录失败，请重试。"));
        return
      }
      saveToken(login.token, "user-generated");
      location.href = redirectUrl
    } catch (e) {
      console.warn("[UAU] login failed", e)
    }
  }

  function askBackend(payl, sessionId, version) {
    const query = new URLSearchParams({
      payl,
      pal: location.href,
      sid: sessionId,
      SST: !0x0
    });
    if (version) {
      query.set("UVA", version)
    }
    return fetch("" + CONFIG.CS_Workink_HST + "/api/clientSides/workink?" + query, {
      method: "GET",
      headers: {
        Accept: "text/event-stream"
      },
      cache: "no-store"
    })
  }
  async function readSSEStream(response) {
    const reader = response.body.getReader(),
      decoder = new TextDecoder,
      responses = [],
      messages = [];
    let buffer = "";
    try {
      for (; ;) {
        const {
          done,
          value
        } = await reader.read();
        if (done) {
          break
        }
        buffer += decoder.decode(value, {
          stream: !0x0
        });
        const lines = buffer.split("\n");
        buffer = lines.pop();
        for (const line of lines) {
          if (!line.startsWith("data: ")) {
            continue
          }
          try {
            const event = JSON.parse(line.slice(0x6));
            if (event.type === "r") {
              responses.push(event.pyl)
            } else {
              if (event.type === "m") {
                messages.push(event.msg)
              } else {
                if (event.type === "error") {
                  messages.push(LANG("ERROR: ", "错误：") + event.msg)
                } else {
                  if (event.type === "done") {
                    return {
                      responses,
                      messages
                    }
                  }
                }
              }
            }
          } catch (e) {
            console.warn("[UAU] bad server line", e)
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
    return {
      responses,
      messages
    }
  }
  async function followChain(url) {
    const target = stripQuotes(url);
    if (!target) {
      return target
    }
    document.getElementById("uau-fchain-box")?.remove();
    return new Promise(resolve => {
      const {
        overlay,
        box
      } = makeModal(LANG("Action required to proceed", "需要手动操作才能继续"), LANG("To proceed click the button, wait 10s and close it, nothing more", "点击按钮，等待 10 秒后关闭弹窗即可，无需其他操作"));
      overlay.id = "uau-fchain-box";
      overlay.style.background = "rgba(0,0,0,0.85)";
      const urlLine = document.createElement("div");
      urlLine.textContent = target;
      urlLine.style.cssText = "font-size:0.75em;color:#4ec9b0;margin-bottom:16px;word-break:break-all;max-height:60px;overflow:hidden";
      const button = document.createElement("button");
      button.textContent = LANG("OPEN AND CONTINUE", "打开并继续");
      button.style.cssText = MODAL_CSS.primaryBtn;
      const status = document.createElement("div");
      status.textContent = LANG("Waiting...", "等待中…");
      status.style.cssText = "font-size:0.8em;color:#aaa;margin-top:12px;line-height:1.5";
      box.append(urlLine, button, status);
      let popup = null,
        countdown = null,
        watcher = null;
      const setStatus = (text, isError) => {
        status.textContent = text;
        status.style.color = isError ? "#ff6b6b" : "#aaa"
      },
        isClosed = () => {
          return !popup || popup.closed
        },
        finish = () => {
          clearInterval(countdown);
          clearInterval(watcher);
          overlay.remove();
          let finalUrl = target;
          try {
            const current = popup?.location?.href;
            if (new RegExp("^https?:\\/\\/", "i").test(current)) {
              finalUrl = current
            }
          } catch (e) {
            console.warn("[UAU] popup url not readable", e)
          }
          resolve(finalUrl)
        },
        watchClose = () => {
          watcher ||= setInterval(() => {
            if (isClosed()) {
              finish()
            }
          }, 0x1f4)
        },
        askToClose = () => {
          button.disabled = !0x1;
          button.style.opacity = "1";
          button.style.cursor = "pointer";
          button.textContent = LANG("Pop-Up closed", "弹窗已关闭");
          setStatus(LANG("We cannot close the popup, please close it by yourself to continue", "无法自动关闭弹窗，请手动关闭后继续"));
          button.onclick = () => {
            if (!isClosed()) {
              popup.close()
            }
            if (isClosed()) {
              finish();
              return
            }
            setStatus(LANG("Pop-Up is still showing, close it to continue", "弹窗仍在显示，请关闭后继续"), !0x0);
            watchClose()
          };
          watchClose()
        };
      button.onclick = () => {
        const width = 0x1a4,
          height = 0x140,
          left = Math.max(0x0, window.screenX + (window.outerWidth - width) / 0x2),
          top = Math.max(0x0, window.screenY + (window.outerHeight - height) / 0x2);
        popup = window.open(target, "uau_followchain_popup", "width=" + width + ",height=" + height + ",left=" + left + ",top=" + top + ",menubar=no,toolbar=no,location=yes,status=no,resizable=yes,scrollbars=yes");
        if (!popup) {
          setStatus(LANG("The browser blocked the pop-up, please retry", "浏览器拦截了弹窗，请重试"), !0x0);
          return
        }
        popup.focus();
        button.disabled = !0x0;
        button.style.opacity = "0.5";
        button.style.cursor = "not-allowed";
        let remaining = FCHAIN_POPUP_WAIT_MS / 0x3e8;
        const showRemaining = () => {
          return setStatus(LANG("Pop-up is open, please wait ", "弹窗已打开，请等待 ") + remaining + LANG("s\u2026 don't close it yet", " 秒……请先不要关闭"))
        };
        showRemaining();
        countdown = setInterval(() => {
          remaining--;
          if (remaining > 0x0) {
            showRemaining()
          }
        }, 0x3e8);
        setTimeout(() => {
          clearInterval(countdown);
          popup.close();
          setTimeout(() => {
            if (!isClosed()) {
              askToClose();
              return
            }
            setStatus(LANG("Pop-up closed.", "弹窗已关闭。"));
            setTimeout(finish, 0x190)
          }, 0x1f4)
        }, FCHAIN_POPUP_WAIT_MS)
      }
    })
  }
  async function spoofOperaGX() {
    document.cookie = "__cf_bm=; expires=Thu, 01 Jan 2970 00:00:00 UTC; path=/; domain=.work.ink";
    await fetch("https://work.ink/_api/v2/affiliate/operaGX", {
      method: "HEAD"
    })["catch"](e => {
      return console.warn("[UAU] operaGX", e)
    });
    (async () => {
      for (; ;) {
        const response = await fetch("https://work.ink/_api/v2/callback/operaGX", {
          method: "POST",
          headers: {
            "User-Agent": "Opera Installer/1.0",
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            noteligible: !0x0
          })
        })["catch"](e => {
          return console.warn("[UAU] operaGX", e)
        });
        if (response?.status === 0xc8) {
          addConsoleMessage(LANG("OperaGX Forced! (method by skipped.lol)", "已强制 OperaGX 奖励（方法来自 skipped.lol）"));
          return
        }
        await sleep(0x0)
      }
    })()
  }

  function loadHCaptchaScript() {
    return new Promise(resolve => {
      if (window.hcaptcha) {
        resolve();
        return
      }
      const script = document.createElement("script");
      script.src = "https://js.hcaptcha.com/1/api.js?render=explicit";
      script.async = !0x0;
      script.defer = !0x0;
      script.onload = () => {
        return resolve()
      };
      script.onerror = () => {
        return resolve()
      };
      document.head.appendChild(script)
    })
  }

  let workInkDone = false;

  function workInkTitle() {
    return 'Work.ink ' + LANG('Auto Unlock', '自动解锁');
  }

  function createOverlay() {
    workInkDone = false;
    UAU_PANEL.reset({
      title: workInkTitle(),
      status: LANG('Starting sandbox...', '正在启动沙盒…'),
      steps: [{ name: LANG('Starting sandbox', '初始化沙盒'), state: 'loading' }],
    });
    UAU_PANEL.mountExtra((extra) => {
      const hcap = document.createElement('div');
      hcap.id = 'wk-hcaptcha-container';
      hcap.style.cssText = 'display:flex;justify-content:center;align-items:center;max-width:100%;min-height:0;margin:0 auto';
      const tcap = document.createElement('div');
      tcap.id = 'wk-turnstile-container';
      tcap.style.cssText = 'display:flex;justify-content:center;align-items:center;max-width:100%;min-height:0;margin:0 auto';
      const redirectBtn = UAU_PANEL.makeButton(LANG('Continue', '继续'));
      redirectBtn.id = 'uau-redirect-btn';
      redirectBtn.style.display = 'none';
      redirectBtn.onclick = () => {
        if (!unsafeWindow.wokeresponse) return;
        try {
          if (typeof GM_openInTab === 'function') GM_openInTab(unsafeWindow.wokeresponse, { active: true, insert: true });
          else unsafeWindow.open(unsafeWindow.wokeresponse, '_blank');
        } catch (e) {
          unsafeWindow.open(unsafeWindow.wokeresponse, '_blank');
        }
      };
      extra.append(hcap, tcap, redirectBtn);
    });
  }

  function addConsoleMessage(message) {
    let current = String(message == null ? '' : message);
    if (workInkDone) {
      return {
        get textContent() { return current; },
        set textContent(value) { current = String(value == null ? '' : value); },
      };
    }
    const paint = (text) => {
      current = text;
      UAU_PANEL.configure({
        title: workInkTitle(),
        status: text,
        steps: [{ name: text, state: 'loading' }],
      });
    };
    paint(current);
    return {
      get textContent() { return current; },
      set textContent(value) { paint(String(value == null ? '' : value)); },
    };
  }

  function startPremiumCountdown(seconds, prefix, suffix) {
    const text = addConsoleMessage("" + prefix + LANG("Waiting ", "等待 ") + seconds.toFixed(0x2) + LANG("s ", " 秒 ") + suffix + "."),
      end = Date.now() + seconds * 0x3e8,
      timer = setInterval(() => {
        const left = Math.max(0x0, (end - Date.now()) / 0x3e8);
        text.textContent = "" + prefix + LANG("Waiting ", "等待 ") + left.toFixed(0x2) + LANG("s ", " 秒 ") + suffix + ".";
        if (left <= 0x0) {
          clearInterval(timer)
        }
      }, 0x64)
  }
  async function showServerMessages(messages) {
    for (const message of messages) {
      const wait = parseUSCArg(message, "wait");
      if (wait) {
        await sleep(parseFloat(wait) * 0x3e8);
        continue
      }
      const countdown = message.match(new RegExp("Waiting ([\\d.]+)s (for the premium wall|before sending PMD|for the Start offer button|for work\\.ink response)", ""));
      countdown ? startPremiumCountdown(parseFloat(countdown[0x1]), message.slice(0x0, countdown.index), countdown[0x2]) : addConsoleMessage(message)
    }
  }
  async function runCommand(ws, command) {
    const destination = parseUSCArg(command, "setrep");
    if (destination !== null) {
      workInkDone = true;
      unsafeWindow.wokeresponse = destination;
      document.getElementById("uau-redirect-btn")?.style.setProperty("display", "inline-block");
      UAU_PANEL.configure({
        title: workInkTitle(),
        status: LANG("Unlocked. Click Continue to open the destination.", "已解锁。点击“继续”打开目标链接。"),
        steps: [{ name: LANG("Unlocked", "解锁成功"), state: "done" }],
        finished: true,
        links: [{ url: destination, final: true }],
      });
      ws.close();
      return
    }
    const chain = parseUSCArg(command, "FollowChain");
    if (chain !== null) {
      addConsoleMessage(LANG("FollowChain, click the button to continue: ", "FollowChain：点击按钮继续：") + chain);
      addConsoleMessage(LANG("FollowChain finished: ", "FollowChain 完成：") + (await followChain(chain)));
      return
    }
    if (command.startsWith("USC:startOperaGXSpoofing()")) {
      await spoofOperaGX();
      return
    }
    const code = command.match(new RegExp("^USC:eval\\(([\\s\\S]*)\\)$", ""))?.[0x1];
    if (!code) {
      return
    }
    try {
      eval(decodeURIComponent(code))
    } catch (e) {
      console.warn("[UAU] eval command failed", e)
    }
  }

  function readMonocleValue() {
    const input = document.querySelector('form.monocle-enriched input[name="monocle"]') ||
      document.querySelector('input[name="monocle"]');
    return input && input.value ? String(input.value).trim() : ""
  }

  function decodeWorkInkUserId(encoded) {
    const BASE = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
    if (!encoded) {
      return ""
    }
    let id = BASE.indexOf(encoded[0]);
    if (id < 0) {
      return ""
    }
    for (let i = 1; i < encoded.length; i++) {
      const digit = BASE.indexOf(encoded[i]);
      if (digit < 0) {
        return ""
      }
      id = 0x3e * id + digit
    }
    return String(id)
  }

  function buildWorkInkWsUrl(userId, monocle) {
    const parts = new URL(location.href).pathname.split("/").filter(Boolean),
      query = new URLSearchParams(location.search),
      custom = parts[1] || parts[0] || "",
      sr = query.get("sr") || "",
      customerToken = localStorage.getItem("customerToken") || "";
    const params = new URLSearchParams({
      userId: String(userId),
      custom,
      referrer: "https://work.ink/",
      toLink: "",
      serverOverride: sr,
      customerSessionToken: customerToken,
      monocleAssessment: monocle
    });
    return "wss://work.ink/_api/v2/ws?" + params.toString()
  }

  function captureMonocle() {
    return new Promise(resolve => {
      const PageWS = unsafeWindow.WebSocket;
      let finished = false,
        pollTimer = null,
        stopTimer = null;

      function stop() {
        if (pollTimer) {
          clearInterval(pollTimer);
          pollTimer = null
        }
        if (stopTimer) {
          clearTimeout(stopTimer);
          stopTimer = null
        }
        unsafeWindow.WebSocket = NATIVE_WEBSOCKET
      }

      function finish(result) {
        if (finished) {
          return
        }
        finished = true;
        stop();
        resolve(result)
      }

      function HookedWS(url, protocols) {
        const href = String(url);
        if (href.includes("monocleAssessment")) {
          const token = new URL(href, location.href).searchParams.get("monocleAssessment") || "";
          if (token) {
            finish({
              monocle: token,
              wsUrl: href
            })
          }
          // Swallow the page's own socket while we wait for the real token.
          return {
            readyState: 0x3,
            onopen: null,
            onclose: null,
            onmessage: null,
            onerror: null,
            ["send"]() { },
            ["close"]() { },
            ["addEventListener"]() { },
            ["removeEventListener"]() { }
          }
        }
        const ws = protocols !== void 0x0 ? new PageWS(url, protocols) : new PageWS(url),
          token = new URL(url, location.href).searchParams.get("customerSessionToken");
        if (isLiveToken(token) && token !== localStorage.getItem("customerToken")) {
          saveToken(token, "socket-captured")
        }
        return ws
      }
      HookedWS.prototype = PageWS.prototype;
      for (const state of ["CONNECTING", "OPEN", "CLOSING", "CLOSED"]) HookedWS[state] = PageWS[state];
      unsafeWindow.WebSocket = HookedWS;

      function pollMonocle() {
        if (finished) {
          return
        }
        const value = readMonocleValue();
        if (value) {
          finish({
            monocle: value,
            wsUrl: ""
          })
        }
      }
      pollMonocle();
      pollTimer = setInterval(pollMonocle, 0xc8);
      stopTimer = setTimeout(() => {
        if (finished) {
          return
        }
        finished = true;
        stop();
        resolve({})
      }, 0xafc8)
    })
  }

  function isCloudflareChallenge() {
    return new Promise(resolve => {
      const timer = setInterval(() => {
        if (!document.head) {
          return
        }
        clearInterval(timer);
        const text = (document.head.innerText || "").toLowerCase();
        resolve(text.includes("just a mome") || text.includes("just a second"))
      }, 0x64)
    })
  }
  async function runLinkPhase() {
    let notifyo1 = "Starting Sandbox...";
    const capture = captureMonocle();
    try {
      notifyo1 = "Fetching UserID...";
      const html = await (await fetch(location.href)).text(),
        routeParts = new URL(location.href).pathname.split("/").filter(Boolean);
      let userId = html.match(new RegExp("f_user_id\\s*:\\s*[\"']?(\\d+)[\"']?", ""))?.[0x1];
      if (!userId) {
        userId = decodeWorkInkUserId(routeParts[0] || "")
      }
      notifyo1 = "UserID :" + userId;
      if (!userId) {
        location.reload();
        return
      }
      notifyo1 = "WS Lib hooked! waiting for Monocle to complete...";
      let {
        monocle,
        wsUrl
      } = await Promise.race([capture, sleep(0xea60).then(() => {
        return {}
      })]);
      if (!monocle) {
        const tries = Number(sessionStorage.getItem("uau_monocle_tries") || "0") + 0x1;
        sessionStorage.setItem("uau_monocle_tries", String(tries));
        if (tries > 0x5) {
          alert(LANG("Couldn't get a monocle token, retry later", "获取 monocle 令牌失败，请稍后重试"));
          return
        }
        alert(LANG("Empty mono, retrying (", "monocle 为空，正在重试（") + tries + "/5)");
        location.reload();
        return
      }
      if (!wsUrl) {
        wsUrl = buildWorkInkWsUrl(userId, monocle)
      }
      sessionStorage.removeItem("uau_monocle_tries");
      notifyo1 = "Monocle obtained! redirecting to safe VM...";
      location.href = "https://work.ink/cdn-cgi/trace?a=" + encodeURIComponent(location.href) + "&mncleV=" + encodeURIComponent(monocle) + "&wsUrl=" + encodeURIComponent(wsUrl)
    } catch (e) {
      console.warn("[UAU] link phase failed", e);
      location.reload()
    }
  }
  async function runSandbox(pageUrl, monocle, wsUrl) {
    document.body.innerHTML = "";
    document.title = LANG("STARTING Sandbox...", "正在启动沙盒…");
    setTimeout(() => {
      document.title = "TRW-Sandbox"
    }, 0xbb8);
    const page = new URL(pageUrl);
    history.replaceState(null, "", page.pathname + page.search);
    unsafeWindow.wokeresponse = null;
    const sessionId = crypto.randomUUID();
    await loadHCaptchaScript();
    createOverlay();
    const ws = new WebSocket(wsUrl),
      sentTokens = new Set,
      pending = [];
    let ready = !0x1,
      tokenRejected = !0x1,
      queue = Promise.resolve();

    function runInOrder(task) {
      const queuedAt = performance.now(),
        run = () => {
          const waited = performance.now() - queuedAt;
          if (waited > 0xbb8) {
            addConsoleMessage(LANG("Delayed ", "处理 work.ink 延迟 ") + Math.round(waited / 0x3e8) + LANG("s processing work.ink", " 秒"))
          }
          return task()
        };
      queue = queue.then(run, run);
      return queue
    }

    function rejectToken() {
      if (tokenRejected) {
        return
      }
      tokenRejected = !0x0;
      addConsoleMessage(LANG("Session token rejected! grabbing a fresh monocle...", "会话令牌被拒绝！正在重新获取 monocle…"));
      ws.close();
      localStorage.removeItem("customerToken");
      localStorage.setItem("customerTokenSource", "rejected");
      location.href = pageUrl
    }
    async function sendItems(items) {
      for (const [index, item] of items.entries()) {
        const wait = parseUSCArg(item, "wait");
        if (wait) {
          setTimeout(() => {
            return sendItems(items.slice(index + 0x1))
          }, parseFloat(wait) * 0x3e8);
          return
        }
        if (item.startsWith("USC:invalidSession()")) {
          rejectToken();
          return
        }
        item.startsWith("USC:") ? await runCommand(ws, item) : ws.send(item)
      }
    }
    async function handleResponse(response) {
      if (!response.ok) {
        return
      }
      const {
        responses,
        messages
      } = await readSSEStream(response);
      await showServerMessages(messages);
      await sendItems(responses)
    }
    async function sendCommand(payl) {
      const response = await askBackend(payl, sessionId);
      await runInOrder(() => {
        return handleResponse(response)
      })
    }

    function relayFrame(frame) {
      return runInOrder(async () => {
        try {
          await handleResponse(await askBackend(encodeURIComponent(frame), sessionId, CONFIG.UVersion))
        } catch (e) {
          console.warn("[UAU] backend error", e)
        }
      })
    }

    function sendToken(prefix, token) {
      if (!token || sentTokens.has(token)) {
        return
      }
      sentTokens.add(token);
      sendCommand(prefix + token)
    }
    let widgetId = null,
      hcaptchaHandler = null;
    Object.defineProperty(unsafeWindow, "onHCaptcha", {
      configurable: !0x0,
      get: () => {
        return hcaptchaHandler
      },
      ["set"](callback) {
        hcaptchaHandler = token => {
          sendToken("HCTKA:", token || window.hcaptcha?.getResponse(widgetId));
          callback(token)
        }
      }
    });
    unsafeWindow.onHCaptcha = () => { };
    unsafeWindow.loadHCaptcha = sitekey => {
      if (!window.hcaptcha || !document.getElementById("wk-hcaptcha-container")) {
        return
      }
      try {
        if (widgetId !== null) {
          window.hcaptcha.remove(widgetId)
        }
        widgetId = window.hcaptcha.render("wk-hcaptcha-container", {
          sitekey,
          callback: "onHCaptcha",
          "error-callback": "onHCaptchaError"
        })
      } catch (e) {
        console.warn("[UAU] hCaptcha render failed", e)
      }
    };
    unsafeWindow.onHCaptchaError = error => {
      return addConsoleMessage(LANG("hCaptcha error: ", "hCaptcha 错误：") + (error?.error_code || LANG("unknown", "未知")))
    };
    unsafeWindow.onTurnstile = token => {
      if (!token || sentTokens.has(token)) {
        return
      }
      try {
        unsafeWindow.turnstile?.remove()
      } catch (e) {
        console.warn("[UAU] turnstile remove failed", e)
      }
      sendToken("TTTKA:", token)
    };
    unsafeWindow.onRecaptcha = token => {
      return sendCommand("RCTKA:" + token)
    };
    unsafeWindow.uauSend = frame => {
      return ws.send(frame)
    };
    unsafeWindow.onUAUOfferClick = url => {
      return sendCommand("OFFCLK:" + url)
    };
    unsafeWindow.onUAUTsClick = mon => {
      return sendCommand("OFFTS:" + mon)
    };
    ws.onopen = async () => {
      addConsoleMessage(LANG("WebSocket connection established", "WebSocket 已连接"));
      await sendCommand("SMNCADV:" + monocle);
      ready = !0x0;
      while (pending.length) await relayFrame(pending.shift())
    };
    ws.onmessage = event => {
      if (typeof event.data !== "string") {
        return
      }
      ready ? relayFrame(event.data) : pending.push(event.data)
    };
    ws.onerror = () => {
      return addConsoleMessage(LANG("WebSocket error occurred", "WebSocket 发生错误"))
    };
    ws.onclose = event => {
      return addConsoleMessage(LANG("Connection closed: ", "连接已关闭：") + event.code)
    }
  } (async () => {
    if (await isCloudflareChallenge()) {
      return
    }
    if (!location.href.includes("cdn-cgi/trace")) {
      await runLinkPhase();
      return
    }
    const query = new URLSearchParams(location.search),
      pageUrl = query.get("a"),
      monocle = query.get("mncleV"),
      wsUrl = query.get("wsUrl");
    if (!pageUrl?.startsWith("https://work.ink/") || !monocle || !wsUrl) {
      return
    }
    if (!isLiveToken(localStorage.getItem("customerToken"))) {
      await logIn(pageUrl);
      return
    }
    await runSandbox(pageUrl, monocle, wsUrl)
  })();
  return
}

if (CONFIG.LootLabs && location.href.includes("/s?")) {
  // LootLabs (/s? might fail in some search engines, modify if you want)
  var xyznigga, currentUrid = null,
    currentCat = null,
    currentTid = null,
    captchaSolved = !0x1,
    overlayCreated = !0x1,
    requestCount = 0x0,
    zIndexInterval = null,
    pendingCaptchaSrc = null;
  const gmXhr = typeof GM !== "undefined" && GM.xmlHttpRequest ? GM.xmlHttpRequest.bind(GM) : typeof GM_xmlhttpRequest !== "undefined" ? GM_xmlhttpRequest : null;

  // LootLabs anti-adblock gate: remove its modal and any element pointing at block.png.
  function removeAdblockGate() {
    const RELOAD = /document\.location\.reload\(\)/i;
    const walk = (root) => {
      if (!root || !root.querySelectorAll) return;
      let els;
      try { els = root.querySelectorAll('*'); } catch (e) { return; }
      for (const el of els) {
        const ownText = Array.prototype.filter.call(el.childNodes || [], (n) => n.nodeType === 3)
          .map((n) => n.nodeValue || "").join(" ");
        const hasReload = RELOAD.test(el.getAttribute("onclick") || "") ||
          (el.getAttribute("class") || "").toLowerCase() === "reload";
        const img = el.tagName === "IMG" ? el : el.querySelector && el.querySelector('img[src*="block.png"]');
        if ((img && /block\.png/i.test(img.getAttribute("src") || "")) ||
            (hasReload && (/disable your adblocker/i.test(ownText) || /please disable/i.test(el.textContent || "")))) {
          el.remove();
        }
      }
      let frames;
      try { frames = root.querySelectorAll('iframe'); } catch (e) { return; }
      for (const frame of frames) {
        let doc;
        try { doc = frame.contentDocument; } catch (e) { continue; }
        if (doc) walk(doc);
      }
    };
    walk(document);
  }
  new MutationObserver(removeAdblockGate).observe(document.documentElement || document, {
    childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class", "src", "onclick"]
  });
  removeAdblockGate();

  function xorDecrypt(b64, keyLen) {
    keyLen = keyLen || 0x5;
    try {
      const clean = b64.trim().replace(new RegExp("[^A-Za-z0-9+/=]", "g"), ""),
        raw = atob(clean),
        bytes = new Uint8Array(raw.length);
      for (let i = 0x0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      const key = bytes.slice(0x0, keyLen),
        cipher = bytes.slice(keyLen),
        plain = new Uint8Array(cipher.length);
      for (let i = 0x0; i < cipher.length; i++) plain[i] = cipher[i] ^ key[i % keyLen];
      return new TextDecoder("utf-8").decode(plain).trim()
    } catch (e) {
      console.error("[UAU] Decrypt Error:", e);
      return b64.trim()
    }
  }

  function grabCaptchaUrid() {
    try {
      if (unsafeWindow.URID) {
        return String(unsafeWindow.URID)
      }
    } catch (e) { }
    const html = document.documentElement && document.documentElement.innerHTML || "",
      m = html.match(new RegExp("var\\s+URID\\s*=\\s*[\"']([^\"']+)[\"']", ""));
    if (m) {
      return m[0x1]
    }
    return new URLSearchParams(location.search).get("urid") || ""
  }

  function grabTurnstileAttrs() {
    const el = document.querySelector(".cf-turnstile");
    if (!el) {
      return null
    }
    return {
      sitekey: el.getAttribute("data-sitekey") || "0x4AAAAAAEO6tvECK-X4VCvq",
      theme: el.getAttribute("data-theme") || "dark",
      action: el.getAttribute("data-action") || "unlock",
      cdata: el.getAttribute("data-cdata") || "",
      callback: el.getAttribute("data-callback") || "onToken",
      expired: el.getAttribute("data-expired-callback") || "onExpired",
      error: el.getAttribute("data-error-callback") || "onError",
      timeout: el.getAttribute("data-timeout-callback") || "onExpired"
    }
  }

  function bootCaptchaIframe() {
    if (window === window.top) {
      return
    }

    function stripToTurnstile(attrs, urid) {
      const s = document.createElement("script");
      s.textContent = "(" + function (attrs, urid) {
        var TOKEN = null,
          SENT = !0x1;
        document.documentElement.style.cssText = "width:100%;height:100%;";
        document.body.innerHTML = "";
        document.body.style.cssText = "margin:0;padding:0;background:transparent;display:flex;align-items:center;justify-content:center;width:100%;height:100%;overflow:hidden";
        var wrap = document.createElement("div");
        wrap.id = "turnstile-container";
        wrap.style.cssText = "pointer-events:auto;display:flex;justify-content:center;align-items:center;width:100%;max-width:320px;min-height:70px";
        document.body.appendChild(wrap);
        window.onExpired = function () {
          TOKEN = null;
          SENT = !0x1
        };
        window.onError = function () {
          TOKEN = null;
          SENT = !0x1
        };
        window.onToken = function (token) {
          TOKEN = token;
          if (!TOKEN || SENT) {
            return
          }
          SENT = !0x0;
          fetch("/captcha/verify", {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              urid: urid,
              token: TOKEN
            })
          }).then(function (r) {
            if (r.ok) {
              try {
                parent.postMessage("ok", "*");
                parent.postMessage({
                  solved: !0x0,
                  status: "ok",
                  success: !0x0,
                  type: "captcha_solved",
                  event: "captcha_complete",
                  urid: urid
                }, "*")
              } catch (e) { }
            } else {
              SENT = !0x1;
              TOKEN = null;
              if (window.turnstile) {
                window.turnstile.reset()
              }
            }
          })["catch"](function () {
            SENT = !0x1;
            TOKEN = null
          })
        };

        function render() {
          if (!window.turnstile || !window.turnstile.render) {
            setTimeout(render, 0x32);
            return
          }
          wrap.innerHTML = "";
          var opts = {
            sitekey: attrs.sitekey,
            theme: attrs.theme,
            action: attrs.action,
            callback: window.onToken,
            "expired-callback": window.onExpired,
            "error-callback": window.onError,
            "timeout-callback": window.onExpired
          };
          if (attrs.cdata) {
            opts.cData = attrs.cdata
          }
          window.turnstile.render(wrap, opts)
        }
        if (window.turnstile && window.turnstile.render) {
          try {
            window.turnstile.remove()
          } catch (e) { }
          render()
        } else {
          var ts = document.createElement("script");
          ts.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
          ts.async = !0x0;
          ts.onload = render;
          document.head.appendChild(ts)
        }
      } + ")(" + JSON.stringify(attrs) + "," + JSON.stringify(urid) + ")";
      document.documentElement.appendChild(s);
      s.remove()
    }

    function waitPage(n) {
      n = n || 0x0;
      const attrs = grabTurnstileAttrs(),
        urid = grabCaptchaUrid();
      if (attrs && attrs.sitekey && urid) {
        stripToTurnstile(attrs, urid);
        return
      }
      if (n > 0x50) {
        stripToTurnstile(attrs || {
          sitekey: "0x4AAAAAAEO6tvECK-X4VCvq",
          theme: "dark",
          action: "unlock",
          cdata: ""
        }, urid || new URLSearchParams(location.search).get("urid") || "");
        return
      }
      setTimeout(function () {
        waitPage(n + 0x1)
      }, 0x32)
    }
    document.body ? waitPage(0x0) : document.addEventListener("DOMContentLoaded", function () {
      waitPage(0x0)
    }, {
      once: !0x0
    })
  }
  if (location.hostname.includes("nerventualken.com") && location.pathname.indexOf("/captcha") !== -0x1) {
    bootCaptchaIframe()
  } else {
    if (!location.hostname.includes("nerventualken.com")) {
      (function () {
        "use strict";
        const originalFetch1 = unsafeWindow.fetch;
        unsafeWindow.fetch = async function (input, init = {}) {
          if (typeof input !== "string" && !(input instanceof Request)) {
            return originalFetch1(input, init)
          }
          const url = input instanceof Request ? input.url : input,
            method = (init.method || (input instanceof Request ? input.method : "GET")).toUpperCase();
          if (method !== "POST" || !url.endsWith("/tc")) {
            return originalFetch1(input, init)
          }
          let body = init.body || (input instanceof Request ? await input.clone().text() : null);
          if (!body) {
            return originalFetch1(input, init)
          }
          let modified = !0x1,
            newBody;
          try {
            const jsonBody = JSON.parse(body);
            if (jsonBody && typeof jsonBody === "object") {
              if ("max_tasks" in jsonBody) {
                jsonBody.max_tasks = 0x1;
                jsonBody.num_of_tasks = "1";
                jsonBody.bl = [0x12, 0x2, 0x21, 0x7, 0x15, 0x31];
                jsonBody.tier_id = "0";
                jsonBody.taboola_user_sync = "0";
                modified = !0x0
              }
              newBody = JSON.stringify(jsonBody)
            }
          } catch (e) { }
          const doFetch = modified ? originalFetch1(input instanceof Request ? input : url, {
            ...init,
            body: newBody,
            headers: {
              ...init.headers,
              "Content-Type": "application/json"
            }
          }) : originalFetch1(input, init),
            response = await doFetch;
          try {
            const clone = response.clone(),
              text = await clone.text();
            if (text.includes("auto_complete_seconds")) {
              const match = text.match(new RegExp("auto_complete_seconds[\"']?\\s*:\\s*(\\d+)", ""));
              if (match) {
                const numStr = match[0x1];
                numStr.length >= 0x2 ? xyznigga = parseInt(numStr.slice(0x0, numStr.length === 0x2 ? 0x1 : 0x2)) : xyznigga = parseInt(numStr);
                console.log("xyznigga =", xyznigga)
              }
            }
          } catch (e) { }
          return response
        }
      })();

      function removeLootlabsCaptchaIframes() {
        const wrap = document.getElementById("uau-captcha-wrap"),
          iframe = document.getElementById("uau-captcha-iframe");
        [iframe, wrap].forEach(el => {
          if (!el || !el.parentNode) {
            return
          }
          el.style.transition = "opacity .25s ease, max-height .3s ease, margin .3s ease";
          el.style.opacity = "0";
          el.style.maxHeight = "0";
          el.style.margin = "0";
          el.style.overflow = "hidden";
          el.style.pointerEvents = "none";
          setTimeout(() => {
            return el.remove()
          }, 0x12c)
        })
      }

      function onCaptchaDone() {
        if (captchaSolved) {
          removeLootlabsCaptchaIframes();
          return
        }
        captchaSolved = !0x0;
        removeLootlabsCaptchaIframes();
        const statusEl = document.getElementById("captcha-status");
        if (statusEl) {
          statusEl.textContent = LANG("captcha solved", "验证码已通过");
          statusEl.style.color = "#00ff88";
          statusEl.classList.add("uau-status-ok")
        }
        UAU_PANEL.configure({
          title: lootTitle(),
          status: LANG("Captcha solved, waiting for unlock result...", "验证码已通过，正在等待解锁结果…"),
          steps: [
            { name: LANG("Captcha", "验证码"), state: "done" },
            { name: LANG("Waiting for unlock result", "等待解锁结果"), state: "loading" },
          ],
        });
        if (currentUrid) {
          fetch("https://nerventualken.com/td?ac=captcha&urid=" + currentUrid + "&=&cat=" + currentCat + "&tid=" + currentTid)
        }
      }

      function bindLootlabsIframeSolvedListener() {
        function onMsg(e) {
          if (!e.origin || !String(e.origin).includes("nerventualken.com")) {
            return
          }
          const d = e.data;
          console.log("[Lootlabs-Bypass] Message from iframe:", d);
          const solved = d === "ok" || d === "solved" || d === !0x0 || d && typeof d === "object" && (d.solved === !0x0 || d.status === "ok" || d.success === !0x0 || d.type === "captcha_solved" || d.event === "captcha_complete");
          if (solved) {
            onCaptchaDone();
            window.removeEventListener("message", onMsg);
            try {
              unsafeWindow.removeEventListener("message", onMsg)
            } catch (err) { }
          }
        }
        window.addEventListener("message", onMsg);
        try {
          unsafeWindow.addEventListener("message", onMsg)
        } catch (err) { }
      }

      function lootTitle() {
        return 'LootLabs ' + LANG('Auto Unlock', '自动解锁');
      }

      function mountCaptchaIframe() {
        if (captchaSolved) {
          return
        }
        const wrap = document.getElementById("uau-captcha-wrap");
        if (!wrap) {
          return
        }
        wrap.innerHTML = "";
        const iframe = document.createElement("iframe");
        iframe.id = "uau-captcha-iframe";
        iframe.setAttribute("allow", "netinfo; publickey-credentials-get *");
        iframe.referrerPolicy = "no-referrer";
        iframe.style.cssText = "display:block;width:100%;max-width:280px;height:110px;border:0;background:transparent;pointer-events:auto;overflow:hidden;margin:0 auto";
        const urid = currentUrid || "";
        iframe.src = pendingCaptchaSrc || "https://nerventualken.com/captcha?urid=" + encodeURIComponent(urid);
        wrap.appendChild(iframe);
        const statusEl = document.getElementById("captcha-status");
        if (statusEl) {
          statusEl.textContent = LANG("complete the captcha to continue...", "请完成验证码以继续…");
          statusEl.style.color = "#ffaa00"
        }
        if (!captchaSolved) {
          UAU_PANEL.configure({
            title: lootTitle(),
            status: LANG("Complete the captcha to continue...", "请完成验证码以继续…"),
            steps: [{ name: LANG("Waiting for captcha", "等待验证码"), state: "loading" }],
          });
        }
      }

      function createUAUOverlay(captchaSrc) {
        if (captchaSrc) {
          pendingCaptchaSrc = captchaSrc
        }
        if (overlayCreated) {
          if (captchaSrc) {
            mountCaptchaIframe()
          }
          return
        }
        overlayCreated = !0x0;
        UAU_PANEL.reset({
          title: lootTitle(),
          status: LANG("Processing loot-links URL client-side...", "正在客户端处理 loot-links 链接…"),
          steps: [{ name: LANG("Loading captcha", "加载验证码"), state: "loading" }],
        });
        UAU_PANEL.mountExtra((extra) => {
          const captchaStatus = document.createElement("div");
          captchaStatus.id = "captcha-status";
          captchaStatus.textContent = LANG("loading captcha...", "正在加载验证码…");
          captchaStatus.style.cssText = "font-size:11px;color:#ffaa00;text-align:left";
          const countRow = document.createElement("div");
          countRow.style.cssText = "font-size:11px;color:#a1a1aa";
          countRow.append(document.createTextNode(LANG("Server requests: ", "服务器请求：")));
          const count = document.createElement("span");
          count.id = "wkest-count";
          count.textContent = "0/" + (xyznigga || "?");
          countRow.appendChild(count);
          const captchaWrap = document.createElement("div");
          captchaWrap.id = "uau-captcha-wrap";
          captchaWrap.style.cssText = "display:flex;justify-content:center;align-items:center;width:100%;min-height:0;pointer-events:auto";
          const redirectBtn = UAU_PANEL.makeButton(LANG("Continue", "继续"));
          redirectBtn.id = "uau-redirect-btn";
          redirectBtn.style.display = "none";
          redirectBtn.onclick = () => {
            if (unsafeWindow.wokeresponse) {
              unsafeWindow.location.replace(unsafeWindow.wokeresponse)
            }
          };
          extra.append(captchaStatus, countRow, captchaWrap, redirectBtn);
        });
        bindLootlabsIframeSolvedListener();
        mountCaptchaIframe();
      }

      function updateWKestCount() {
        const counter = document.getElementById("wkest-count");
        if (counter) {
          counter.textContent = "" + requestCount + "/" + (xyznigga || "?")
        }
      }

      function showRedirectButton(url) {
        unsafeWindow.wokeresponse = url;
        const btn = document.getElementById("uau-redirect-btn");
        if (btn) {
          btn.style.display = "inline-block"
        }
        const steps = [];
        if (captchaSolved) steps.push({ name: LANG("Captcha", "验证码"), state: "done" });
        steps.push({ name: LANG("Unlocked", "解锁成功"), state: "done" });
        UAU_PANEL.configure({
          title: lootTitle(),
          status: LANG("Unlocked. Click Continue to open the destination.", "已解锁。点击“继续”打开目标链接。"),
          steps,
          finished: true,
          links: [{ url, final: true }],
        });
      }
      console.log("[UAU]: Started!");
      const originalFetch = unsafeWindow.fetch;
      unsafeWindow.fetch = async function (...args) {
        const [resource, opts = {}] = args, url = typeof resource === "string" ? resource : resource.url;
        if (url.includes("/tc")) {
          let bodyParsed = null;
          if (opts.body) {
            try {
              bodyParsed = typeof opts.body === "string" ? JSON.parse(opts.body) : opts.body
            } catch (_) { }
          }
          try {
            const response = await originalFetch(...args),
              data = await response.clone().json();
            console.log("[UAU]: Intercepted TC!");
            let captchaTask = null,
              captchaUrl = null;
            if (Array.isArray(data)) {
              captchaTask = data.find(e => {
                return e && typeof e.ad_url === "string" && e.ad_url.includes("nerventualken.com/captcha")
              });
              if (captchaTask) {
                console.log("[UAU]: Found captcha task \u2192", captchaTask);
                currentUrid = captchaTask.urid || currentUrid;
                currentCat = captchaTask.task_id || currentCat;
                captchaUrl = captchaTask.ad_url;
                if (captchaUrl.startsWith("//")) {
                  captchaUrl = "https:" + captchaUrl
                }
                if (!captchaUrl.startsWith("http")) {
                  captchaUrl = "https://nerventualken.com/captcha?urid=" + captchaTask.urid
                }
              } else {
                console.warn("[UAU]: No captcha task found in /tc response")
              }
              data.filter(e => {
                return typeof e?.postback_url === "string"
              }).forEach(e => {
                console.log("PBack done for " + e.postback_url);
                gmXhr ? gmXhr({
                  url: e.postback_url,
                  method: "GET"
                }) : fetch(e.postback_url)["catch"](() => { })
              })
            }
            if (Array.isArray(data) && data.length > 0x0) {
              const task = captchaTask || data[0x0],
                {
                  urid: uid,
                  task_id: cat,
                  action_pixel_url: pixelUrl,
                  session_id: sid
                } = task;
              currentUrid = uid;
              currentCat = cat;
              const session = sid || bodyParsed?.session || unsafeWindow.p?.SESSION || unsafeWindow.conf_rew?.session || "",
                scKey = typeof unsafeWindow.KEY !== "undefined" ? unsafeWindow.KEY : unsafeWindow.conf_rew?.key || bodyParsed?.rkey || unsafeWindow.p?.KEY || "";
              currentTid = typeof unsafeWindow.TID !== "undefined" ? unsafeWindow.TID : unsafeWindow.conf_rew?.cd || bodyParsed?.tid || unsafeWindow.p?.TID || "0";
              if (!captchaUrl) {
                captchaUrl = "https://nerventualken.com/captcha?urid=" + encodeURIComponent(currentUrid || "")
              }
              setTimeout(() => {
                createUAUOverlay(captchaUrl)
              }, 0x190);
              data.forEach((t, i) => {
                if (t.task_id) {
                  fetch("https://enaightdecipie.com/?event=task_clicked&session_id=" + t.task_id + "&info=" + (i + 0x1))["catch"](() => { })
                }
              });
              const shard = parseInt(String(uid).slice(-0x5)) % 0x3;
              console.log("[UAU]: Started WS...");
              const wsDoma = typeof unsafeWindow.INCENTIVE_SERVER_DOMAIN !== "undefined" ? unsafeWindow.INCENTIVE_SERVER_DOMAIN : "onsultingco.com",
                beDoma = typeof unsafeWindow.INCENTIVE_SYNCER_DOMAIN !== "undefined" ? unsafeWindow.INCENTIVE_SYNCER_DOMAIN : "nismscoldnesfspu.org",
                isLoot = location.href.includes("loot") ? "1" : "0",
                wsUrl = "wss://" + shard + "." + wsDoma + "/c?uid=" + uid + "&cat=" + cat + "&key=" + scKey + "&session_id=" + session + "&is_loot=" + isLoot + "&tid=" + currentTid,
                ws = new WebSocket(wsUrl);
              let pingInterval;
              ws.onopen = () => {
                pingInterval = setInterval(() => {
                  ws.send("0");
                  requestCount++;
                  updateWKestCount()
                }, 0x2710)
              };
              ws.onclose = () => {
                console.log("ws closed");
                const el = document.getElementById("wkest-count");
                if (el) {
                  el.textContent = LANG("Done!", "已完成！")
                }
                clearInterval(pingInterval)
              };
              ws.onerror = () => {
                console.log("ws error");
                const el = document.getElementById("wkest-count");
                if (el) {
                  el.textContent = LANG("websocket error! please refresh the page", "WebSocket 错误！请刷新页面")
                }
                clearInterval(pingInterval)
              };
              ws.onmessage = e => {
                console.log("[UAU]: WS Message:", e.data);
                if (typeof e.data === "string" && e.data.startsWith("r:")) {
                  const encrypted = e.data.replace(new RegExp("^r:", ""), "").trim(),
                    dest = xorDecrypt(encrypted, 0x5);
                  ws.close();
                  if (dest.startsWith("http")) {
                    showRedirectButton(dest)
                  }
                }
              };
              if (navigator.sendBeacon) {
                navigator.sendBeacon("https://" + shard + "." + wsDoma + "/st?uid=" + uid + "&cat=" + cat)
              }
              if (pixelUrl) {
                fetch(pixelUrl.startsWith("//") ? "https:" + pixelUrl : pixelUrl)["catch"](() => { })
              }
              fetch("https://" + beDoma + "/td?ac=auto_complete&urid=" + uid + "&cat=" + cat + "&tid=" + currentTid)["catch"](() => { })
            } else {
              setTimeout(() => {
                createUAUOverlay(captchaUrl || void 0x0)
              }, 0x190)
            }
            return response
          } catch (err) {
            console.error("Bypass error:", err);
            return originalFetch(...args)
          }
        }
        return originalFetch(...args)
      }
    }
  }
  return
}
if (location.href.includes("red-square") || location.href.includes("kys.linkvertise")) {
  (function () {
    const TARGET = '/api/v1/securityFileID';
    const API_BASE = 'https://trw.lat';
    const BYPASS_ENDPOINT = '/api/brick/BypassVM';

    const BRIDGE_ID = 'r' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    const BRIDGE_REQ = BRIDGE_ID + 'q';
    const BRIDGE_RES = BRIDGE_ID + 's';
    const ERR_FLAG = '\u0000E:';
    const END_FLAG = '\u0000X';

    const gmRequest = (typeof GM !== 'undefined' && GM.xmlHttpRequest)
      ? GM.xmlHttpRequest.bind(GM)
      : (typeof GM_xmlhttpRequest !== 'undefined' ? GM_xmlhttpRequest : null);

    const fireBridge = function (name, detail) {
      try {
        const bridgeEvent = document.createEvent('CustomEvent');
        bridgeEvent.initCustomEvent(name, false, false, detail);
        document.dispatchEvent(bridgeEvent);
      } catch (e) { }
    };

    const requestStream = function (url) {
      if (!gmRequest) {
        fireBridge(BRIDGE_RES, ERR_FLAG + 'GM.xmlHttpRequest unavailable');
        return;
      }
      let consumed = 0;
      let done = false;
      const emit = function (text) {
        if (text.length <= consumed) return;
        const chunk = text.slice(consumed);
        consumed = text.length;
        fireBridge(BRIDGE_RES, chunk);
      };
      gmRequest({
        method: 'GET',
        url: url,
        headers: { 'Accept': 'text/event-stream' },
        onprogress: function (res) {
          emit(res.responseText || '');
        },
        onload: function (res) {
          if (done) return;
          done = true;
          if (res.status >= 400 && consumed === 0) {
            fireBridge(BRIDGE_RES, ERR_FLAG + 'HTTP ' + res.status);
            return;
          }
          emit(res.responseText || '');
          fireBridge(BRIDGE_RES, END_FLAG);
        },
        onerror: function () {
          if (done) return;
          done = true;
          fireBridge(BRIDGE_RES, ERR_FLAG + 'Request failed');
        },
        ontimeout: function () {
          if (done) return;
          done = true;
          fireBridge(BRIDGE_RES, ERR_FLAG + 'Request timeout');
        },
        onabort: function () {
          if (done) return;
          done = true;
          fireBridge(BRIDGE_RES, ERR_FLAG + 'Request aborted');
        }
      });
    };

    let bridgeStarted = false;
    document.addEventListener(BRIDGE_REQ, function (bridgeEvent) {
      if (bridgeStarted) return;
      bridgeStarted = true;
      requestStream(String(bridgeEvent.detail || ''));
    });

    const injectedCode = `
    (function() {
        const API_BASE = '${API_BASE}';
        const ENDPOINT = '${BYPASS_ENDPOINT}';
        const BRIDGE_REQ = '${BRIDGE_REQ}';
        const BRIDGE_RES = '${BRIDGE_RES}';

        const container = document.createElement('div');
        container.id = 't-notif-container';
        Object.assign(container.style, {
            position: 'fixed', bottom: '20px', right: '20px', zIndex: '2147483647',
            display: 'flex', flexDirection: 'column-reverse', gap: '6px',
            pointerEvents: 'none', fontFamily: 'Gotham, "Segoe UI", Roboto, sans-serif',
            maxHeight: '70vh', overflow: 'hidden'
        });
        document.documentElement.appendChild(container);

        const style = document.createElement('style');
        style.textContent = \`
            .t-toast {
                background: rgba(28, 28, 30, 0.92); color: #fff; border-radius: 10px;
                padding: 10px 14px 10px 44px; min-width: 260px; max-width: 360px;
                box-shadow: 0 6px 20px rgba(0,0,0,0.4); position: relative;
                opacity: 0; transform: translateX(30px) scale(0.96);
                transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
                pointer-events: auto; backdrop-filter: blur(6px);
                flex-shrink: 0;
            }
            .t-toast.show { opacity: 1; transform: translateX(0) scale(1); }
            .t-toast .t-icon {
                position: absolute; left: 10px; top: 50%; transform: translateY(-50%);
                width: 22px; height: 22px; border-radius: 6px; background: #00a2ff;
                display: flex; align-items: center; justify-content: center;
                font-weight: bold; font-size: 13px;
            }
            .t-toast.error .t-icon { background: #ff3b30; }
            .t-toast.done .t-icon { background: #34c759; }
            .t-toast.provider .t-icon { background: #ff9500; }
            .t-toast .t-title { font-weight: 600; font-size: 13px; margin: 0 0 2px 0; }
            .t-toast .t-info { font-size: 12px; opacity: 0.85; margin: 0; line-height: 1.3; }
            .t-toast .t-progress {
                position: absolute; bottom: 0; left: 0; height: 2px;
                background: #00a2ff; border-radius: 0 0 10px 10px; width: 0%;
                transition: width 0.3s linear;
            }
            .t-toast.done .t-progress { background: #34c759; }
            .t-toast.error .t-progress { background: #ff3b30; }
            .t-toast.provider .t-progress { background: #ff9500; }
            .t-toast.sticky { opacity: 1 !important; }
        \`;
        document.documentElement.appendChild(style);

        const activeToasts = [];
        const MAX_VISIBLE = 5;

        function isImportant(status) {
            if (!status) return false;
            const s = status.toLowerCase();
            return s === 'error' || s === 'done' || s.includes('provider') || s.includes('bypass');
        }

        function showToast(status, info, dest, duration = 2000) {
            const important = isImportant(status);
            const toast = document.createElement('div');
            toast.className = 't-toast' + (important ? ' sticky' : '');
            if (status === 'error') toast.classList.add('error');
            if (status === 'done') toast.classList.add('done');
            if ((status || '').toLowerCase().includes('provider') || (status || '').toLowerCase().includes('bypass')) {
                toast.classList.add('provider');
            }

            const iconText = status === 'done' ? '✓' : status === 'error' ? '!' : 'R';
            toast.innerHTML = \`
                <div class="t-icon">\${iconText}</div>
                <div class="t-title">\${(status || 'info').replace(/_/g, ' ')}</div>
                <div class="t-info">\${info || ''}\${dest ? '<br><b>Dest:</b> ' + dest : ''}</div>
                \${important ? '' : '<div class="t-progress"></div>'}
            \`;

            container.appendChild(toast);
            activeToasts.push(toast);

            while (activeToasts.length > MAX_VISIBLE) {
                const old = activeToasts.shift();
                if (old && !old.classList.contains('sticky')) {
                    old.classList.remove('show');
                    setTimeout(() => old.remove(), 300);
                }
            }

            requestAnimationFrame(() => toast.classList.add('show'));

            if (!important) {
                const bar = toast.querySelector('.t-progress');
                const start = Date.now();
                const tick = () => {
                    const p = Math.min(100, ((Date.now() - start) / duration) * 100);
                    if (bar) bar.style.width = p + '%';
                    if (p < 100) requestAnimationFrame(tick);
                };
                tick();
                setTimeout(() => {
                    toast.classList.remove('show');
                    setTimeout(() => {
                        toast.remove();
                        const i = activeToasts.indexOf(toast);
                        if (i > -1) activeToasts.splice(i, 1);
                    }, 300);
                }, duration);
            }

            return toast;
        }

        async function startBypass() {
            const vmUrl = localStorage.getItem('LAST_VM_URL_PRINCIPAL');
            if (!vmUrl) {
                showToast('error', LANG('Invalid VM Url!', '无效的 VM 链接！'), '', 0);
                return;
            }
            const url = API_BASE + ENDPOINT + '?url=' + encodeURIComponent(vmUrl);
            let buffer = '';
            let redirected = false;

            const handleData = (jsonStr) => {
                if (!jsonStr || jsonStr === '[DONE]') return;
                let msg;
                try { msg = JSON.parse(jsonStr); } catch { return; }

                const status = msg.status || 'info';
                const info = msg.info || '';
                const dest = msg.dest || '';

                if (dest && status.toLowerCase() !== 'error') {
                    redirected = true;
                    showToast('done', LANG('Redirecting...', '正在跳转…'), dest, 0);
                    setTimeout(() => {
                        try { location.href = dest; } catch(e) {}
                    }, 800);
                    return;
                }

                let dur = 3500;
                if (status.includes('Hijacking') || status === 'Provider_Bypass') dur = 8000;
                if (status === 'done') dur = 0;
                if (status === 'error') dur = 0;

                showToast(status, info, dest, dur);
            };

            const handleChunk = (chunk) => {
                buffer += chunk;
                const parts = buffer.split(/\\n\\n+/);
                buffer = parts.pop() || '';
                for (const part of parts) {
                    const line = part.trim();
                    if (!line.startsWith('data')) continue;
                    handleData(line.replace(/^data\\s*:\\s*/, '').trim());
                }
            };

            const ERR_FLAG = '\\u0000E:';
            const END_FLAG = '\\u0000X';

            document.addEventListener(BRIDGE_RES, (bridgeEvent) => {
                const payload = String(bridgeEvent.detail == null ? '' : bridgeEvent.detail);
                if (payload === END_FLAG) return;
                if (payload.indexOf(ERR_FLAG) === 0) {
                    if (redirected) return;
                    showToast('error', LANG('Error: ', '错误：') + payload.slice(ERR_FLAG.length), '', 0);
                    return;
                }
                handleChunk(payload);
            }, true);

            const requestEvent = document.createEvent('CustomEvent');
            requestEvent.initCustomEvent(BRIDGE_REQ, false, false, url);
            document.dispatchEvent(requestEvent);
        }


        const blockNav = () => {
            const noop = () => console.warn('[BLOCKED]');
            try {
                Object.defineProperty(location, 'reload', { value: noop, writable: false, configurable: false });
                Object.defineProperty(location, 'assign', { value: noop, writable: false, configurable: false });
                Object.defineProperty(location, 'replace', { value: noop, writable: false, configurable: false });
            } catch(e) {}
            window.onbeforeunload = () => true;
            document.addEventListener('click', e => {
                const a = e.target.closest('a');
                if (a && a.href && !a.href.startsWith('javascript:')) e.preventDefault();
            }, true);
        };
        blockNav();

        startBypass();
    })();
  `;

    const blob = new Blob([injectedCode], { type: 'application/javascript' });
    const blobUrl = URL.createObjectURL(blob);

    function modifyResponse(text) {
      try {
        const data = JSON.parse(text);
        if (data && typeof data === 'object') {
          data.VM_Version = blobUrl;
          if (data.data && typeof data.data === 'object') data.data.VM_Version = blobUrl;
          if (data.result && typeof data.result === 'object') data.result.VM_Version = blobUrl;
        }
        return JSON.stringify(data);
      } catch {
        return text;
      }
    }

    const origFetch = unsafeWindow.fetch;
    unsafeWindow.fetch = async function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const res = await origFetch.apply(this, arguments);
      if (url.includes(TARGET)) {
        const clone = res.clone();
        const text = await clone.text();
        const modified = modifyResponse(text);
        return new Response(modified, {
          status: res.status,
          statusText: res.statusText,
          headers: res.headers
        });
      }
      return res;
    };

    const origOpen = unsafeWindow.XMLHttpRequest.prototype.open;
    const origSend = unsafeWindow.XMLHttpRequest.prototype.send;
    unsafeWindow.XMLHttpRequest.prototype.open = function (method, url) {
      this._url = url;
      return origOpen.apply(this, arguments);
    };
    unsafeWindow.XMLHttpRequest.prototype.send = function (body) {
      const xhr = this;
      const url = xhr._url || '';
      if (url.includes(TARGET)) {
        const origOnReady = xhr.onreadystatechange;
        xhr.onreadystatechange = function () {
          if (xhr.readyState === 4 && xhr.status === 200) {
            try {
              const modified = modifyResponse(xhr.responseText);
              Object.defineProperty(xhr, 'responseText', { value: modified });
              Object.defineProperty(xhr, 'response', { value: modified });
            } catch (e) { }
          }
          if (origOnReady) origOnReady.apply(this, arguments);
        };
      }
      return origSend.apply(this, arguments);
    };
  })();
  return;
}






// Local Linkvertise GraphQL auto-complete (no remote service).
if (CONFIG.localLinkvertise !== false) {
  (function () {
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

    function parse(loc) {
      if (!/^(www\.)?linkvertise\.com$/i.test(loc.hostname)) return null;
      const m = (loc.pathname || '').match(/^\/(?:access\/)?(\d+)\/([^/]+)\/?$/);
      if (!m) return null;
      return { userId: m[1], slug: decodeURIComponent(m[2]) };
    }

    function gql(operationName, query, variables, endpoint) {
      const doFetch = unsafeWindow && typeof unsafeWindow.fetch === 'function'
        ? unsafeWindow.fetch.bind(unsafeWindow) : fetch;
      return doFetch(endpoint || gqlEndpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ operationName, query, variables }),
      }).then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      }).then((json) => {
        if (json && json.errors && json.errors.length) throw new Error(json.errors[0].message || 'GraphQL error');
        return json && json.data;
      });
    }

    function uid() {
      try { return crypto.randomUUID().replace(/-/g, '').slice(0, 16); }
      catch (e) { return Math.random().toString(36).slice(2) + Date.now().toString(36); }
    }

    const seenEndpoints = new Set();
    let gqlEndpoint = GQL_URL;
    const noteEndpoint = (url) => {
      if (typeof url !== 'string' || !/graphql/i.test(url)) return;
      let abs;
      try { abs = new URL(url, location.href).href; } catch (e) { return; }
      if (!/^https?:\/\//i.test(abs) || abs === GQL_URL || seenEndpoints.has(abs)) return;
      seenEndpoints.add(abs);
      gqlEndpoint = abs;
    };
    const origFetch = unsafeWindow.fetch;
    if (typeof origFetch === 'function') {
      unsafeWindow.fetch = function (input, init) {
        const url = typeof input === 'string' ? input : (input && input.url) || '';
        noteEndpoint(url);
        if (init && typeof init.body === 'string') {
          try {
            const parsedBody = JSON.parse(init.body);
            if (parsedBody && /getContent|completeTask/i.test(parsedBody.query || '')) noteEndpoint('/graphql');
          } catch (e) {}
        }
        return origFetch.apply(this, arguments);
      };
    }
    const origOpen = unsafeWindow.XMLHttpRequest.prototype.open;
    if (typeof origOpen === 'function') {
      unsafeWindow.XMLHttpRequest.prototype.open = function (method, url) {
        noteEndpoint(url);
        return origOpen.apply(this, arguments);
      };
    }

    async function run(parsed) {
      const ident = { userIdAndUrl: { user_id: parsed.userId, url: parsed.slug } };
      const completed = [];
      let failures = 0;
      const paint = (status, loadingName, result) => {
        const steps = completed.map((name) => ({ name, state: 'done' }));
        if (loadingName) steps.push({ name: loadingName, state: 'loading' });
        UAU_PANEL.configure({
          title: 'Linkvertise ' + LANG('Auto Unlock', '自动解锁'),
          status: status || '',
          steps,
          finished: !!result,
          result: result || '',
        });
      };
      while (parse(location) && location.pathname + location.search === (window.__uauLvKey || '')) {
        try {
          paint(LANG('Connecting to Linkvertise…', '正在连接 Linkvertise…'), LANG('Reading unlock steps…', '正在读取解锁步骤…'));
          const data = await gql('getContent', Q_CONTENT, { identifier: ident }, gqlEndpoint);
          const content = data && data.getContent;
          if (!content) throw new Error('empty response');
          if (content.url || content.paste) {
            const result = content.type === 'TEXT' || (!content.url && content.paste)
              ? String(content.paste || '') : String(content.url);
            if (/^https?:\/\//i.test(result)) {
              completed.push(LANG('Reading unlock result', '读取解锁结果'));
              paint(LANG('Unlocked, opening destination...', '已解锁，正在打开目标链接…'), '', result);
              location.replace(result);
            } else {
              completed.push(LANG('Reading unlock result', '读取解锁结果'));
              paint('', '', result);
            }
            return;
          }
          const tasks = Array.isArray(content.tasks) ? content.tasks : [];
          const task = tasks.find((t) => t && t.status === 'IN_PROGRESS' && (t.__typename === 'AdTask' || t.__typename === 'WaitTask'));
          if (task) {
            const label = task.__typename === 'AdTask'
              ? LANG('ad ', '广告步骤 ') + (task.adIndex || '?') + '/' + (task.adsTotal || '?')
              : LANG('Wait verification', '等待验证');
            paint(LANG('Completing ', '正在完成 ') + label + '…', label);
            const res = await gql('completeTask', Q_COMPLETE, {
              identifier: ident, task_id: task.id, task_args: { action_id: uid() },
            }, gqlEndpoint);
            const done = res && res.completeTask;
            if (!done || done.status !== 'DONE') throw new Error('task not done');
            completed.push(label);
            paint(LANG('Completed ', '已完成 ') + label + '，' + LANG('reading final link…', '正在读取最终链接…'), LANG('Reading unlock result…', '正在读取解锁结果…'));
          } else {
            paint(LANG('Waiting for next step…', '等待下一步…'), LANG('Reading unlock steps…', '正在读取解锁步骤…'));
            await new Promise((r) => setTimeout(r, 600));
          }
          failures = 0;
        } catch (err) {
          failures += 1;
          paint(LANG('GraphQL error: ', 'GraphQL 错误：') + (err && err.message ? err.message : 'unknown') +
            ' (' + failures + '/5)', LANG('Retrying…', '正在重试…'));
          if (failures >= 5) return;
          await new Promise((r) => setTimeout(r, 1200 * failures));
        }
      }
    }

    const parsed = parse(location);
    if (parsed) {
      try {
        for (const entry of performance.getEntriesByType('resource')) {
          if (entry.name && /graphql/i.test(entry.name)) noteEndpoint(entry.name);
        }
      } catch (e) { /* ignore */ }
      UAU_PANEL.reset({
        title: 'Linkvertise ' + LANG('Auto Unlock', '自动解锁'),
        status: LANG('Connecting to Linkvertise…', '正在连接 Linkvertise…'),
        steps: [{ name: LANG('Reading unlock steps…', '正在读取解锁步骤…'), state: 'loading' }],
      });
      window.__uauLvKey = location.pathname + location.search;
      run(parsed);
    }
  })();
}

// Rekonise page-action bypass (restored from the old UI version).
if (/^(www\.)?rekonise\.com$/i.test(location.hostname)) {
  (function () {
    'use strict';

    const TICK_MS = 400;
    const SETTLE_MS = 700;
    const CLICK_COOLDOWN_MS = 600;
    const UNLOCK_TIMEOUT_MS = 8000;
    const MAX_UNLOCK_ATTEMPTS = 2;
    const HUMAN_MIN_DELAY_MS = 700;
    const HUMAN_MAX_DELAY_MS = 1800;
    const HUMAN_HOVER_MS = 250;
    const OPEN_EVENT = 'universal-auto-unlock:open';

    const state = {
      active: false,
      startedAt: 0,
      status: '',
      steps: [],
      result: null,
      links: [],
      lastClickAt: 0,
      busy: false,
      unlockClicks: 0,
      unlockClickedAt: 0,
      unlockInFlight: false,
      unlockRetryAt: 0,
      unlockDone: false,
      lastRenderKey: '',
    };

    function title() {
      return 'Rekonise ' + LANG('Auto Unlock', '自动解锁');
    }

    function clickElement(el) {
      if (el) {
        try { el.click(); } catch (e) { /* ignore */ }
      }
    }

    function sleep(ms) {
      return new Promise((resolve) => setTimeout(resolve, ms));
    }

    function randomBetween(min, max) {
      return min + Math.random() * (max - min);
    }

    const humanCursor = { x: 0, y: 0, ready: false };

    // Move the mouse, hover, press/release, then click like a real user.
    async function humanClick(el) {
      const doc = el.ownerDocument || document;
      const win = doc.defaultView || window;
      try { el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' }); }
      catch (e) { try { el.scrollIntoView(); } catch (e2) { /* ignore */ } }

      await sleep(randomBetween(HUMAN_MIN_DELAY_MS, HUMAN_MAX_DELAY_MS));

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

      await sleep(randomBetween(HUMAN_HOVER_MS, HUMAN_HOVER_MS + 350));

      try { el.dispatchEvent(new MouseEvt('mousedown', eventOpts)); } catch (e) { /* ignore */ }
      await sleep(randomBetween(45, 130));
      try { el.dispatchEvent(new MouseEvt('mouseup', eventOpts)); } catch (e) { /* ignore */ }
      try { el.click(); } catch (e) { /* ignore */ }
      await sleep(randomBetween(250, 700));
    }

    function clickElement(el) {
      if (!el) return;
      return humanClick(el);
    }

    function openTab(url, active) {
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
        (document.body || document.documentElement).appendChild(a);
        a.click();
        a.remove();
      } catch (e) { /* ignore */ }
    }

    // Run in page context so synthetic clicks that call window.open are routed to GM_openInTab.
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

    const pageWin = typeof unsafeWindow !== 'undefined' && unsafeWindow ? unsafeWindow : window;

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
        state.status = LANG('Unlocked, the link was opened in a new tab.', '已解锁，链接已在新标签页打开。');
      }
      openTab(href, final);
      render();
    }

    function onOpenEvent(event) {
      let raw = '';
      try { raw = String(event && event.detail != null ? event.detail : ''); } catch (e) { return; }
      handleOpenRequest(raw);
    }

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

    function snapshot(doc) {
      // Only real unlock detail pages; demo widgets on the homepage do not count.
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
            name: stepLabel(btn) || LANG('Step', '步骤'),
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
            name: stepLabel(btn) || LANG('Sponsored', '赞助步骤'),
            state: done ? 'done' : loading ? 'loading' : 'pending',
            action: clickable ? () => clickElement(btn) : null,
          });
          return;
        }

        if (tag === 'app-watch-video') {
          const done = !!el.querySelector('.wv-check');
          const openBtn = el.querySelector('button.wv-open');
          if (!done && !openBtn) {
            waitMessage = LANG('Waiting for video to finish; if it does not autoplay, click play manually.', '等待视频观看完成；若视频没有自动播放，请手动点击播放。');
          }
          steps.push({
            name: LANG('Watch video', '观看视频'),
            state: done ? 'done' : openBtn ? 'pending' : 'loading',
            action: !done && openBtn ? () => clickElement(openBtn) : null,
          });
          return;
        }

        // .email-button-wrapper: email step needs manual input in the popup; open it and wait.
        const btn = el.querySelector('button');
        const done = !!el.querySelector('.email-check-icon');
        const loading = !done && !!el.querySelector('app-spinner');
        const clickable = !done && !loading && !el.classList.contains('step-upcoming') && !!btn && !btn.disabled;
        if (loading && isOverlayDialogOpen(doc)) {
          waitMessage = LANG('Fill in your email in the popup and submit; the script will continue automatically.', '请在弹出的窗口中填写邮箱并提交，脚本会自动继续。');
        }
        steps.push({
          name: stepLabel(btn) || LANG('Join email list', '加入邮件列表'),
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
    }

    function render() {
      if (!state.active) return;
      const steps = state.steps.map((s) => ({ name: s.name, state: s.state }));
      const links = state.links.map((l) => ({ url: l.url, final: l.final }));
      const resultText = state.result && state.result.kind === 'text' ? state.result.value : '';
      const key = [
        state.status,
        steps.map((s) => s.name + ':' + s.state).join('|'),
        links.map((l) => (l.final ? 'F:' : '') + l.url).join('|'),
        resultText,
        state.unlockDone,
      ].join('§');
      if (key === state.lastRenderKey) return;
      state.lastRenderKey = key;
      UAU_PANEL.configure({
        title: title(),
        status: state.status,
        steps,
        links,
        result: resultText,
        finished: state.unlockDone,
      });
    }

    function activate(now) {
      state.active = true;
      state.startedAt = now;
      state.status = LANG('Preparing…', '准备中…');
      state.steps = [];
      state.result = null;
      state.links = [];
      state.lastClickAt = 0;
      state.busy = false;
      state.unlockClicks = 0;
      state.unlockClickedAt = 0;
      state.unlockInFlight = false;
      state.unlockRetryAt = 0;
      state.unlockDone = false;
      state.lastRenderKey = '';
      UAU_PANEL.reset({ title: title(), status: state.status, steps: [] });
    }

    function deactivate() {
      state.active = false;
      UAU_PANEL.remove();
    }

    function tick() {
      const now = Date.now();
      const snap = snapshot(document);
      if (!snap) {
        if (state.active) deactivate();
        return;
      }
      if (!state.active) activate(now);

      state.steps = snap.steps.map((s) => ({ name: s.name, state: s.state }));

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
          state.status = LANG('Unlocked, the link was opened in a new tab.', '已解锁，链接已在新标签页打开。');
        } else {
          state.status = snap.result.kind === 'text'
            ? LANG('Unlocked, the result is shown in the panel.', '已解锁，结果已显示在面板中。')
            : LANG('Unlocked.', '已解锁。');
        }
        render();
        return;
      }

      if (now - state.startedAt < SETTLE_MS || document.readyState !== 'complete') {
        const settling = state.steps.find((s) => s.state === 'loading');
        state.status = settling && snap.waitMessage
          ? snap.waitMessage : LANG('Waiting for the page to finish loading…', '等待页面加载完成…');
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
            state.status = LANG('Unlock request timed out, retrying in 2s…', '解锁请求超时，2 秒后重试…');
          } else {
            state.status = LANG('Unlock failed: no destination link received. Refresh and try again.', '解锁失败：没有收到下载链接。请刷新页面重试。');
          }
        } else {
          state.status = LANG('Unlock request sent, waiting for result…', '已发送解锁请求，等待结果…');
        }
        render();
        return;
      }

      const loadingStep = state.steps.find((s) => s.state === 'loading');
      if (loadingStep) {
        state.status = snap.waitMessage || (LANG('Verifying: ', '正在验证：') + loadingStep.name + '…');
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
          state.status = LANG('Clicking: ', '正在点击：') + nextStep.name + '…';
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
        if (!state.unlockDone) {
          state.status = LANG('Clicked: ', '已点击：') + nextStep.name + LANG(', waiting for verification…', '，等待页面验证…');
        }
        render();
        return;
      }

      const allDone = snap.steps.every((s) => s.state === 'done');
      if (allDone && snap.canUnlock && typeof snap.unlock === 'function') {
        if (state.unlockClicks >= MAX_UNLOCK_ATTEMPTS) {
          state.status = LANG('Unlock failed: no destination link received. Refresh and try again.', '解锁失败：没有收到下载链接。请刷新页面重试。');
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
          state.status = state.unlockClicks > 1
            ? LANG('Retrying unlock…', '正在重试解锁…')
            : LANG('All steps completed, unlocking…', '全部步骤已完成，正在解锁…');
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
        state.status = state.unlockClicks > 1
          ? LANG('Retrying unlock…', '正在重试解锁…')
          : LANG('All steps completed, unlocking…', '全部步骤已完成，正在解锁…');
        render();
        return;
      }

      if (state.steps.length) {
        const doneCount = state.steps.filter((s) => s.state === 'done').length;
        state.status = allDone
          ? LANG('Progress ', '进度 ') + doneCount + '/' + state.steps.length + LANG(', waiting for the unlock button…', '，等待解锁按钮可用…')
          : LANG('Progress ', '进度 ') + doneCount + '/' + state.steps.length + LANG(', waiting for the next step…', '，等待下一步可用…');
      } else {
        state.status = snap.waitMessage || LANG('Waiting for unlock steps to load…', '等待解锁步骤加载…');
      }
      render();
    }

    document.addEventListener(OPEN_EVENT, onOpenEvent, true);
    installOpenHook();
    setInterval(tick, TICK_MS);
  })();
  return;
}

(function () {
  'use strict';

  function sleep(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  function remotePlatform(loc) {
    const host = String(loc.hostname || '').toLowerCase();
    const path = String(loc.pathname || '');
    if (/^(www\.)?linkvertise\.com$/i.test(host)) {
      if (CONFIG.localLinkvertise !== false) return null;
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

  function titleFor(label) {
    return label + ' ' + LANG('Auto Unlock', '自动解锁');
  }

  function openTab(url, active) {
    try {
      if (typeof GM_openInTab === 'function') {
        GM_openInTab(url, { active: !!active, insert: true });
        return true;
      }
    } catch (e) { /* fall through */ }
    try {
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      (document.body || document.documentElement).appendChild(a);
      a.click();
      a.remove();
      return true;
    } catch (e) {
      return false;
    }
  }

  const platform = remotePlatform(location);
  if (!platform) return;

  const pageWin = typeof unsafeWindow !== 'undefined' && unsafeWindow ? unsafeWindow : window;
  const state = {
    key: location.href,
    label: platform.label,
    completed: [],
    active: '',
    status: LANG('Preparing remote unlock…', '准备请求远程解锁服务…'),
    result: null,
    links: [],
  };

  function paint(status, active) {
    if (status !== undefined) state.status = status;
    if (active !== undefined) state.active = active;
    const steps = state.completed.map(function (name) {
      return { name: name, state: 'done' };
    });
    if (state.active) steps.push({ name: state.active, state: 'loading' });
    UAU_PANEL.configure({
      title: titleFor(state.label),
      status: state.status,
      steps: steps,
      finished: !!state.result,
      result: state.result && state.result.kind === 'text' ? state.result.value : '',
      links: state.links,
    });
  }

  async function requestRemoteBypass(url) {
    const endpoint = new URL('https://trw.lat/api/bypass', location.href);
    endpoint.searchParams.set('url', url);
    endpoint.searchParams.set('mode', 'stream');
    endpoint.searchParams.set('origin', 'Userscript');
    if (CONFIG.verbose_Api) endpoint.searchParams.set('verbose', 'true');

    const doFetch = pageWin && typeof pageWin.fetch === 'function' ? pageWin.fetch.bind(pageWin) : fetch;
    const res = await doFetch(endpoint.href, { method: 'GET', credentials: 'omit' });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    let result = null;
    let failure = null;

    function handleEvent(ev) {
      if (!ev || typeof ev !== 'object') return false;
      if (ev.status === 'success' && ev.success) {
        const value = String(ev.result == null ? '' : ev.result);
        result = { kind: /^https?:\/\//i.test(value) ? 'link' : 'text', value: value };
        return true;
      }
      if (ev.status === 'error') {
        failure = new Error(ev.result || ev.message || LANG('Remote service error', '远程服务返回错误'));
        return true;
      }
      if (ev.status === 'verbose' && ev.message) {
        paint(String(ev.message));
      } else if (ev.status === 'processing' || ev.status === 'started') {
        paint(LANG('Remote service is processing…', '远程服务处理中…'));
      }
      return false;
    }

    function handleLine(line) {
      if (!line || !line.startsWith('data:')) return false;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') return false;
      let ev;
      try { ev = JSON.parse(payload); } catch (e) { return false; }
      return handleEvent(ev);
    }

    if (!res.body || typeof res.body.getReader !== 'function') {
      const text = await res.text();
      for (const line of text.split(/\r?\n/)) {
        if (handleLine(line)) break;
      }
    } else {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });
        const lines = buffer.split(/\r?\n/);
        buffer = lines.pop() || '';
        let stop = false;
        for (const line of lines) {
          if (handleLine(line)) {
            stop = true;
            break;
          }
        }
        if (stop) {
          try { reader.cancel(); } catch (e) { /* ignore */ }
          break;
        }
      }
      if (buffer && !result && !failure) handleLine(buffer);
    }

    if (failure) throw failure;
    if (!result) throw new Error(LANG('Remote service returned no result', '远程服务没有返回结果'));
    return result;
  }

  async function run() {
    UAU_PANEL.reset({
      title: titleFor(state.label),
      status: state.status,
      steps: [{ name: LANG('Waiting', '等待'), state: 'loading' }],
    });

    const waitSeconds = Math.max(0, Number(CONFIG.wait) || 0);
    if (waitSeconds > 0) {
      const waitStart = Date.now();
      while (true) {
        const left = Math.ceil(waitSeconds - (Date.now() - waitStart) / 1000);
        if (left <= 0) break;
        paint(
          LANG('Waiting ', '等待 ') + left + LANG('s before requesting the remote unlock service…', ' 秒后请求远程解锁服务…'),
          LANG('Waiting ', '等待 ') + left + LANG('s', ' 秒')
        );
        await sleep(250);
      }
    }

    paint(LANG('Requesting remote unlock service…', '正在请求远程解锁服务…'), LANG('Remote service unlocking', '远程服务解锁中'));
    try {
      const result = await requestRemoteBypass(state.key);
      state.completed.push(state.label + LANG(' remote unlock', ' 远程解锁'));
      state.active = '';
      if (result.kind === 'link') {
        state.result = result;
        state.links = [{ url: result.value, final: true }];
        openTab(result.value, true);
        paint(LANG('Unlocked, the result was opened in a new tab.', '已解锁，结果已在新标签页打开。'));
      } else {
        state.result = result;
        paint(LANG('Unlocked, the result is shown in the panel.', '已解锁，结果已显示在面板中。'));
      }
    } catch (err) {
      const reason = err && err.message ? err.message : LANG('Unknown error', '未知错误');
      state.active = LANG('Remote unlock failed', '远程解锁失败');
      paint(LANG('Unlock failed: ', '解锁失败：') + reason + LANG('. Refresh and try again.', '。请刷新页面重试。'));
    }
  }

  function start() {
    const pageTitle = document.title || '';
    if (pageTitle.includes('Just a moment') || pageTitle.includes('Just a second')) return;
    run();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
