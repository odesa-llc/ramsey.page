(() => {
  const canvas = document.querySelector("#canvas");
  const pages = Array.from(canvas.querySelectorAll(".page"));
  const bonus = document.querySelector("#bonus");
  const contents = document.querySelector("#contents");
  const siteDialog = document.querySelector("#site-dialog");
  const plans = document.querySelector("#plans");
  const gallery = document.querySelector("#gallery");
  const menuOpen = document.querySelector("#contents-open");
  const previous = document.querySelector("#previous");
  const next = document.querySelector("#next");
  const motion = document.querySelector("#motion");
  const fullscreen = document.querySelector("#fullscreen");
  const progress = document.querySelector("#progress");
  const counter = document.querySelector("#counter");
  const announcement = document.querySelector("#announcement");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const notesImage = document.querySelector("#notes-preview img");
  const typing = document.querySelector("#notes-typing");
  let typingAnimation;

  let current = -1;
  let motionChoice = null;
  let wheelSum = 0;
  let wheelLocked = false;
  let wheelTimeout;
  let touchStart = null;

  const cover = canvas.querySelector(".cover-composite");
  function useOriginal(image) {
    if (image === cover) {
      cover.replaceWith(document.querySelector("#cover-layers").content.cloneNode(true));
    } else if (image.dataset.fallback) {
      const source = image.dataset.fallback;
      delete image.dataset.fallback;
      image.src = source;
    }
  }
  document.addEventListener("error", ({ target }) => {
    if (target instanceof HTMLImageElement) useOriginal(target);
    if (target instanceof HTMLVideoElement) target.removeAttribute("data-playing");
  }, true);
  if (cover.complete && !cover.naturalWidth) useOriginal(cover);

  async function prepareImages(index) {
    // Let the visible slide finish first. Warm only the next slide's stills,
    // using the actual elements so the browser can reuse the decoded images.
    const images = pages[index].querySelectorAll("img");
    await Promise.allSettled(Array.from(images, image => {
      image.fetchPriority = "high";
      image.loading = "eager";
      return image.decode();
    }));
    const nextPage = pages[index + 1];
    if (!nextPage || current !== index || document.hidden || navigator.connection?.saveData) return;
    for (const image of nextPage.querySelectorAll('img[loading="lazy"]')) {
      image.fetchPriority = "low";
      image.loading = "eager";
    }
  }

  function stillOrLoop(page, play) {
    for (const video of page.querySelectorAll("video")) {
      if (!play) {
        video.pause();
        video.removeAttribute("data-playing");
        continue;
      }
      video.play().then(() => {
        if (!video.paused) video.setAttribute("data-playing", "");
      }).catch(() => {
        // A quick slide change or blocked autoplay leaves the still visible.
      });
    }
  }

  function prepareCoverTitle() {
    const title = document.querySelector(".cover-title");
    const lines = Array.from(title.children);
    // Keep a single readable heading and reserve each letter's final position.
    title.setAttribute("aria-label", lines.map(line => line.textContent).join(" "));
    let at = 90;
    for (const line of lines) {
      const text = line.textContent;
      line.setAttribute("aria-hidden", "true");
      line.replaceChildren(...Array.from(text, (letter, index) => {
        const span = document.createElement("span");
        span.textContent = letter;
        // Pause after “Hi,” and keep the same pace across the line break.
        const last = line === title.lastElementChild && index === text.length - 1;
        const hold = last ? 210 : letter === "," ? 360 : 42;
        span.style.setProperty("--at", at + "ms");
        span.style.setProperty("--hold", hold + "ms");
        at += hold;
        return span;
      }));
    }
  }

  function updateTyping(play) {
    if (!play) {
      typingAnimation?.cancel();
      typingAnimation = null;
      return;
    }
    if (typingAnimation || !notesImage.naturalWidth || !typing.animate) return;

    // Each row starts with its vertical center, then the gaps between glyphs
    // in the original 1284 × 2778 Notes screenshot, including spaces.
    const lines = [
      [1199, 195, 234, 264, 293, 302, 330, 348, 365, 394, 412, 421, 452, 482, 508, 536, 545, 561, 590, 608, 618, 640, 677, 688, 733, 744, 774, 802, 820, 848, 875],
      [1283, 195, 230, 258, 286, 295, 324, 367, 378, 421, 450, 479, 496, 508, 536, 568, 580, 608, 638, 654, 683, 710],
      [1368, 195, 229, 239, 269, 297, 308, 336, 368, 378, 409, 426, 454, 482, 512, 530, 539, 568, 595]
    ];
    const frames = [];
    let time = 0;
    for (const [y, ...stops] of lines) {
      for (const x of stops) {
        frames.push({ transform: `translate(${x}px, ${y}px)`, visibility: "visible", offset: time, easing: "steps(1, end)" });
        time += 34;
      }
      time += 110; // Brief pause at each return.
    }
    const duration = frames.at(-1).offset;
    for (const frame of frames) frame.offset /= duration;
    typingAnimation = typing.animate(frames, { duration, delay: 280, fill: "backwards" });
  }

  function updateMotion() {
    const page = pages[current];
    const canPlay = Boolean(page.querySelector("video"));
    const wantsMotion = motionChoice ?? !reduced.matches;
    canvas.toggleAttribute("data-motion", wantsMotion);
    motion.hidden = !canPlay;
    const action = wantsMotion ? "Pause motion" : "Play motion";
    motion.dataset.paused = String(!wantsMotion);
    motion.setAttribute("aria-label", action);
    motion.title = action;
    stillOrLoop(page, canPlay && wantsMotion && !document.hidden);
    signup.setActive(page.id === "tidle-waitlist", wantsMotion);
    updateTyping(page.id === "tidle" && wantsMotion && !reduced.matches);
  }

  function indexForHash(hash = location.hash) {
    if (hash === "#tidle-web") hash = "#tidle-screens";
    const slug = hash === "#bonus" ? bonus.querySelector(".page").id : hash.slice(1);
    return pages.findIndex(page => page.id === slug);
  }

  function go(index, { historyMode = "push", animate = true } = {}) {
    if (index < 0 || index >= pages.length || index === current) return;
    if (gallery.open) gallery.close();
    if (plans.open) plans.close();
    if (siteDialog.open) siteDialog.close();
    const outgoing = pages[current];
    const incoming = pages[index];
    if (outgoing) {
      outgoing.hidden = true;
      delete outgoing.dataset.entry;
      stillOrLoop(outgoing, false);
    }
    // A direct link can open any slide, including one in the bonus section.
    if (!outgoing) {
      for (const page of pages) page.hidden = page !== incoming;
    }
    bonus.hidden = !bonus.contains(incoming);
    incoming.hidden = false;
    if (animate && current !== -1) {
      incoming.dataset.entry = index > current ? "forward" : "back";
    }

    current = index;
    prepareImages(index);
    const hash = "#" + incoming.id;
    if (historyMode === "push" && location.hash !== hash) {
      history.pushState(null, "", hash);
    }
    previous.disabled = index === 0;
    next.disabled = index === pages.length - 1;
    progress.value = index + 1;
    counter.textContent = String(index + 1).padStart(2, "0") + " / " + String(pages.length).padStart(2, "0");
    announcement.textContent = "Slide " + incoming.getAttribute("aria-label");
    for (const link of contents.querySelectorAll("a[href^='#']")) {
      if (link.hash === hash) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    updateMotion();
  }

  function restore() {
    const oldSlides = { "#leather-bags-belt": "#handbags", "#barrotes": "#beanies" };
    if (oldSlides[location.hash]) {
      history.replaceState(history.state, "", oldSlides[location.hash]);
    }
    go(Math.max(0, indexForHash()), { historyMode: "none", animate: false });
  }

  previous.addEventListener("click", () => go(current - 1));
  next.addEventListener("click", () => go(current + 1));
  menuOpen.addEventListener("click", () => {
    contents.showModal();
    signup.sync();
  });
  contents.addEventListener("close", () => signup.sync());
  contents.addEventListener("click", event => {
    if (event.target === contents) {
      const rect = contents.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right
          || event.clientY < rect.top || event.clientY > rect.bottom) contents.close();
    }
  });

  motion.addEventListener("click", () => {
    motionChoice = !(motionChoice ?? !reduced.matches);
    updateMotion();
  });
  reduced.addEventListener("change", updateMotion);
  notesImage.addEventListener("load", updateMotion);
  document.addEventListener("visibilitychange", updateMotion);

  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    const link = event.target.closest("a[href^='#']");
    if (!link) return;
    const index = indexForHash(link.hash);
    if (index < 0) return;
    event.preventDefault();
    if (contents.open) contents.close();
    go(index);
  });

  window.addEventListener("popstate", restore);
  window.addEventListener("hashchange", restore);

  document.addEventListener("keydown", event => {
    if (contents.open || plans.open || siteDialog.open || gallery.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.target.closest("input, textarea, select, [contenteditable='true']")) return;
    if (event.code === "Space" && event.target.closest("a, button")) return;
    let index;
    if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(event.key)) {
      index = current + (event.shiftKey && event.key === " " ? -1 : 1);
    } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(event.key)) {
      index = current - 1;
    } else if (event.key === "Home") {
      index = 0;
    } else if (event.key === "End") {
      index = pages.length - 1;
    } else {
      return;
    }
    event.preventDefault();
    if (!event.repeat) go(index);
  });

  document.querySelector(".stage").addEventListener("wheel", event => {
    if (contents.open || plans.open || siteDialog.open || gallery.open || event.ctrlKey || document.documentElement.scrollHeight > innerHeight + 3) return;
    const primary = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.deltaY : event.deltaX;
    if (!primary) return;
    event.preventDefault();
    window.clearTimeout(wheelTimeout);
    wheelTimeout = window.setTimeout(() => {
      wheelLocked = false;
      wheelSum = 0;
    }, 200);
    if (wheelLocked) return;

    const pixels = primary * (event.deltaMode === 1 ? 17 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.sign(wheelSum) !== Math.sign(pixels)) wheelSum = 0;
    wheelSum += pixels;
    if (Math.abs(wheelSum) >= 38) {
      wheelLocked = true;
      go(current + Math.sign(wheelSum));
    }
  }, { passive: false });

  canvas.addEventListener("touchstart", event => {
    if (event.touches.length !== 1 || event.target.closest("a, button:not(.sheet):not(.app-preview):not(#plans-demo)")) {
      touchStart = null;
      return;
    }
    const contact = event.touches[0];
    touchStart = { x: contact.clientX, y: contact.clientY };
  }, { passive: true });

  canvas.addEventListener("touchend", event => {
    if (!touchStart) return;
    const origin = touchStart;
    touchStart = null;
    const contact = event.changedTouches[0];
    if (!contact) return;
    const x = contact.clientX - origin.x;
    const y = contact.clientY - origin.y;
    const primary = Math.abs(x) >= Math.abs(y) ? x : y;
    if (Math.abs(primary) >= 48) go(current - Math.sign(primary));
  }, { passive: true });

  canvas.addEventListener("touchcancel", () => { touchStart = null; }, { passive: true });

  if (document.fullscreenEnabled) {
    fullscreen.hidden = false;
    fullscreen.addEventListener("click", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        announcement.textContent = "Fullscreen is unavailable in this browser window.";
      }
    });
    document.addEventListener("fullscreenchange", () => {
      fullscreen.textContent = document.fullscreenElement ? "Exit fullscreen" : "Fullscreen";
    });
  }

  // Local Tidle+ prototype. No purchase or account connection.
  const planForm = plans.querySelector("form");
  const heading = plans.querySelector("h2");
  const description = plans.querySelector("#plan-description");
  const originalHeading = heading.textContent;
  const limitMessage = description.textContent;
  const choices = plans.querySelector("fieldset");
  const summary = plans.querySelector(".plus-summary");
  const primary = plans.querySelector(".plus-primary");
  const secondary = plans.querySelector(".plus-secondary");

  function showPlan(preview) {
    const selected = choices.querySelector("input:checked");
    const option = selected.closest("label");
    heading.textContent = preview ? selected.value + " plan preview" : originalHeading;
    description.textContent = preview
      ? "Tidle+ includes 300 AI captures each month across all your workspaces."
      : limitMessage;
    choices.hidden = preview;
    summary.hidden = !preview;
    summary.querySelector("strong").textContent = option.querySelector(".plus-price").textContent;
    summary.querySelector("p").textContent = option.querySelector(".plus-detail").textContent
      + (option.querySelector("small") ? " · Save $12 a year" : "");
    primary.textContent = preview ? "Done" : "Preview " + selected.value.toLowerCase() + " plan";
    secondary.textContent = preview ? "Compare plans" : "Not now";
  }

  document.querySelector("#plans-demo").addEventListener("click", () => {
    planForm.reset();
    showPlan(false);
    plans.showModal();
    plans.scrollTop = 0;
  });
  choices.addEventListener("change", () => showPlan(false));
  primary.addEventListener("click", () => {
    if (choices.hidden) return plans.close();
    showPlan(true);
    heading.focus();
  });
  secondary.addEventListener("click", () => {
    if (!choices.hidden) return plans.close();
    showPlan(false);
    choices.querySelector("input:checked").focus();
  });
  plans.addEventListener("click", event => {
    if (event.target === plans) plans.close();
  });

  // This is a local demonstration. Reactions stay in the deck.
  const pile = document.querySelector(".resolutions");
  const papers = Array.from(pile.querySelectorAll(".resolution"));
  const cheer = document.querySelector("#cheer");
  const stack = [...papers];
  function bringForward(paper) {
    if (stack.at(-1) === paper) return;
    stack.at(-1).classList.remove("front");
    stack.splice(stack.indexOf(paper), 1);
    stack.push(paper);
    paper.classList.add("front");
    stack.forEach((note, index) => note.style.setProperty("--stack", index + 1));
  }
  for (const paper of papers) {
    paper.setAttribute("aria-label", "Rooting for you, " + paper.textContent);
    paper.append(cheer.content.cloneNode(true));
    let drag;
    let moved = false;
    paper.addEventListener("pointerdown", event => {
      if (!event.isPrimary || event.button !== 0) return;
      moved = false;
      paper.setPointerCapture(event.pointerId);
      drag = {
        x: event.clientX, y: event.clientY,
        left: paper.offsetLeft, top: paper.offsetTop
      };
      bringForward(paper);
    });
    paper.addEventListener("pointermove", event => {
      if (!drag || !paper.hasPointerCapture(event.pointerId)) return;
      const dx = event.clientX - drag.x;
      const dy = event.clientY - drag.y;
      if (!moved && Math.hypot(dx, dy) < 5) return;
      moved = true;
      paper.classList.add("dragging");
      const x = (drag.left + dx) / pile.clientWidth * 100;
      const y = (drag.top + dy) / pile.clientHeight * 100;
      paper.style.left = Math.max(14, Math.min(86, x)) + "%";
      paper.style.top = Math.max(20, Math.min(80, y)) + "%";
    });
    paper.addEventListener("lostpointercapture", () => {
      drag = null;
      paper.classList.remove("dragging");
    });
    paper.addEventListener("click", event => {
      if (moved && event.detail) return;
      if (!event.detail) bringForward(paper);
      paper.setAttribute("aria-pressed", paper.getAttribute("aria-pressed") !== "true");
    });
  }
  document.querySelector("#shuffle-notes").addEventListener("click", () => {
    // Rotate the stack so every shuffle reveals a different resolution.
    const shift = 1 + Math.floor(Math.random() * (papers.length - 1));
    for (const paper of papers) {
      paper.style.removeProperty("left");
      paper.style.removeProperty("top");
      paper.style.removeProperty("--stack");
      paper.dataset.spot = (Number(paper.dataset.spot) + shift) % papers.length;
      paper.classList.toggle("front", paper.dataset.spot === "0");
    }
    stack.sort((a, b) => b.dataset.spot - a.dataset.spot);
  });

  // Only the separate “Visit the waitlist” link leaves the portfolio.
  const art = document.querySelector(".site-art");
  const siteWindow = art.querySelector(".site-window");
  const expand = document.querySelector("#expand-site");
  expand.addEventListener("click", () => {
    siteWindow.removeAttribute("data-entering");
    siteDialog.append(siteWindow);
    siteDialog.showModal();
  });
  siteDialog.addEventListener("close", () => art.append(siteWindow));
  siteDialog.addEventListener("click", event => {
    if (event.target === siteDialog) siteDialog.close();
  });

  // One clock keeps the pointer, typing and paper in sync through pause and zoom.
  const signup = (() => {
    const scene = siteWindow.querySelector(".signup-scene");
    const sheet = scene.querySelector(".signup-sheet");
    const paper = scene.querySelector(".draft-note");
    const words = scene.querySelector(".draft-words");
    const count = scene.querySelector(".draft-count");
    const email = scene.querySelector(".sample-email span");
    const post = scene.querySelector(".sample-post");
    const pointer = scene.querySelector(".demo-pointer");
    const ring = scene.querySelector(".demo-click");
    const toast = scene.querySelector(".signup-toast");
    const add = siteWindow.querySelector(".site-add");
    const controls = document.querySelectorAll(".playback");
    const board = [pile, add, siteWindow.querySelector("#shuffle-notes")];
    const goal = pile.querySelector(".lemon").firstChild.textContent;
    const duration = 9650;
    let active = false;
    let autoPlayEnabled;
    let running = false;
    let elapsed = 0;
    let previousTime;
    let request;

    // Coordinates are percentages of the page below the browser toolbar.
    const path = [
      [630, 85, 67], [1630, 53, 92], [1930, 53, 92], [2610, 35, 24],
      [3920, 35, 24], [4570, 38, 65], [5700, 38, 65], [6230, 57, 78],
      [6630, 57, 78], [7600, 82, 71]
    ];
    function coverBoard(covered) {
      if (pile.inert === covered) return;
      for (const element of board) element.inert = covered;
    }

    function draw(ms) {
      function ease(from, to) {
        const t = Math.max(0, Math.min(1, (ms - from) / (to - from)));
        return t * t * (3 - 2 * t);
      }
      const press = at => ease(at - 85, at) - ease(at, at + 140);
      let [start, x, y] = path[0];
      for (const [end, nextX, nextY] of path.slice(1)) {
        const progress = ease(start, end);
        x += (nextX - x) * progress;
        y += (nextY - y) * progress - Math.sin(progress * Math.PI) * 2.4;
        if (ms < end) break;
        start = end;
      }
      pointer.style.left = ring.style.left = x + "%";
      pointer.style.top = ring.style.top = y + "%";
      const clicked = ms < 4000 ? 1760 : ms < 5500 ? 4660 : 6380;
      const pulse = ease(clicked, clicked + 350);
      pointer.style.opacity = ease(620, 920) - ease(2600, 2830) + ease(3850, 4100)
        - ease(4760, 5000) + ease(5650, 5860) - ease(7110, 7670);
      pointer.style.scale = 1 - .21 * press(clicked);
      ring.style.opacity = ms >= clicked ? .95 * (1 - pulse) : 0;
      ring.style.scale = .2 + pulse;
      add.style.scale = 1 - .07 * press(1760);
      post.style.scale = 1 - .05 * press(6380);

      const open = ease(1860, 2150);
      const drop = ease(6770, 7510);
      siteWindow.toggleAttribute("data-before", ms < 6570);
      siteWindow.toggleAttribute("data-landing", ms >= 6570 && ms < 7500);
      coverBoard(ms >= 1860 && ms < 7510);
      sheet.style.opacity = open - ease(6730, 7150);
      const length = [2770,2860,2960,3090,3220,3320,3420,3560,3680,3790].filter(at => at <= ms).length;
      if (words.textContent.length !== length || !count.textContent) {
        words.textContent = goal.slice(0, length);
        count.textContent = length + " / 100";
      }
      words.classList.toggle("typing", ms >= 2490 && ms < 4580);
      const address = "alex@example.com".slice(0, Math.max(0, Math.floor((ms - 4740) / 54)));
      if (email.textContent !== address) email.textContent = address;
      email.classList.toggle("typing", ms >= 4620 && ms < 6320);

      // The writing sheet shrinks into the top slot of the six-note pile.
      paper.style.opacity = open - ease(7430, 7590);
      paper.style.top = 26.5 + 32.3 * drop + 4 * (1 - open) + "%";
      paper.style.left = 50 - .28 * drop + 3.8 * Math.sin(Math.PI * drop) + "%";
      paper.style.width = 42 - 23.76 * drop + "%";
      paper.style.height = 40.5 - 11.7 * drop + "%";
      paper.style.rotate = -7 * drop - 4.5 * Math.sin(Math.PI * drop) + "deg";
      paper.firstElementChild.style.opacity = 1 - ease(6750, 7010);
      count.style.opacity = .61 * (1 - ease(6750, 7010));
      words.style.left = 9 + 41 * drop + "%";
      words.style.translate = (-50 * drop) + "% -50%";
      words.style.fontSize = 4.95 - 2.04 * drop + "cqw";
      const saved = ease(7550, 7830) - ease(9160, 9480);
      toast.style.opacity = saved;
      toast.style.transform = "translateY(" + (1 - saved) * 24 + "%)";
      add.style.opacity = 1 - saved;
    }

    function tick(now) {
      elapsed += now - (previousTime ?? now);
      previousTime = now;
      if (elapsed >= duration) return finish();
      draw(elapsed);
      request = requestAnimationFrame(tick);
    }

    function sync() {
      cancelAnimationFrame(request);
      previousTime = null;
      const action = running ? "Pause" : elapsed === duration ? "Replay" : elapsed ? "Resume" : "Play";
      for (const control of controls) {
        control.dataset.action = action.toLowerCase();
        control.setAttribute("aria-label", action + " signup demo");
        control.querySelector("span").textContent = action + " demo";
      }
      if (running && active && !contents.open && !document.hidden) request = requestAnimationFrame(tick);
    }

    function finish() {
      running = false;
      elapsed = duration;
      scene.hidden = true;
      coverBoard(false);
      siteWindow.removeAttribute("data-before");
      siteWindow.removeAttribute("data-landing");
      add.style.removeProperty("scale");
      add.style.removeProperty("opacity");
      sync();
    }

    function start(at = 0) {
      elapsed = at;
      running = true;
      scene.hidden = false;
      siteWindow.setAttribute("data-starting", "");
      papers.forEach((note, i) => {
        note.removeAttribute("style");
        note.dataset.spot = papers.length - i - 1;
        note.classList.toggle("front", i === papers.length - 1);
      });
      stack.splice(0, stack.length, ...papers);
      draw(at);
      void pile.offsetWidth;
      siteWindow.removeAttribute("data-starting");
      sync();
    }

    function setActive(visible, autoplay) {
      if (active === visible && autoPlayEnabled === autoplay) return sync();
      autoPlayEnabled = autoplay;
      active = visible;
      siteWindow.toggleAttribute("data-entering", active && autoplay);
      finish();
      elapsed = 0;
      if (active && autoplay) start();
      else sync();
    }
    for (const control of controls) {
      control.addEventListener("click", () => {
        if (scene.hidden) return start();
        running = !running;
        sync();
      });
    }
    add.addEventListener("click", () => start(1760));
    function interact(event) {
      if (!scene.hidden && event.target.closest(".resolution, #shuffle-notes")) finish();
    }
    siteWindow.addEventListener("pointerdown", interact, true);
    siteWindow.addEventListener("focusin", interact);
    return { setActive, sync };
  })();

  // Both feature groups link into the same eight-screen gallery.
  const screens = [
    ["01-Tidle-Notes.webp?v=f8149aa5", "Turn notes into tasks"],
    ["02-Tidle-Email.webp?v=00ea0e38", "Turn emails into tasks"],
    ["03-Tidle-Board.webp?v=be79ee29", "Organize tasks by day"],
    ["04-Tidle-Chats.webp?v=e0fd006c", "Turn chats into tasks"],
    ["05-Tidle-Dictation.webp?v=88b8f7a7", "Dictate your notes"],
    ["06-Tidle-Priorities.webp?v=2e37e1d5", "Prioritize your tasks"],
    ["07-Tidle-Reminders.webp?v=db7d37e0", "Set reminders for any task"],
    ["08-Tidle-Metrics.webp?v=aca45963", "Spot your busiest days in Trends"]
  ].map(([file, title]) => ({
    src: "assets/tidle/" + file,
    fallback: "assets/tidle/" + file.split(".")[0] + ".png",
    title
  }));
  const strip = document.querySelector("#tidle-screens .strip");
  const options = document.querySelectorAll("#tidle-screens [data-feature]");
  const descriptions = document.querySelectorAll("#tidle-screens .reading section");
  const fullImage = gallery.querySelector("#big");
  const back = gallery.querySelector("#back");
  const forward = gallery.querySelector("#forward");
  let frame = 0;

  function showFrame(index) {
    if (index < 0 || index >= screens.length) return;
    frame = index;
    fullImage.dataset.fallback = screens[index].fallback;
    fullImage.src = screens[index].src;
    fullImage.alt = screens[index].title;
    gallery.querySelector("#frame-count").textContent =
      String(frame + 1).padStart(2, "0") + " / " + String(screens.length).padStart(2, "0");
    gallery.querySelector("#frame-prog").value = frame + 1;
    back.disabled = frame === 0;
    forward.disabled = frame === screens.length - 1;
  }

  function openGallery(index) {
    showFrame(index);
    gallery.showModal();
  }

  function showFeature(feature) {
    const indices = feature === "capture" ? [1, 2, 3] : [5, 6, 7];
    for (const description of descriptions) {
      description.hidden = description.id !== feature;
    }
    strip.replaceChildren(...indices.map(index => {
      const {src, fallback, title} = screens[index];
      const button = document.createElement("button");
      button.className = "sheet";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "Open " + title);
      const image = new Image(1284, 2778);
      image.loading = "lazy";
      image.draggable = false;
      image.dataset.fallback = fallback;
      image.src = src;
      image.alt = title;
      const zoom = document.createElement("span");
      zoom.className = "zoom";
      zoom.setAttribute("aria-hidden", "true");
      zoom.textContent = "+";
      button.append(image, zoom);
      button.addEventListener("click", () => openGallery(index));
      return button;
    }));
    for (const option of options) {
      option.setAttribute("aria-pressed", String(option.dataset.feature === feature));
    }
  }

  for (const option of options) {
    option.addEventListener("click", () => showFeature(option.dataset.feature));
  }
  document.querySelector("#notes-preview").addEventListener("click", () => openGallery(0));
  document.querySelector("#board-preview").addEventListener("click", () => openGallery(2));
  document.querySelector("#open-all").addEventListener("click", () => openGallery(0));
  back.addEventListener("click", () => showFrame(frame - 1));
  forward.addEventListener("click", () => showFrame(frame + 1));
  // At either end a disabled navigation button can lose focus to the document.
  document.addEventListener("keydown", event => {
    if (!gallery.open || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
    const keys = { ArrowRight: frame + 1, PageDown: frame + 1, ArrowLeft: frame - 1,
      PageUp: frame - 1, Home: 0, End: screens.length - 1 };
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    showFrame(keys[event.key]);
  });

  const stage = gallery.querySelector("#light-stage");
  let swipeStart = null;
  stage.addEventListener("touchstart", event => {
    swipeStart = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  stage.addEventListener("touchend", event => {
    if (!swipeStart) return;
    const x = event.changedTouches[0].clientX - swipeStart.clientX;
    const y = event.changedTouches[0].clientY - swipeStart.clientY;
    swipeStart = null;
    if (Math.abs(x) > 50 && Math.abs(x) > Math.abs(y) * 1.5) showFrame(frame - Math.sign(x));
  }, { passive: true });
  stage.addEventListener("touchcancel", () => { swipeStart = null; }, { passive: true });

  prepareCoverTitle();
  showFeature("capture");
  restore();
})();
