(() => {
'use strict';
// Keep complete quotations readable if JavaScript is unavailable.
document.querySelectorAll('.voice-quote').forEach((quote, index) => {
  const paragraph = quote.querySelector('p');
  const excerpt = document.createElement('div');
  excerpt.className = 'voice-excerpt';
  excerpt.id = `voice-excerpt-${index + 1}`;
  paragraph.before(excerpt);
  excerpt.append(paragraph);
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'voice-more';
  button.textContent = '続きを読む';
  button.setAttribute('aria-controls', excerpt.id);
  button.setAttribute('aria-expanded', 'false');
  excerpt.after(button);
  const sync = () => {
    const collapsedHeight = parseFloat(getComputedStyle(paragraph).lineHeight) * 3;
    button.hidden = paragraph.scrollHeight <= collapsedHeight;
    excerpt.style.height = `${button.getAttribute('aria-expanded') === 'true' ? paragraph.scrollHeight : Math.min(collapsedHeight, paragraph.scrollHeight)}px`;
  };
  button.addEventListener('click', () => {
    button.setAttribute('aria-expanded', String(button.getAttribute('aria-expanded') !== 'true'));
    sync();
  });
  new ResizeObserver(sync).observe(paragraph);
  sync();
});

// Content stays readable unless the observer is successfully installed.
const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const still = () => motionPreference.matches || document.documentElement.classList.contains('paused');
const bubbleColors = ['#16324f', '#0a1d33', '#12776b', '#2bb3a3', '#bb9238'];
const bubbleTones = [0, 0, 1, 2, 2, 3, 3, 4];
function bubbleColor() {
  const tone = Math.random();
  return bubbleColors[bubbleTones[tone > .985 ? 7 : Math.floor(tone * 7)]];
}
const headingStreams = new Map();
function stopHeadingBubbles(state) {
  clearTimeout(state.timer);
  state.timer = null;
  for (const animation of state.flights) animation.cancel();
  state.flights.clear();
  state.layer?.remove();
  state.layer = null;
}
function canBubble(state) {
  return state.inView && !still() && !document.hidden;
}
function headingBurst(target, state) {
  if (!canBubble(state)) return;
  const line = target.querySelector('.sec-ttl__en') || (target.matches('.contact__en') ? target : null);
  if (!line) return;
  // Measure the text again for each bubble, including after viewport changes.
  // Measure the heading text only. For CONTACT the bubble layer lives inside the same element,
  // so measuring the whole element would include earlier bubbles and drift further left each time.
  const textNode = [...line.childNodes].find(node => node.nodeType === Node.TEXT_NODE && node.textContent.trim());
  if (!textNode) return;
  const range = document.createRange();
  range.selectNodeContents(textNode);
  const text = range.getBoundingClientRect();
  const bounds = target.getBoundingClientRect();
  const room = text.left - 6;
  if (room >= 4 && state.flights.size < 5) {
    if (!state.layer) {
      state.layer = document.createElement('span');
      state.layer.className = 'heading-bubbles';
      state.layer.setAttribute('aria-hidden', 'true');
      target.append(state.layer);
    }
    const layer = state.layer;
    const bubble = document.createElement('span');
    const size = Math.min(4 + Math.random() * 8, room);
    const sway = Math.min(3, Math.max(0, (room - size) / 2));
    // Reserve the full diameter and sway on both sides, with a gap before text.
    const right = text.left - 4 - size - sway;
    const left = 2 + sway;
    const x = Math.max(left, right - Math.random() * 12);
    const y = text.bottom - bounds.top - size / 2 - Math.random() * 6;
    const rise = 20 + Math.random() * 30;
    bubble.className = 'heading-bubble';
    bubble.style.cssText = `--size:${size}px;--bubble-color:${bubbleColor()};left:${x - bounds.left}px;top:${y}px`;
    layer.append(bubble);
    const animation = bubble.animate([
      { opacity: 0, transform: 'translate(0, 0) scale(.2)', offset: 0 },
      { opacity: .5, transform: `translate(${-sway}px, ${-rise * .18}px) scale(1)`, offset: .2 },
      { opacity: .5, transform: `translate(${sway}px, ${-rise * .55}px) scale(.8)`, offset: .55 },
      { opacity: 0, transform: `translate(0, ${-rise}px) scale(.15)`, offset: 1 }
    ], { duration: 800 + Math.random() * 400, easing: 'ease-in-out', fill: 'both' });
    state.flights.add(animation);
    animation.onfinish = () => {
      state.flights.delete(animation);
      bubble.remove();
    };
  }
  state.timer = setTimeout(() => headingBurst(target, state), 250 + Math.random() * 200);
}
function syncHeadingBubbles() {
  for (const [target, state] of headingStreams) {
    if (!canBubble(state)) {
      stopHeadingBubbles(state);
    } else if (state.timer === null) {
      // Let the heading's entrance finish before the first bubble rises.
      const style = getComputedStyle(target);
      const durations = style.transitionDuration.split(',').map(value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000));
      const delays = style.transitionDelay.split(',').map(value => parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000));
      const wait = Math.max(0, ...durations.map((duration, i) => duration + delays[i % delays.length]));
      state.timer = setTimeout(() => headingBurst(target, state), wait);
    }
  }
}
function reveal(target) {
  if (target.classList.contains('is-visible')) return;
  target.classList.add('is-visible');
}
motionPreference.addEventListener('change', syncHeadingBubbles);
new MutationObserver(syncHeadingBubbles)
  .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
document.addEventListener('visibilitychange', syncHeadingBubbles);
window.addEventListener('resize', () => {
  for (const state of headingStreams.values()) stopHeadingBubbles(state);
  syncHeadingBubbles();
});
// Keep observing headings after their one-time entrance, even in reduced motion.
if ('IntersectionObserver' in window) {
  const headingObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      headingStreams.get(entry.target).inView = entry.isIntersecting;
    });
    syncHeadingBubbles();
  });
  document.querySelectorAll('.section .sec-ttl, .contact__en').forEach(target => {
    headingStreams.set(target, { inView: false, timer: null, layer: null, flights: new Set() });
    headingObserver.observe(target);
  });
}

if ('IntersectionObserver' in window && !motionPreference.matches) {
  const targets = document.querySelectorAll([
    '.section .sec-ttl', '.section .sec-lead', '.card', '.evidence',
    '.portrait', '.about-grid > div > *', '.work', '.plans__campaign',
    '.plan', '.freebox', '#price .note', '.flow__item', '.faq__item',
    '.agency__box', '.agency__note', '.contact__intro > *',
    '.cform__row', '.cform__privacy', '.cform__submit'
  ].join(', '));
  const waves = document.querySelectorAll('.section-wave');
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.target.classList.contains('section-wave')) {
      entry.target.classList.toggle('is-in-view', entry.isIntersecting);
    } else if (entry.isIntersecting) {
      reveal(entry.target);
      observer.unobserve(entry.target);
    }
  }), { threshold: .08 });

  // Stagger sibling cards and steps by 100ms.
  document.querySelectorAll('.cards, .trust-grid, .works-grid, .plans, .flow, .faq, .agency__grid').forEach(group => {
    Array.from(group.children).forEach((item, index) => {
      item.style.setProperty('--rise-delay', `${index * 100}ms`);
    });
  });
  targets.forEach(target => {
    observer.observe(target);
    target.classList.add('rise-ready');
  });
  waves.forEach(wave => observer.observe(wave));
  // Keyboard navigation must never land on invisible content.
  document.addEventListener('focusin', event => {
    const target = event.target.closest('.rise-ready');
    if (target) {
      reveal(target);
      observer.unobserve(target);
    }
  });
  motionPreference.addEventListener('change', event => {
    if (!event.matches) return;
    observer.disconnect();
    targets.forEach(target => target.classList.add('is-visible'));
    waves.forEach(wave => wave.classList.remove('is-in-view'));
  });
}
  /* ---------- お問い合わせフォーム ---------- */
  /* 送信先（アクセスキー）が入っていないあいだは、
     フォームを出さずにボタンのままにしておく。
     壊れたフォームを表に出さないための切り替え */
  var cform = document.getElementById("js-contact-form");
  var cfallback = document.getElementById("js-contact-fallback");

  if (cform) {
    var keyField = cform.querySelector('[name="access_key"]');
    var hasKey = keyField && keyField.value.trim() !== "";

    if (hasKey) {
      cform.hidden = false;
      if (cfallback) cfallback.hidden = true;

      var result = document.getElementById("js-contact-result");
      var submit = cform.querySelector(".cform__submit");

      cform.addEventListener("submit", function (e) {
        e.preventDefault();
        if (result) {
          result.textContent = "送信しています…";
          result.className = "cform__result";
        }
        if (submit) submit.disabled = true;

        var fd = new FormData(cform);
        // 返信先を、入力されたメールアドレスそのものに差し替える。
        // hidden の value="email"（項目名を渡す書き方）が効かない場合の保険。
        // JSが動かないときは hidden の値がそのまま使われる
        var emailField = cform.querySelector('[name="email"]');
        if (emailField && emailField.value) {
          fd.set("replyto", emailField.value);
        }

        fetch(cform.action, {
          method: "POST",
          headers: { Accept: "application/json" },
          body: fd
        })
          .then(function (res) {
            return res.json().catch(function () {
              return { success: res.ok };
            });
          })
          .then(function (data) {
            if (data && data.success) {
              cform.reset();
              if (result) {
                result.textContent =
                  "送信しました。2営業日以内にお返事します。届かない場合は、迷惑メールもご確認ください。";
                result.className = "cform__result is-ok";
              }
            } else {
              throw new Error("failed");
            }
          })
          .catch(function () {
            if (result) {
              result.textContent =
                "送信できませんでした。お手数ですが、X のDMからご連絡ください。";
              result.className = "cform__result is-ng";
            }
          })
          .then(function () {
            if (submit) submit.disabled = false;
          });
      });
    }
  }


document.querySelectorAll('.placeholder-link').forEach(link => link.addEventListener('click', e => e.preventDefault()));
const menu = document.querySelector('#site-menu');
const menuButton = document.querySelector('.header .menu-toggle');
if (menu && menuButton) {
  const bubbles = menu.querySelector('.menu-bubbles');
  const closeButton = menu.querySelector('.menu-close');
  let closing = false, savedY = 0, savedBodyStyle = '', closeTimer, bubbleTimer;
  function syncMotion() {
    menu.classList.toggle('menu-still', still());
    if (still()) bubbles.replaceChildren();
  }
  function burst(x, y) {
    const fragment = document.createDocumentFragment();
    // Use the rendered layer's coordinate system for both origin and destinations.
    const bounds = bubbles.getBoundingClientRect();
    const { width, height } = bounds;
    // Keep the vanishing point near the center, slightly toward Menu.
    const originX = width * .5 + (x - bounds.left - width * .5) * .18;
    const originY = height * .5 + (y - bounds.top - height * .5) * .18;
    // 画面の広さから数を決めて、すき間なく埋める（24px四方に1個・重さのため上限700）
    const count = Math.max(300, Math.min(700, Math.round(width * height / (24 * 24))));
    const columns = Math.round(Math.sqrt(count * width / height));
    const rows = Math.ceil(count / columns);
    const flights = [];
    for (let i = 0; i < count; i++) {
      const bubble = document.createElement('span');
      const row = Math.floor(i / columns);
      const rowCount = Math.min(columns, count - row * columns);
      const column = i % columns;
      // Stratified starting positions cover the viewport before the camera advances.
      const startX = width * (column + .15 + Math.random() * .7) / rowCount;
      const startY = height * (row + .15 + Math.random() * .7) / rows;
      const proximity = Math.random();
      const startSize = 4 + proximity * 8;
      // 近づいた時の最大の大きさ。粒どうしが重なるくらいまで大きくする（最大約330px・真ん中の近さで約120px）
      const size = 14 + 320 * Math.pow(proximity, 1.6);
      const startScale = startSize / size;
      // Perspective projection: advancing toward a bubble reduces its depth.
      // Position and diameter share the same zoom; distant bubbles barely grow.
      const travel = 1 - startScale;
      const duration = 1400 - proximity * 260;
      const sway = (Math.random() - .5) * 3;
      const color = bubbleColor();
      bubble.className = 'menu-bubble';
      // Rasterize at the final diameter, then start small to keep nearby dots crisp.
      bubble.style.cssText = `--size:${size}px;--bubble-color:${color}`;
      // Menu ボタンを消失点にして、放射状に広がりながらブワッと近づいてくる（遠近法）
      // 画面を埋める位置（startX/Y）への方向に、最初はゆっくり、だんだん速く飛び出し、画面の外まで抜ける
      const btnX = x - bounds.left;
      const btnY = y - bounds.top;
      const reach = 1.5 + proximity * .9;      // 近い粒ほど遠くまで（画面の外へ）抜ける
      const k = .62;
      const norm = reach * (1 - k);           // R(1) = reach になるように合わせる
      // 粒ごとに飛び出すタイミングをずらして、ボタンから湧き出すようにする（四角いかたまりに見えないように）
      const delay = Math.random() * .32;
      const keyframes = Array.from({ length: 41 }, (_, step) => {
        const tt = step / 40;
        const t = Math.max(0, (tt - delay) / (1 - delay));
        const R = norm * t / (1 - k * t);       // 遠近法の加速
        const grow = Math.min(1, R / reach);
        const drift = Math.sin(t * Math.PI * 2) * sway * grow;
        const cx = btnX + (startX - btnX) * R + drift;
        const cy = btnY + (startY - btnY) * R + drift * .5;
        const scale = startScale * .25 + (1 - startScale * .25) * Math.pow(grow, 1.4);
        const fade = Math.max(0, (t - .82) / .18);
        return {
          offset: tt,
          // 透過 50%（不透明度 0.5）
          opacity: tt < delay ? 0 : .5 * (1 - fade * fade * (3 - 2 * fade)),
          transform: `translate3d(${cx - size / 2}px, ${cy - size / 2}px, 0) scale(${scale})`
        };
      });
      flights.push({ bubble, duration, keyframes });
      fragment.append(bubble);
    }
    bubbles.replaceChildren(fragment);
    for (const { bubble, keyframes, duration } of flights) {
      const animation = bubble.animate(keyframes, {
        duration, easing: 'linear', fill: 'both'
      });
      animation.onfinish = () => bubble.remove();
    }
    clearTimeout(bubbleTimer);
    bubbleTimer = setTimeout(() => bubbles.replaceChildren(), 1600);
  }
  function openMenu() {
    if (menu.open) return;
    const rect = menuButton.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    menu.style.setProperty('--menu-x', `${x}px`);
    menu.style.setProperty('--menu-y', `${y}px`);
    menu.style.setProperty('--menu-radius', `${Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 32}px`);
    menu.style.setProperty('--button-top', `${rect.top}px`);
    menu.style.setProperty('--button-right', `${innerWidth - rect.right}px`);
    savedY = scrollY;
    savedBodyStyle = document.body.style.cssText;
    document.body.style.position = 'fixed';
    document.body.style.top = `-${savedY}px`;
    document.body.style.width = '100%';
    document.body.style.overflow = 'hidden';
    syncMotion();
    menuButton.setAttribute('aria-expanded', 'true');
    menu.showModal();
    closeButton.focus({ preventScroll: true });
    // Establish the transparent surface before starting its transition.
    menu.getBoundingClientRect();
    menu.classList.add('is-open');
    if (!still()) burst(x, y);
  }
  function finishClose(destination) {
    clearTimeout(closeTimer);
    clearTimeout(bubbleTimer);
    menu.close();
    menu.classList.remove('is-open', 'is-closing');
    bubbles.replaceChildren();
    document.body.style.cssText = savedBodyStyle;
    window.scrollTo({ top: savedY, behavior: 'instant' });
    menuButton.setAttribute('aria-expanded', 'false');
    closing = false;
    menuButton.focus({ preventScroll: true });
    if (destination) {
      const target = document.querySelector(destination);
      if (target) {
        history.pushState(null, '', destination);
        target.scrollIntoView({ behavior: 'instant', block: 'start' });
        const previousTabindex = target.getAttribute('tabindex');
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.addEventListener('blur', () => {
          if (previousTabindex === null) target.removeAttribute('tabindex');
          else target.setAttribute('tabindex', previousTabindex);
        }, { once: true });
      }
    }
  }
  function closeMenu(destination) {
    if (!menu.open || closing) return;
    closing = true;
    menu.classList.remove('is-open');
    menu.classList.add('is-closing');
    bubbles.replaceChildren();
    closeTimer = setTimeout(() => finishClose(destination), still() ? 200 : 680);
  }
  menuButton.addEventListener('click', openMenu);
  closeButton.addEventListener('click', () => closeMenu());
  menu.addEventListener('cancel', event => { event.preventDefault(); closeMenu(); });
  menu.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const links = [...menu.querySelectorAll('button, a[href]')];
    const first = links[0], last = links[links.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  });
  menu.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const href = link.getAttribute('href');
    if (href.startsWith('#')) {
      event.preventDefault();
      closeMenu(href);
    } else closeMenu();
  }));
  motionPreference.addEventListener('change', syncMotion);
  new MutationObserver(syncMotion).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', () => {
    if (menu.open) menu.style.setProperty('--menu-radius', `${Math.hypot(innerWidth, innerHeight) * 2}px`);
  });
}
})();

// 料金の数字を、見えたときに0から数え上げる（前のトップから引き継ぎ）
(() => {
  const nums = document.querySelectorAll('.plan__num');
  if (!nums.length || !('IntersectionObserver' in window)) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const observer = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      observer.unobserve(entry.target);
      const el = entry.target;
      const goal = parseInt(el.textContent.replace(/[^0-9]/g, ''), 10);
      if (!goal) return;
      const DURATION = 1100;
      let start = null;
      const step = t => {
        if (start === null) start = t;
        const r = Math.min((t - start) / DURATION, 1);
        el.textContent = Math.round(goal * (1 - Math.pow(1 - r, 3))).toLocaleString('ja-JP');
        if (r < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  nums.forEach(n => observer.observe(n));
})();

// Q&A: open and close in 0.3s by animating the measured height, keeping native <details>.
document.querySelectorAll('.faq__item').forEach(details => {
  const summary = details.querySelector('summary');
  if (!summary) return;
  let animation = null;
  let targetOpen = details.open;
  summary.addEventListener('click', event => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { targetOpen = !details.open; return; }
    event.preventDefault();
    const from = details.getBoundingClientRect().height;
    animation?.cancel();
    targetOpen = !targetOpen;
    details.open = true;
    const to = targetOpen ? details.getBoundingClientRect().height
      : summary.getBoundingClientRect().height + parseFloat(getComputedStyle(details).paddingTop) + parseFloat(getComputedStyle(details).paddingBottom);
    details.style.overflow = 'hidden';
    animation = details.animate([{ height: `${from}px` }, { height: `${to}px` }], { duration: 300, easing: 'ease-in-out' });
    animation.onfinish = () => {
      details.open = targetOpen;
      details.style.overflow = '';
      animation = null;
    };
  });
});
// 12/16 ほめまろ：ページ内リンク「仕組み化の事例を見る」は、パッと切り替わると
// どこへ飛んだのか分からなくなるので、速めのスクロールで移動して見せる。
// 動きを減らす設定の人には、これまでどおり一瞬で移動する。ホイールや指で触ったらそこで止める。
(() => {
  'use strict';
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  document.querySelectorAll('a.card__more[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const target = document.querySelector(link.getAttribute('href'));
      if (!target) return;
      event.preventDefault();
      history.pushState(null, '', link.hash);
      const land = () => {
        const previous = target.getAttribute('tabindex');
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
        target.addEventListener('blur', () => {
          if (previous === null) target.removeAttribute('tabindex');
          else target.setAttribute('tabindex', previous);
        }, { once: true });
      };
      const margin = parseFloat(getComputedStyle(target).scrollMarginTop) || 0;
      const startY = window.scrollY;
      const endY = Math.max(0, target.getBoundingClientRect().top + startY - margin);
      const distance = endY - startY;
      if (reduce.matches || Math.abs(distance) < 2) {
        window.scrollTo({ top: endY, behavior: 'instant' });
        land();
        return;
      }
      // 遠くても0.7秒以内に着く速さ
      const duration = Math.min(700, 300 + Math.abs(distance) * 0.1);
      const start = performance.now();
      let stopped = false;
      const stop = () => { stopped = true; };
      window.addEventListener('wheel', stop, { once: true, passive: true });
      window.addEventListener('touchstart', stop, { once: true, passive: true });
      const step = (now) => {
        if (stopped) return;
        const t = Math.min(1, (now - start) / duration);
        window.scrollTo({ top: startY + distance * ease(t), behavior: 'instant' });
        if (t < 1) { requestAnimationFrame(step); return; }
        window.removeEventListener('wheel', stop);
        window.removeEventListener('touchstart', stop);
        land();
      };
      requestAnimationFrame(step);
    });
  });
})();
