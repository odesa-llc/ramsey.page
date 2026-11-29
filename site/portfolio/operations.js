const scene = document.querySelector(".operations-demo");
const papers = [...scene.querySelectorAll(".demo-paper")];
const capture = scene.querySelector(".tidle-capture");
const entry = scene.querySelector(".tidle-entry");
const add = scene.querySelector(".tidle-add");
const activity = scene.querySelector(".tidle-activity");
const list = scene.querySelector(".tidle-list");
const rows = scene.querySelector(".tidle-rows");
const tasks = [...rows.children];

const easeOut = "cubic-bezier(.23, 1, .32, 1)";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let inView = false;
let playback;

function hold(duration) {
  return scene.animate([], { duration }).finished;
}

function setEntry(title) {
  entry.textContent = title ?? "New task";
  entry.toggleAttribute("data-placeholder", title == null);
}

function revealEntry(title) {
  setEntry(title);
  entry.animate({ opacity: [0, 1], transform: ["translateY(.26em)", "translateY(0)"] }, {
    duration: 255,
    easing: easeOut,
  });
}

function pulseAdd() {
  add.animate([
    { transform: "scale(1)", backgroundColor: "#423f45", color: "#f4f4f4" },
    { transform: "scale(.94)", backgroundColor: "#c8dee0", color: "#191a1c", offset: .22 },
    { transform: "scale(1)", backgroundColor: "#c8dee0", color: "#191a1c", offset: .48 },
    { transform: "scale(1)", backgroundColor: "#423f45", color: "#f4f4f4" },
  ], { duration: 350, easing: easeOut });
}

function appendTask(row) {
  const startHeight = list.offsetHeight;
  rows.append(row);
  list.animate({ height: [`${startHeight}px`, `${list.offsetHeight}px`] }, {
    duration: 395,
    easing: easeOut,
  });
  row.animate({ transform: ["translateY(-.4em)", "translateY(0)"], opacity: [0, 1] }, {
    duration: 320,
    easing: easeOut,
  });
}

async function addPaperTask(paper, row) {
  setEntry(null);
  activity.hidden = false;
  paper.hidden = false;
  const fall = paper.animate([
    { transform: "translate(-18px, -315px) rotate(-9deg) scale(.94)", easing: "cubic-bezier(.3, .76, .44, 1)" },
    { transform: "translateY(6px) rotate(1deg) scale(1.025)", offset: .54, easing: easeOut },
    { transform: "translateY(-7px) rotate(-1deg) scale(1)", offset: .67, easing: easeOut },
    { transform: "translateY(1px) rotate(0) scale(1)", offset: .75, easing: "cubic-bezier(.48, 0, .85, .44)" },
    { transform: "translateY(252px) rotate(0) scale(.9)" },
  ], { duration: 820, fill: "both" });

  await hold(515);
  revealEntry(row.querySelector(".tidle-task").textContent);
  await fall.finished;

  paper.hidden = true;
  fall.cancel();
  activity.hidden = true;
  pulseAdd();
  capture.animate({ transform: ["translateY(2px)", "translateY(0)"] }, { duration: 235, easing: easeOut });
  appendTask(row);
}

async function completeTask(row) {
  row.classList.add("is-complete");
  row.querySelector(".tidle-check").animate(
    { transform: ["scale(1)", "scale(1.2)", "scale(1)"] },
    { duration: 240, easing: easeOut },
  );
  await hold(330);

  const fade = row.animate(
    { opacity: [1, 0], transform: ["translateX(0)", "translateX(.4em)"] },
    { duration: 180, easing: "ease-in", fill: "forwards" },
  );
  await fade.finished;

  const startHeight = list.offsetHeight;
  const remaining = [...rows.children].filter((task) => task !== row);
  const startPositions = remaining.map((task) => task.offsetTop);
  row.remove();
  fade.cancel();

  const timing = { duration: 360, easing: easeOut };
  const reflow = list.animate({ height: [`${startHeight}px`, `${list.offsetHeight}px`] }, timing);
  remaining.forEach((task, index) => {
    const distance = startPositions[index] - task.offsetTop;
    if (distance) task.animate({ transform: [`translateY(${distance}px)`, "translateY(0)"] }, timing);
  });
  await reflow.finished;
}

function resetWidget(animated = false) {
  for (const animation of scene.getAnimations({ subtree: true })) {
    if (!("animationName" in animation)) animation.cancel();
  }

  papers.forEach((paper) => { paper.hidden = animated; });
  tasks.forEach((row) => row.classList.remove("is-complete"));
  rows.replaceChildren(...(animated ? [] : tasks));
  setEntry(null);
  activity.hidden = true;
}

async function playWidget() {
  resetWidget(true);
  await hold(550);

  for (const [index, row] of tasks.entries()) {
    await addPaperTask(papers[index], row);
    await hold(435);
  }

  setEntry(null);
  await hold(450);
  await completeTask(tasks[0]);
  await hold(400);
  await completeTask(tasks[2]);
}

function updateMotion() {
  const shouldRun = inView && !document.hidden && !reducedMotion.matches;

  if (shouldRun && !playback) {
    playback = new AbortController();
    const { signal } = playback;
    playWidget().catch((error) => {
      if (signal.aborted) return;
      playback = null;
      resetWidget();
      console.error(error);
    });
  } else if (!shouldRun && playback) {
    playback.abort();
    playback = null;
    resetWidget();
  }
}

if (!CSS.supports("scale", "calc(.152439cqw / 1px)")) {
  new ResizeObserver(([entry]) => {
    scene.style.transform = `scale(${entry.contentRect.width / 656})`;
  }).observe(scene.parentElement);
}

new IntersectionObserver(([entry]) => {
  inView = entry.intersectionRatio >= .5;
  updateMotion();
}, { threshold: .5 }).observe(scene);

reducedMotion.addEventListener("change", updateMotion);
document.addEventListener("visibilitychange", updateMotion);

const rentReel = document.querySelector("[data-rent]");
const rentPanel = rentReel.closest(".maslo-project__panel");
const rentPhoto = rentPanel.querySelector("img");
const monthlyRent = Number(rentReel.dataset.rent);
const formatRent = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const rentStops = [0, .375, .75, 1].map((fraction) => {
  const stop = document.createElement("span");
  stop.textContent = formatRent.format(Math.round(monthlyRent * fraction));
  return stop;
});
rentReel.replaceChildren(...rentStops);
const rentRest = `translateY(${-100 * (rentStops.length - 1) / rentStops.length}%)`;
rentReel.style.setProperty("--rent-rest", rentRest);

if (!reducedMotion.matches) {
  let rentInView = false;
  const rentObserver = new IntersectionObserver(([entry]) => {
    rentInView = entry.isIntersecting;
    startRentMotion();
  }, { rootMargin: "0px 0px -48px 0px" });

  function finishRentMotion() {
    rentObserver.disconnect();
    delete rentPanel.dataset.animation;
    reducedMotion.removeEventListener("change", finishRentMotion);
    rentPhoto.removeEventListener("load", startRentMotion);
    rentPhoto.removeEventListener("error", finishRentMotion);
    rentReel.removeEventListener("animationend", finishRentMotion);
  }

  function startRentMotion() {
    if (rentPanel.dataset.animation !== "waiting" || !rentInView || !rentPhoto.complete) return;
    if (!rentPhoto.naturalWidth) {
      finishRentMotion();
      return;
    }

    rentPanel.dataset.animation = "playing";
    rentObserver.disconnect();
    rentReel.addEventListener("animationend", finishRentMotion, { once: true });
  }

  rentPanel.dataset.animation = "waiting";
  reducedMotion.addEventListener("change", finishRentMotion, { once: true });
  rentPhoto.addEventListener("load", startRentMotion, { once: true });
  rentPhoto.addEventListener("error", finishRentMotion, { once: true });
  rentObserver.observe(rentPanel.querySelector(".maslo-project__threshold"));
}
