(() => {
  const catalog = {
    work: {
      "design-engineering": ["Design Engineering", "design engineer front-end engineering designed and built design technologist"],
      "ai-workflows": ["AI Workflows", "ai product design artificial intelligence generative ai"],
      "user-research": ["User Research", "ux research desk research reviews"],
      "product-analytics": ["Product Analytics", "activation metrics instrumentation measurement"],
      "enterprise-workflows": ["Enterprise Workflows", "enterprise ux b2b crm business processes access control"],
    },
    tools: {
      figma: ["Figma", "presentation layout", "figma-mark.svg"],
      react: ["React", "reactjs"],
      "html-css": ["HTML/CSS", "html css"],
      javascript: ["JavaScript", "vanilla js"],
      ga4: ["GA4", "google analytics 4"],
      firebase: ["Firebase", "firestore", "firebase-mark.svg"],
      salesforce: ["Salesforce", "crm", "salesforce-cloud.svg"],
    },
  };
  const selected = new Set();
  const projects = [...document.querySelectorAll("section[data-skills]")].map(element => ({
    element,
    skills: new Set(element.dataset.skills.split(/\s+/)),
  }));

  const filter = document.querySelector(".skill-filter");
  const toggle = filter.querySelector(".skill-filter__toggle");
  const panel = filter.querySelector(".skill-filter__panel");
  const search = filter.querySelector(".skill-filter__search");
  const active = filter.querySelector(".skill-filter__active");
  const all = filter.querySelector(".skill-filter__all");
  const groups = [...filter.querySelectorAll("[data-skill-group]")];
  const noSkills = filter.querySelector(".skill-filter__no-skills");
  const empty = document.querySelector(".skill-filter__empty");
  const status = document.querySelector(".skill-filter__status");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const entrances = new WeakMap();

  function animateEntrance(element, distance, delay = 0) {
    entrances.get(element)?.cancel();
    if (reducedMotion.matches || typeof element.animate !== "function") return;

    const animation = element.animate([
      { opacity: 0, transform: `translateY(${distance}px)` },
      { opacity: 1, transform: "translateY(0)" },
    ], { duration: 145, delay, easing: "cubic-bezier(.21,.68,.27,1)", fill: "backwards" });
    entrances.set(element, animation);
  }

  function animateOptionRows() {
    if (reducedMotion.matches) return;

    // Read positions before animating so each wrapped row enters together.
    const rows = new Map();
    for (const option of [all, ...choices.map(({ option }) => option)]) {
      if (option.hidden) continue;
      const top = option.offsetTop;
      if (!rows.has(top)) rows.set(top, []);
      rows.get(top).push(option);
    }

    [...rows.values()].forEach((row, index) => {
      const delay = 24 + Math.min(index, 5) * 32;
      for (const option of row) animateEntrance(option, 4, delay);
    });
  }

  function updateProjects() {
    for (const { id, option, remove } of choices) {
      option.setAttribute("aria-pressed", String(selected.has(id)));
      remove.hidden = !selected.has(id);
    }
    active.hidden = selected.size === 0;
    all.setAttribute("aria-pressed", String(selected.size === 0));

    let count = 0;
    for (const { element, skills } of projects) {
      const matches = [...selected].every(skill => skills.has(skill));
      element.hidden = !matches;
      if (matches) count++;
    }
    empty.hidden = count !== 0;
    status.textContent = count ? `Showing ${count} ${count === 1 ? "project" : "projects"}.` : "No projects match these filters.";
  }

  function createChoice(group, id, label, aliases, mark) {
    const option = document.createElement("button");
    option.type = "button";
    option.textContent = label;
    option.setAttribute("aria-pressed", "false");
    if (mark) {
      const logo = document.createElement("img");
      logo.className = "skill-filter__logo";
      logo.src = `assets/${mark}`;
      logo.alt = "";
      option.prepend(logo);
    }
    option.addEventListener("click", () => {
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      updateProjects();
      if (selected.has(id)) animateEntrance(remove, 4);
    });
    group.append(option);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = `${label} ×`;
    remove.setAttribute("aria-label", `Remove ${label} filter`);
    remove.hidden = true;
    remove.addEventListener("click", () => {
      selected.delete(id);
      updateProjects();
      toggle.focus();
    });
    active.append(remove);
    return { id, searchText: `${label} ${aliases}`.toLowerCase(), option, remove };
  }

  const choices = groups.flatMap(group =>
    Object.entries(catalog[group.dataset.skillGroup]).map(([id, [label, aliases, mark]]) =>
      createChoice(group, id, label, aliases, mark)
    )
  );

  function searchSkills() {
    const query = search.value.trim().toLowerCase();
    all.hidden = query !== "";
    for (const { option, searchText } of choices) option.hidden = !searchText.includes(query);
    for (const group of groups) group.parentElement.hidden = !group.querySelector("button:not([hidden])");
    noSkills.hidden = choices.some(({ option }) => !option.hidden);
  }

  function setOpen(open) {
    toggle.setAttribute("aria-expanded", String(open));
    panel.hidden = !open;
    if (open) {
      search.value = "";
      searchSkills();
      animateEntrance(panel, -4);
      animateOptionRows();
      search.focus({ preventScroll: true });
    }
  }

  toggle.addEventListener("click", () => setOpen(panel.hidden));
  all.addEventListener("click", () => {
    selected.clear();
    updateProjects();
  });
  search.addEventListener("input", searchSkills);
  filter.addEventListener("keydown", event => {
    if (event.key !== "Escape" || panel.hidden) return;
    event.preventDefault();
    setOpen(false);
    toggle.focus();
  });
  filter.addEventListener("focusout", event => {
    if (event.relatedTarget && !filter.contains(event.relatedTarget)) setOpen(false);
  });
  document.addEventListener("click", event => {
    if (!filter.contains(event.target) && !panel.hidden) setOpen(false);
  });
  empty.querySelector(".skill-filter__clear").addEventListener("click", () => {
    selected.clear();
    updateProjects();
    setOpen(false);
    toggle.focus();
  });

  filter.hidden = false;
  animateEntrance(toggle, 4);
})();
