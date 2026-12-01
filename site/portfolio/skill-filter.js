(() => {
  const catalog = {
    "zero-to-one": ["0→1 Product", "0 to 1 zero to one greenfield from scratch"],
    "3d-visualization": ["3D Visualization", "3d visualisation 3d preview interactive model"],
    ai: ["AI Product Design", "artificial intelligence machine learning ai-assisted generative ai"],
    "brand-design": ["Brand Design", "branding visual identity rebrand"],
    "creative-coding": ["Creative Coding", "interactive web generative design"],
    "design-engineering": ["Design Engineering", "design engineer front-end engineering design technologist code"],
    "enterprise-ux": ["Enterprise UX", "b2b enterprise product design internal tools"],
    firebase: ["Firebase", "backend"],
    "interaction-design": ["Interaction Design", "ixd interaction patterns"],
    ios: ["iOS", "iphone ipad app development"],
    "mobile-ui": ["Mobile UI", "mobile app interface smartphone"],
    "motion-design": ["Motion Design", "animation motion graphics motion ui"],
    "open-data": ["Open Data", "public data civic data data integration"],
    "product-analytics": ["Product Analytics", "activation metrics instrumentation measurement app analytics"],
    "product-design": ["Product Design", "ux ui"],
    prototyping: ["Prototyping", "working prototype rapid prototyping"],
    "access-control": ["Role-Based Access", "access control permissions rbac role management"],
    salesforce: ["Salesforce", "crm service cloud sales cloud", "salesforce-cloud.svg"],
    stripe: ["Stripe", "payments billing subscriptions", "stripe-mark.svg"],
    "user-research": ["User Research", "ux research desk research reviews review analysis"],
    "web-development": ["Web Development", "frontend web app"],
    mapping: ["Web Mapping", "maps geospatial gis routing"],
    "workflow-design": ["Workflow Design", "business process service workflows"],
  };
  const popular = [
    "interaction-design",
    "design-engineering",
    "ai",
    "product-analytics",
    "enterprise-ux",
    "user-research",
    "motion-design",
  ];
  const orderedSkills = [...popular, ...Object.keys(catalog).filter(id => !popular.includes(id))];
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

  const choices = orderedSkills.map(id => {
    const [label, aliases, mark] = catalog[id];
    const isPopular = popular.includes(id);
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
    if (!projects.some(({ skills }) => skills.has(id))) {
      const count = document.createElement("span");
      count.className = "skill-filter__option-count";
      count.textContent = "0";
      count.setAttribute("aria-hidden", "true");
      option.append(count);
      option.setAttribute("aria-label", `${label}, no tagged projects`);
    }
    option.addEventListener("click", () => {
      if (selected.has(id)) selected.delete(id);
      else selected.add(id);
      updateProjects();
      if (selected.has(id)) animateEntrance(remove, 4);
    });
    groups[isPopular ? 0 : 1].append(option);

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
  });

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
