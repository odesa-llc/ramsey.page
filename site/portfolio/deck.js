(() => {
  const canvas = document.querySelector("#canvas");
  const pages = Array.from(canvas.querySelectorAll(".page"));
  const bonus = document.querySelector("#bonus");
  const contents = document.querySelector("#contents");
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

  function stillOrLoop(page, play) {
    for (const image of page.querySelectorAll("[data-loop]")) {
      const file = play ? image.dataset.loop : image.dataset.still;
      if (image.getAttribute("src") === file) continue;
      image.setAttribute("src", file);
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
    const canPlay = Boolean(page.querySelector("[data-loop]"));
    const wantsMotion = motionChoice ?? !reduced.matches;
    canvas.toggleAttribute("data-motion", wantsMotion);
    motion.hidden = !canPlay;
    const action = wantsMotion ? "Pause motion" : "Play motion";
    motion.dataset.paused = String(!wantsMotion);
    motion.setAttribute("aria-label", action);
    motion.title = action;
    stillOrLoop(page, canPlay && wantsMotion && !document.hidden);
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
  menuOpen.addEventListener("click", () => contents.showModal());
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
    if (contents.open || plans.open || gallery.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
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
    if (contents.open || plans.open || gallery.open || event.ctrlKey || document.documentElement.scrollHeight > innerHeight + 3) return;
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
    if (event.touches.length !== 1 || event.target.closest("a, button:not(.sheet):not(#notes-preview):not(#plans-demo)")) {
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

  // Both feature groups link into the same eight-screen gallery.
  const screens = [
    ["01-Tidle-Notes.png?v=95de2abe", "Turn notes into tasks"],
    ["02-Tidle-Email.png?v=037439af", "Turn emails into tasks"],
    ["03-Tidle-Board.png?v=ff71f0f0", "Organize tasks by day"],
    ["04-Tidle-Chats.png?v=d492e8d1", "Turn chats into tasks"],
    ["05-Tidle-Dictation.png?v=fd115815", "Dictate your notes"],
    ["06-Tidle-Priorities.png?v=e4a0dc45", "Prioritize your tasks"],
    ["07-Tidle-Reminders.png", "Set reminders for any task"],
    ["08-Tidle-Metrics.png?v=b7d9a148", "Spot your busiest days in Trends"]
  ].map(([file, title]) => ({ src: "assets/tidle/" + file, title }));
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
      const {src, title} = screens[index];
      const button = document.createElement("button");
      button.className = "sheet";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "Open " + title);
      const image = new Image(1284, 2778);
      image.loading = "lazy";
      image.draggable = false;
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
