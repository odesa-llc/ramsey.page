(() => {
  const main = document.querySelector("main");
  if (location.hash === "#tricount") {
    history.replaceState(history.state, "", "#splitwise");
    document.getElementById("splitwise")?.scrollIntoView();
  }

  const dialog = document.querySelector(".project-focus");
  if (typeof dialog.showModal !== "function") return;

  const content = dialog.querySelector(".project-focus__content");
  const closeButton = dialog.querySelector(".project-focus__close");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const listing = new URL(".", document.baseURI);
  const base = document.querySelector("base");
  if (base) base.href = listing.href;
  const projects = new Map();
  const duration = 460;
  const slideEase = "cubic-bezier(.2, .72, .24, 1)";
  let active;

  function reset() {
    const { panel, placeholder, title, logo, opener, animations } = active;
    for (const animation of animations) animation.cancel();
    placeholder.replaceWith(panel);
    title.classList.remove("project-focus-source");
    logo.classList.remove("project-focus-source");
    dialog.close();
    dialog.scrollTop = 0;
    active.disposeAirlineStudy?.();
    content.replaceChildren();
    active = undefined;
    opener.focus({ preventScroll: true });
  }

  function close() {
    if (!active || active.closing) return;
    if (!active.animations.length || reducedMotion.matches ||
        active.viewportWidth !== innerWidth || active.viewportHeight !== innerHeight) {
      reset();
      return;
    }
    const closing = active;
    closing.closing = true;
    for (const animation of closing.animations) animation.reverse();
    Promise.allSettled(closing.animations.map(animation => animation.finished)).then(() => {
      if (active === closing) reset();
    });
  }

  function slide(element, from, heading = false) {
    const to = element.getBoundingClientRect();
    const dx = from.x - to.x;
    const dy = from.y - to.y;
    const frames = [
      { transform: `translate(${dx}px, ${dy}px)`, offset: 0, easing: slideEase },
      { transform: "none", offset: 1 },
    ];
    // The heading rises slightly faster so the artwork never crosses the name.
    if (heading) frames.splice(1, 0, {
      transform: `translate(${dx * .37}px, ${dy * .26}px)`,
      offset: .25,
      easing: slideEase,
    });
    return element.animate(frames, { duration, fill: "both" });
  }

  function open({ slug, section, panel, title, logo, detail }, opener, animate) {
    if (active) return;
    const titleBox = title.getBoundingClientRect();
    const logoBox = logo.getBoundingClientRect();
    const panelBox = panel.getBoundingClientRect();
    const headingStart = { x: Math.min(titleBox.left, logoBox.left), y: titleBox.top };
    const placeholder = document.createElement("div");
    placeholder.className = "operations__panel";
    placeholder.style.aspectRatio = getComputedStyle(panel).aspectRatio;
    placeholder.setAttribute("aria-hidden", "true");

    const heading = document.createElement("div");
    heading.className = "project-focus__heading";
    heading.style.height = titleBox.height + "px";
    const name = document.createElement("h2");
    name.className = "operations__title";
    name.id = "project-focus-title";
    name.tabIndex = -1;
    name.autofocus = true;
    name.textContent = title.textContent;
    name.style.fontSize = getComputedStyle(title).fontSize;
    const mark = logo.cloneNode(true);
    const manufacturerSelected = slug === "pwc" && section.querySelector("#pwc-manufacturer:checked");
    const details = manufacturerSelected ? undefined : detail?.content.cloneNode(true);
    const palette = details?.querySelector(".project-focus__palette");
    const actions = details?.querySelector(".operations__actions");
    const description = details?.querySelector(".project-focus__description");
    const findings = details?.querySelector(".project-focus__findings");
    findings?.remove();
    if (!palette) {
      for (const [element, box] of [[name, titleBox], [mark, logoBox]]) {
        Object.assign(element.style, {
          left: box.x - headingStart.x + "px",
          top: box.y - headingStart.y + "px",
          width: box.width + "px",
          height: box.height + "px",
        });
      }
    }
    heading.append(mark, name);
    if (palette) heading.append(palette);
    panel.replaceWith(placeholder);
    content.style.setProperty("--focus-artwork-width", panelBox.width + "px");
    content.append(heading);
    if (details) content.append(details);
    if (findings) {
      const columns = document.createElement("div");
      columns.className = "project-focus__columns";
      columns.append(panel, findings);
      content.append(columns);
    } else {
      content.append(panel);
    }
    title.classList.add("project-focus-source");
    logo.classList.add("project-focus-source");
    dialog.showModal();
    const disposeAirlineStudy = findings?.matches(".pwc-airline__study")
      ? initializeAirlineRoleStudy(findings)
      : undefined;

    const motionEnabled = !reducedMotion.matches;
    const animateOpening = animate && motionEnabled;
    const animations = !animateOpening
      ? [main.animate({ opacity: [0, 0] }, { duration: 0, fill: "both" })]
      : [
          slide(heading, headingStart, true),
          slide(panel, panelBox),
          main.animate({ opacity: [1, 0] }, { duration, fill: "both", easing: "ease-out" }),
          closeButton.animate(
            { opacity: [0, 1], transform: ["translateY(3px)", "none"] },
            { duration: 220, fill: "both", easing: "ease-out" },
          ),
        ];
    if (animateOpening) {
      for (const detailElement of [description, findings]) {
        if (detailElement) {
          animations.push(detailElement.animate({ opacity: [0, 1] }, { duration, easing: "ease-in" }));
        }
      }
    }
    if (actions && motionEnabled) {
      const reveal = actions.animate(
        { opacity: [0, 1] },
        { delay: animateOpening ? 260 : 80, duration: 180, fill: "backwards", easing: "ease-out" },
      );
      if (animateOpening) animations.push(reveal);
    }
    active = { slug, panel, placeholder, title, logo, opener, animations, disposeAirlineStudy, viewportWidth: innerWidth, viewportHeight: innerHeight };
    syncTab();
  }

  function projectTabs() {
    return Array.from(content.querySelectorAll('.project-focus__section-switch > input[type="radio"]'));
  }

  function syncTab() {
    const tabs = projectTabs();
    if (!tabs.length) return;
    const number = /^#[1-9]\d*$/.test(location.hash) ? Number(location.hash.slice(1)) : 1;
    const tab = tabs[number - 1] ?? tabs[0];
    tab.checked = true;
    const limitations = content.querySelector("#tidle-tracking-limitations");
    if (limitations) limitations.open = tab.id === "tidle-period-next";
    const hash = "#" + (tabs.indexOf(tab) + 1);
    if ((!location.hash || /^#\d+$/.test(location.hash)) && location.hash !== hash) {
      history.replaceState(history.state, "", location.pathname + location.search + hash);
    }
  }

  function syncRoute() {
    const slug = location.pathname.match(/\/([a-z]+)(?:\/(?:index\.html)?)?$/)?.[1];
    const project = projects.get(slug);
    if (!project) return close();
    if (active?.slug === slug && !active.closing) return syncTab();
    if (active) reset();
    project.section.scrollIntoView({ block: "nearest" });
    const url = new URL(slug, listing);
    url.search = location.search;
    url.hash = location.hash;
    if (location.href !== url.href) history.replaceState(history.state, "", url);
    open(project, project.trigger, false);
  }

  function returnToProjects() {
    if (!active || active.closing) return;
    if (history.state?.portfolioProject === active.slug) {
      history.go(-(history.state.projectSteps || 1));
    } else {
      listing.search = location.search;
      history.replaceState(history.state, "", listing);
      close();
    }
  }

  for (const section of main.querySelectorAll("section[data-project]")) {
    const slug = section.dataset.project;
    const title = section.querySelector(".operations__title");
    const logo = section.querySelector(".pwc-project__partners") ?? section.querySelector(".operations__project-icon");
    const panel = section.querySelector(".operations__panel");
    const detail = section.querySelector("template.project-focus__detail");
    const trigger = document.createElement("a");
    trigger.className = "project-focus__trigger";
    trigger.append(...title.childNodes);
    title.append(trigger);

    const artwork = document.createElement("a");
    artwork.className = "project-focus__artwork-trigger";
    artwork.setAttribute("aria-label", `Open ${title.textContent.trim()} project`);
    panel.append(artwork);

    const project = { slug, section, title, logo, panel, detail, trigger };
    projects.set(slug, project);
    const url = new URL(slug, listing);
    url.search = location.search;
    for (const link of [trigger, artwork]) {
      link.href = url.href;
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", event => {
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (active) return;
        history.pushState({ ...history.state, portfolioProject: slug, projectSteps: 1 }, "", url);
        open(project, link, true);
      });
    }
  }

  content.addEventListener("change", event => {
    const index = projectTabs().indexOf(event.target);
    if (index < 0 || !event.target.checked) return;
    const hash = "#" + (index + 1);
    if (location.hash !== hash) {
      const state = { ...history.state };
      // Close should go straight back to the listing across tab changes.
      if (state.portfolioProject === active.slug) state.projectSteps = (state.projectSteps || 1) + 1;
      history.pushState(state, "", location.pathname + location.search + hash);
    }
    syncTab();
  });

  closeButton.addEventListener("click", returnToProjects);
  dialog.addEventListener("cancel", event => {
    event.preventDefault();
    returnToProjects();
  });
  addEventListener("popstate", syncRoute);
  addEventListener("hashchange", syncRoute);
  syncRoute();
})();
