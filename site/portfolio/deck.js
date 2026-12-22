(() => {
  const canvas = document.querySelector("#canvas");
  const pages = Array.from(canvas.querySelectorAll(".page"));
  const bonus = document.querySelector("#bonus");
  const contents = document.querySelector("#contents");
  const menuOpen = document.querySelector("#contents-open");
  const previous = document.querySelector("#previous");
  const next = document.querySelector("#next");
  const motion = document.querySelector("#motion");
  const fullscreen = document.querySelector("#fullscreen");
  const progress = document.querySelector("#progress");
  const counter = document.querySelector("#counter");
  const announcement = document.querySelector("#announcement");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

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

  function updateMotion() {
    const page = pages[current];
    const canPlay = Boolean(page.querySelector("[data-loop]"));
    const wantsMotion = motionChoice ?? !reduced.matches;
    motion.hidden = !canPlay;
    const action = wantsMotion ? "Pause motion" : "Play motion";
    motion.dataset.paused = String(!wantsMotion);
    motion.setAttribute("aria-label", action);
    motion.title = action;
    stillOrLoop(page, canPlay && wantsMotion && !document.hidden);
  }

  function indexForHash(hash = location.hash) {
    const slug = hash === "#bonus" ? bonus.querySelector(".page").id : hash.slice(1);
    return pages.findIndex(page => page.id === slug);
  }

  function go(index, { historyMode = "push", animate = true } = {}) {
    if (index < 0 || index >= pages.length || index === current) return;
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
    if (contents.open || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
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
    if (contents.open || event.ctrlKey || document.documentElement.scrollHeight > innerHeight + 3) return;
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
    if (event.touches.length !== 1 || event.target.closest("a, button")) {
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

  restore();
})();
