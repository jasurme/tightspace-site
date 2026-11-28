export const THEMES = Object.freeze(["light", "dark"]);

export const SITE_ITEMS = Object.freeze([
  Object.freeze({ id: "about", group: "Navigation", title: "About", url: "/", keywords: "home tightspace" }),
  Object.freeze({ id: "posts", group: "Navigation", title: "Posts", url: "/posts/", keywords: "blog writing index" }),
  Object.freeze({ id: "train-ai-m1", group: "Posts", title: "how can i train ai model on Macbook M1 air", url: "/posts/how-can-i-train-ai-model-on-macbook-m1-air/", keywords: "hi artificial intelligence machine learning apple silicon laptop" }),
  Object.freeze({ id: "monte-carlo-overview", group: "Tutorials", title: "Monte Carlo prediction", url: "/posts/monte-carlo/", keywords: "monte carlo reinforcement learning rl course tutorial" }),
  Object.freeze({ id: "monte-carlo-model-free-prediction", group: "Tutorials", title: "Fundamentals of model-free prediction", url: "/posts/monte-carlo/model-free-prediction/", keywords: "monte carlo policy evaluation" }),
  Object.freeze({ id: "monte-carlo-episodes-rewards-returns", group: "Tutorials", title: "Episodes, rewards, and returns", url: "/posts/monte-carlo/episodes-rewards-returns/", keywords: "monte carlo discount gamma trajectory" }),
  Object.freeze({ id: "monte-carlo-monte-carlo-intuition", group: "Tutorials", title: "Monte Carlo intuition and mathematics", url: "/posts/monte-carlo/monte-carlo-intuition/", keywords: "monte carlo law of large numbers expectation" }),
  Object.freeze({ id: "monte-carlo-first-visit", group: "Tutorials", title: "First-visit Monte Carlo", url: "/posts/monte-carlo/first-visit/", keywords: "monte carlo first visit chronological" }),
  Object.freeze({ id: "monte-carlo-every-visit", group: "Tutorials", title: "Every-visit Monte Carlo", url: "/posts/monte-carlo/every-visit/", keywords: "monte carlo every visit repeated states" }),
  Object.freeze({ id: "monte-carlo-incremental-updates", group: "Tutorials", title: "Incremental Monte Carlo", url: "/posts/monte-carlo/incremental-updates/", keywords: "monte carlo running mean learning rate alpha" }),
  Object.freeze({ id: "monte-carlo-action-values", group: "Tutorials", title: "Monte Carlo action-value prediction", url: "/posts/monte-carlo/action-values/", keywords: "monte carlo action value exploration" }),
  Object.freeze({ id: "monte-carlo-off-policy", group: "Tutorials", title: "On-policy and off-policy Monte Carlo", url: "/posts/monte-carlo/off-policy/", keywords: "monte carlo importance sampling target behavior" }),
  Object.freeze({ id: "monte-carlo-bias-variance-td", group: "Tutorials", title: "Properties, limitations, and comparisons", url: "/posts/monte-carlo/bias-variance-td/", keywords: "monte carlo bias variance temporal difference dynamic programming" }),
  Object.freeze({ id: "monte-carlo-gridworld-blackjack", group: "Tutorials", title: "Practical implementation and mastery", url: "/posts/monte-carlo/gridworld-blackjack/", keywords: "monte carlo gridworld blackjack python final exam" })
]);

export const normalizeSearchQuery = value => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("en").replace(/\s+/g, " ").trim();

export function searchSite(query, items = SITE_ITEMS) {
  const normalizedQuery = normalizeSearchQuery(query);
  if (!normalizedQuery) return [...items];
  const tokens = normalizedQuery.split(" ");
  return items.map((item, order) => {
    const title = normalizeSearchQuery(item.title), haystack = normalizeSearchQuery(`${item.title} ${item.group} ${item.keywords ?? ""}`);
    if (!tokens.every(token => haystack.includes(token))) return null;
    const score = title === normalizedQuery ? 0 : title.startsWith(normalizedQuery) ? 1 : title.includes(normalizedQuery) ? 2 : 3;
    return { item, order, score };
  }).filter(Boolean).sort((a, b) => a.score - b.score || a.order - b.order).map(result => result.item);
}

export const isTheme = value => THEMES.includes(value);
export const resolveTheme = (storedTheme, prefersDark = false) => isTheme(storedTheme) ? storedTheme : prefersDark ? "dark" : "light";
export const nextTheme = currentTheme => currentTheme === "dark" ? "light" : "dark";
