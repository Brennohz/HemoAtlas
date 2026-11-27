// HemoAtlas — script único do site.
// React (UMD) é usado sem JSX. Cada página HTML informa qual tela renderizar
// pelo atributo data-pagina do <body>; o dispatcher no fim do arquivo escolhe o componente.
//
// Seções: 1. Utilidades e dados compartilhados · 2. Início · 3. Unidades
//         4. Detalhe da unidade · 5. Área do doador · 6. Mapa · 7. Login · 8. Quem somos · 9. Inicialização

// ========================================================================
// 1. UTILIDADES E DADOS COMPARTILHADOS
// ========================================================================

// Código compartilhado entre as páginas do HemoAtlas.
// React é carregado via UMD (variáveis globais React e ReactDOM) e usado sem JSX.

const h = React.createElement;

const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const CATEGORY_NAMES = {
  "hemocentro": "Hemocentro",
  "hemonucleo": "Hemocentro regional",
  "servico-hemoterapico": "Serviço hemoterápico",
  "banco-de-sangue": "Banco de sangue",
  "unidade-de-coleta": "Unidade de coleta",
  "agencia-transfusional": "Agência transfusional"
};

const STATUS_NAMES = { critico: "Crítico", baixo: "Baixo", estavel: "Estável" };

function statusName(status) {
  return STATUS_NAMES[status] || "Não informado";
}

const NAV_ITEMS = [
  { id: "inicio", label: "Início", href: "./index.html" },
  { id: "mapa", label: "Mapa", href: "./mapa.html" },
  { id: "unidades", label: "Unidades", href: "./unidades.html" },
  { id: "doador", label: "Área do doador", href: "./doador.html", requiresLogin: true },
  { id: "quem-somos", label: "Quem somos", href: "./quem_somos.html" }
];

// ---------- Formatação ----------

function formatDateTime(value) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function formatDate(value) {
  if (!value) return "";
  const date = typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? parseLocalDate(value) : new Date(value);
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(date);
}

function parseLocalDate(isoDate) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function toIsoDate(date) {
  const pad = number => String(number).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Nomes do CNES chegam em caixa alta; deixa a leitura mais confortável. */
function prettyName(text) {
  if (!text || text !== text.toUpperCase()) return text || "";
  const lower = new Set(["de", "da", "do", "das", "dos", "e", "em"]);
  const upper = new Set(["SUS", "HC", "UTI", "HU", "CNES", "UPA", "II", "III", "IV", "LTDA", "S/A", "SA"]);
  return text.toLowerCase().split(/(\s+|-|\/)/).map((word, index) => {
    if (upper.has(word.toUpperCase())) return word.toUpperCase();
    if (index > 0 && lower.has(word)) return word;
    return word.charAt(0).toUpperCase() + word.slice(1);
  }).join("");
}

/** Remove acentos e caixa para comparar textos de busca. */
function normalize(text) {
  return String(text ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

function unitAddress(unit) {
  return [prettyName(unit.address), prettyName(unit.district), `${unit.city} · ${unit.uf}`, unit.postalCode ? `CEP ${unit.postalCode.replace(/(\d{5})(\d{3})/, "$1-$2")}` : ""]
    .filter(Boolean).join(" · ");
}

function officialUrl(unit) {
  return unit.networkUrl || unit.collectionSourceUrl || unit.sourceUrl;
}

function directionsUrl(unit) {
  const [lng, lat] = unit.coordinates;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Busca textual: aceita "São Paulo, SP", nome da unidade, cidade, UF ou rede. */
function matchesQuery(unit, query) {
  const terms = normalize(query).split(/[\s,]+/).filter(Boolean);
  if (!terms.length) return true;
  const haystack = normalize(`${unit.name} ${unit.city} ${unit.uf} ${unit.stateName} ${unit.address} ${unit.district} ${unit.networkName}`);
  return terms.every(term => haystack.includes(term));
}

// ---------- Dados ----------

const cache = new Map();

function loadJson(path, errorMessage) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then(response => {
      if (!response.ok) throw new Error(errorMessage);
      return response.json();
    }));
  }
  return cache.get(path);
}

const loadUnits = () => loadJson("./dados/unidades.json", "Não foi possível carregar o catálogo de unidades.");
const loadStocks = () => loadJson("./dados/estoques.json", "Não foi possível carregar os estoques divulgados.");
const loadStates = () => loadJson("./dados/estados.json", "Não foi possível carregar a lista de estados.");

function stockForUnit(unit, stockData) {
  return stockData?.redes?.find(stock => stock.id === unit.networkId) || null;
}

/** Hook simples para carregar unidades, estoques e estados juntos. */
function useCatalog() {
  const [state, setState] = React.useState({ ready: false, error: "", units: [], stocks: { redes: [] }, states: [] });
  React.useEffect(() => {
    let active = true;
    Promise.all([loadUnits(), loadStocks(), loadStates()])
      .then(([units, stocks, states]) => {
        if (active) setState({ ready: true, error: "", units, stocks, states: [...states].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) });
      })
      .catch(reason => { if (active) setState(current => ({ ...current, error: reason.message })); });
    return () => { active = false; };
  }, []);
  return state;
}

// ---------- Contas e sessão (protótipo: tudo fica no navegador) ----------
// O README define que o HemoAtlas não tem back-end. Por isso as contas ficam no
// localStorage deste navegador e a senha é guardada apenas como hash SHA-256 com sal.

const USERS_KEY = "hemoatlas:contas";
const SESSION_KEY = "hemoatlas:sessao";

function readStorage(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
}

function writeStorage(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

function removeStorage(key) {
  try { localStorage.removeItem(key); } catch { /* sem armazenamento disponível */ }
}

function normalizeEmail(email) {
  return String(email || "").trim().toLowerCase();
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function randomSalt() {
  const bytes = new Uint8Array(16);
  (window.crypto || {}).getRandomValues?.(bytes);
  return [...bytes].map(byte => byte.toString(16).padStart(2, "0")).join("") || String(Date.now());
}

async function hashPassword(password, salt) {
  const text = `${salt}:${password}`;
  if (window.crypto?.subtle) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  }
  // Alternativa para navegadores sem crypto.subtle (página aberta fora de localhost/https).
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) { hash ^= text.charCodeAt(i); hash = Math.imul(hash, 16777619); }
  return `fnv-${(hash >>> 0).toString(16)}`;
}

function currentUser() {
  const session = readStorage(SESSION_KEY, null);
  if (!session?.email) return null;
  const account = readStorage(USERS_KEY, {})[session.email];
  return account ? { nome: account.nome, email: account.email } : null;
}

async function registerAccount({ nome, email, senha }) {
  const cleanEmail = normalizeEmail(email);
  const accounts = readStorage(USERS_KEY, {});
  if (accounts[cleanEmail]) throw new Error("Já existe uma conta com este e-mail neste navegador. Use a opção Entrar.");
  const salt = randomSalt();
  accounts[cleanEmail] = { nome: nome.trim(), email: cleanEmail, salt, hash: await hashPassword(senha, salt), criadoEm: new Date().toISOString() };
  if (!writeStorage(USERS_KEY, accounts)) throw new Error("O navegador bloqueou o armazenamento local. Verifique as permissões do site.");
  writeStorage(SESSION_KEY, { email: cleanEmail, desde: new Date().toISOString() });
  return accounts[cleanEmail];
}

async function loginAccount({ email, senha }) {
  const cleanEmail = normalizeEmail(email);
  const account = readStorage(USERS_KEY, {})[cleanEmail];
  if (!account || account.hash !== await hashPassword(senha, account.salt)) throw new Error("E-mail ou senha incorretos.");
  writeStorage(SESSION_KEY, { email: cleanEmail, desde: new Date().toISOString() });
  return account;
}

function logout() {
  removeStorage(SESSION_KEY);
  window.location.href = "./index.html";
}

function deleteAccount() {
  const user = currentUser();
  if (!user) return;
  const accounts = readStorage(USERS_KEY, {});
  delete accounts[user.email];
  writeStorage(USERS_KEY, accounts);
  removeStorage(donorKey(user.email));
  removeStorage(SESSION_KEY);
}

/** Endereço para voltar depois do login; só aceita páginas do próprio site. */
function safeReturnPath(value) {
  return /^[a-z_]+\.html(\?[\w%=&.+-]*)?$/i.test(value || "") ? value : "doador.html";
}

function loginUrl(returnTo) {
  return `./login.html?voltar=${encodeURIComponent(returnTo)}`;
}

// ---------- Área do doador (dados de cada conta, só no navegador) ----------

const EMPTY_DONOR = { perfil: { nome: "", tipo: "", sexo: "", uf: "", cidade: "" }, doacoes: [] };
const donorKey = email => `hemoatlas:doador:${email}`;

function readDonor() {
  const user = currentUser();
  const empty = structuredClone(EMPTY_DONOR);
  if (!user) return empty;
  const saved = readStorage(donorKey(user.email), null);
  if (!saved) { empty.perfil.nome = user.nome; return empty; }
  return { perfil: { ...EMPTY_DONOR.perfil, ...saved.perfil }, doacoes: Array.isArray(saved.doacoes) ? saved.doacoes : [] };
}

function saveDonor(data) {
  const user = currentUser();
  return user ? writeStorage(donorKey(user.email), data) : false;
}

function clearDonor() {
  const user = currentUser();
  if (user) removeStorage(donorKey(user.email));
}

/**
 * Regras gerais do Ministério da Saúde para doação de sangue total:
 * intervalo mínimo de 60 dias (homens) ou 90 dias (mulheres) e
 * no máximo 4 (homens) ou 3 (mulheres) doações em 12 meses.
 */
const DONATION_RULES = {
  masculino: { intervalo: 60, maxAno: 4 },
  feminino: { intervalo: 90, maxAno: 3 }
};

function nextDonationInfo(donor, today = new Date()) {
  const rule = DONATION_RULES[donor.perfil.sexo];
  const donations = [...donor.doacoes].filter(item => item.data).sort((a, b) => b.data.localeCompare(a.data));
  if (!donations.length) return { status: "sem-historico", rule };
  if (!rule) return { status: "sem-perfil", last: donations[0] };
  const last = donations[0];
  const byInterval = parseLocalDate(last.data);
  byInterval.setDate(byInterval.getDate() + rule.intervalo);

  // Limite anual: a doação mais antiga dentro da janela de 12 meses libera a próxima vaga.
  let byYearLimit = null;
  const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const yearAgo = new Date(startOfDay); yearAgo.setFullYear(yearAgo.getFullYear() - 1);
  const lastYear = donations.filter(item => parseLocalDate(item.data) > yearAgo);
  if (lastYear.length >= rule.maxAno) {
    const oldest = lastYear[rule.maxAno - 1];
    byYearLimit = parseLocalDate(oldest.data);
    byYearLimit.setFullYear(byYearLimit.getFullYear() + 1);
  }
  const next = byYearLimit && byYearLimit > byInterval ? byYearLimit : byInterval;
  const daysLeft = Math.ceil((next - startOfDay) / 86400000);
  return { status: daysLeft <= 0 ? "liberado" : "aguardando", next, daysLeft, last, rule, lastYearCount: lastYear.length, limitedByYear: next === byYearLimit };
}

// ---------- Componentes de layout ----------

const LOGO_PATH = "M33.5 0C23.3721 13.8739 0 31.9099 0 47.1712C1.32393e-07 55.0823 3.52945 62.6693 9.81192 68.2633C16.0944 73.8573 24.6152 77 33.5 77C42.3848 77 50.9056 73.8573 57.1881 68.2633C63.4705 62.6693 67 55.0823 67 47.1712C67 31.9099 43.6279 13.8739 33.5 0ZM33.5 33.2973C29.3676 33.2973 25.4044 34.759 22.4823 37.3609C19.5602 39.9627 17.9186 43.4916 17.9186 47.1712C17.9186 50.8507 19.5602 54.3796 22.4823 56.9815C25.4044 59.5833 29.3676 61.045 33.5 61.045C37.6324 61.045 41.5956 59.5833 44.5177 56.9815C47.4398 54.3796 49.0814 50.8507 49.0814 47.1712C49.0814 43.4916 47.4398 39.9627 44.5177 37.3609C41.5956 34.759 37.6324 33.2973 33.5 33.2973Z";

/** Gota da marca HemoAtlas desenhada em SVG no próprio código. */
function LogoIcon({ size = 28, color = "#B91C3C", className = "" }) {
  return h("svg", { className: `logo-icon ${className}`.trim(), width: Math.round(size * 67 / 77), height: size, viewBox: "0 0 67 77", "aria-hidden": "true", focusable: "false" },
    h("path", { d: LOGO_PATH, fill: color, fillRule: "evenodd", clipRule: "evenodd" }));
}

function initials(name) {
  return String(name || "?").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase();
}

function SiteHeader({ active, actionLabel = "Encontrar unidade", onAction }) {
  const user = React.useMemo(currentUser, []);
  const [menuOpen, setMenuOpen] = React.useState(false);
  const items = NAV_ITEMS.filter(item => !item.requiresLogin || user);
  const here = `${window.location.pathname.split("/").pop() || "index.html"}${window.location.search}`;
  return h("header", { className: "site-header" },
    h("a", { className: "brand", href: "./index.html", "aria-label": "HemoAtlas, página inicial" },
      h(LogoIcon, { size: 31, className: "brand-logo" }), "HemoAtlas"),
    h("nav", { className: "nav-tabs", "aria-label": "Navegação principal" },
      items.map(item => h("a", {
        key: item.id,
        className: `nav-tab${item.id === active ? " active" : ""}`,
        href: item.href,
        "aria-current": item.id === active ? "page" : undefined
      }, item.label))),
    h("div", { className: "header-actions" },
      onAction
        ? h("button", { className: "header-action", type: "button", onClick: onAction }, actionLabel)
        : h("a", { className: "header-action", href: "./unidades.html" }, actionLabel),
      user
        ? h("div", { className: "user-menu" },
          h("button", { className: "user-button", type: "button", "aria-expanded": menuOpen, onClick: () => setMenuOpen(!menuOpen) },
            h("span", { className: "user-avatar", "aria-hidden": "true" }, initials(user.nome)),
            h("span", { className: "user-name" }, user.nome.split(" ")[0])),
          menuOpen && h("div", { className: "user-dropdown" },
            h("p", null, h("strong", null, user.nome), h("span", null, user.email)),
            h("a", { href: "./doador.html" }, "Área do doador"),
            h("button", { type: "button", onClick: logout }, "Sair")))
        : h("a", { className: `login-button${active === "login" ? " active" : ""}`, href: active === "login" ? "./login.html" : loginUrl(here === "login.html" ? "doador.html" : here) }, "Entrar"))
  );
}

function SiteFooter() {
  return h("footer", { className: "site-footer" },
    h("div", { className: "footer-inner" },
      h("div", { className: "footer-brand" },
        h(LogoIcon, { size: 30 }),
        h("div", null, h("strong", null, "HemoAtlas"), h("span", null, "Encontre onde doar. Entenda onde faz falta."))),
      h("p", null, "Projeto acadêmico · FMU Tech Inovação 2026.2 · ODS 3. Dados do CNES/DATASUS, IBGE e publicações oficiais das hemorredes. ",
        h("a", { href: "https://github.com/Brennohz/HemoAtlas#dados", target: "_blank", rel: "noreferrer" }, "Sobre os dados"))
    )
  );
}

function LoadError({ message }) {
  return h("div", { className: "notice notice-error", role: "alert" },
    h("strong", null, "Não foi possível carregar os dados. "),
    `${message} Abra a pasta Projeto com um servidor local (por exemplo, a extensão Live Server do VS Code).`);
}

function StatusBadge({ status }) {
  const key = status || "nao-informado";
  return h("span", { className: `status-badge ${key}` }, statusName(status));
}

// ========================================================================
// 2. INÍCIO (index.html)
// ========================================================================

const STEPS = [
  { title: "Busque por região", text: "Use a cidade ou o estado para localizar pontos de coleta." },
  { title: "Compare unidades", text: "Confira endereço, atendimento e canais oficiais." },
  { title: "Doe com informação", text: "Veja a origem e a atualização de cada dado divulgado." }
];

function HomePage() {
  const [query, setQuery] = React.useState("");
  const { ready, units, stocks } = useCatalog();
  const donor = React.useMemo(readDonor, []);
  const reminder = nextDonationInfo(donor);

  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    window.location.href = `./unidades.html${params.toString() ? `?${params}` : ""}`;
  }

  const visibleUnits = units.filter(unit => unit.category !== "agencia-transfusional");
  const statesWithUnits = new Set(visibleUnits.map(unit => unit.uf)).size;

  return h(React.Fragment, null,
    h(SiteHeader, { active: "inicio" }),
    h("main", { className: "content-page" },
      h("section", { className: "home-hero" },
        h("h1", null, "Doe perto. Faça a diferença."),
        h("p", null, "Encontre hemocentros e unidades de coleta com informações organizadas para ajudar você a dar o próximo passo.")
      ),
      h(DonorReminder, { donor, reminder }),
      h("form", { className: "search-card", onSubmit: submit, role: "search" },
        h("h2", null, "Onde você quer doar?"),
        h("p", null, "Pesquise por cidade, estado ou nome da unidade."),
        h("div", { className: "search-row" },
          h("label", { className: "search-input" },
            h("span", { className: "search-icon", "aria-hidden": "true" }, h(SearchIcon)),
            h("span", { className: "visually-hidden" }, "Cidade, estado ou unidade"),
            h("input", { type: "search", placeholder: "Ex.: São Paulo, SP", value: query, onChange: event => setQuery(event.target.value), autoComplete: "off" })),
          h("button", { className: "btn btn-solid", type: "submit" }, "Buscar unidades"))
      ),
      h("p", { className: "dot-note" }, h("span", { className: "dot", "aria-hidden": "true" }), "Estoque, fonte e data de atualização aparecem quando a instituição divulga essas informações."),
      ready && h("div", { className: "home-stats", "aria-label": "Resumo do catálogo" },
        h("div", null, h("strong", null, visibleUnits.length), h("span", null, "serviços de hemoterapia no catálogo")),
        h("div", null, h("strong", null, statesWithUnits), h("span", null, "estados com unidades cadastradas")),
        h("div", null, h("strong", null, stocks.redes.length), h("span", null, "redes com estoque publicado"))
      ),
      h("section", { className: "section-block" },
        h("h2", { className: "block-title" }, "Encontre uma forma de ajudar"),
        h("p", { className: "block-subtitle" }, "Explore as unidades, compare informações e planeje sua doação."),
        h("div", { className: "card-grid three" }, STEPS.map((step, index) => h("article", { className: "info-card", key: step.title },
          h("span", { className: "step-number" }, String(index + 1).padStart(2, "0")),
          h("h3", null, step.title),
          h("p", null, step.text))))
      ),
      stocks.redes.length > 0 && h("section", { className: "section-block" },
        h("h2", { className: "block-title" }, "Onde faz falta agora"),
        h("p", { className: "block-subtitle" }, "Tipos sanguíneos em nível crítico ou baixo, segundo as redes que publicam estoque."),
        h("div", { className: "card-grid two" }, stocks.redes.map(stock => {
          const needed = BLOOD_TYPES.filter(type => ["critico", "baixo"].includes(stock.tipos[type]));
          return h("article", { className: "info-card need-card", key: stock.id },
            h("div", { className: "need-head" }, h("h3", null, stock.nome), h("span", { className: "scope-tag" }, `Estoque da rede · ${stock.uf}`)),
            needed.length
              ? h("div", { className: "need-types" }, needed.map(type => h("span", { key: type, className: `need-type ${stock.tipos[type]}` }, h("b", null, type), h(StatusBadge, { status: stock.tipos[type] }))))
              : h("p", null, "Nenhum tipo em nível crítico ou baixo na última publicação."),
            h("p", { className: "muted-small" }, `Atualizado pela instituição em ${formatDateTime(stock.atualizadoEm)} · `, h("a", { href: stock.fonte, target: "_blank", rel: "noreferrer" }, "fonte oficial ↗")));
        }))
      ),
      h("section", { className: "cta-band" },
        h("div", null, h("h2", null, "Veja o mapa de unidades"), h("p", null, "Explore a cobertura por estado e encontre locais próximos.")),
        h("a", { className: "btn btn-light", href: "./mapa.html" }, "Explorar mapa"))
    ),
    h(SiteFooter)
  );
}

function DonorReminder({ donor, reminder }) {
  const name = donor.perfil.nome ? `, ${donor.perfil.nome.split(" ")[0]}` : "";
  if (reminder.status === "aguardando") {
    return h("a", { className: "reminder-banner waiting", href: "./doador.html" },
      h("strong", null, `Lembrete${name}: `),
      `sua próxima doação pode ser a partir de ${formatDate(reminder.next)} (faltam ${reminder.daysLeft} ${reminder.daysLeft === 1 ? "dia" : "dias"}).`,
      h("span", null, "Ver área do doador →"));
  }
  if (reminder.status === "liberado") {
    return h("a", { className: "reminder-banner ready", href: "./doador.html" },
      h("strong", null, `Lembrete${name}: `),
      "pelo seu histórico, você já pode doar novamente. Que tal escolher uma unidade?",
      h("span", null, "Ver área do doador →"));
  }
  return null;
}

// ========================================================================
// 3. UNIDADES (unidades.html)
// ========================================================================

const PAGE_SIZE = 20;

function readParams() {
  const params = new URLSearchParams(window.location.search);
  return { q: params.get("q") || "", uf: (params.get("uf") || "").toUpperCase(), rede: params.get("rede") || "", tipo: params.get("tipo") || "" };
}

function UnitsPage() {
  const initial = React.useMemo(readParams, []);
  const { ready, error, units, stocks, states } = useCatalog();
  const [query, setQuery] = React.useState(initial.q);
  const [stateFilter, setStateFilter] = React.useState(initial.uf);
  const [cityFilter, setCityFilter] = React.useState("");
  const [networkFilter, setNetworkFilter] = React.useState(initial.rede);
  const [bloodFilter, setBloodFilter] = React.useState(BLOOD_TYPES.includes(initial.tipo) ? initial.tipo : "");
  const [onlyConfirmed, setOnlyConfirmed] = React.useState(false);
  const [includeAgencies, setIncludeAgencies] = React.useState(false);
  const [limit, setLimit] = React.useState(PAGE_SIZE);

  const cities = React.useMemo(() => [...new Set(units.filter(unit => !stateFilter || unit.uf === stateFilter).map(unit => unit.city))]
    .sort((a, b) => a.localeCompare(b, "pt-BR")), [units, stateFilter]);

  const networks = React.useMemo(() => {
    const map = new Map();
    units.forEach(unit => map.set(unit.networkId, unit.networkName));
    return [...map.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [units]);

  const results = React.useMemo(() => units.filter(unit => {
    if (!includeAgencies && unit.category === "agencia-transfusional") return false;
    if (stateFilter && unit.uf !== stateFilter) return false;
    if (cityFilter && unit.city !== cityFilter) return false;
    if (networkFilter && unit.networkId !== networkFilter) return false;
    if (onlyConfirmed && unit.collectionConfirmed !== true) return false;
    if (bloodFilter) {
      const stock = stockForUnit(unit, stocks);
      if (!stock || !["critico", "baixo"].includes(stock.tipos[bloodFilter])) return false;
    }
    return matchesQuery(unit, query);
  }).sort((a, b) => {
    // Coleta confirmada e hemocentros aparecem primeiro; depois ordem alfabética por cidade.
    const score = unit => (unit.collectionConfirmed ? 0 : 2) + (unit.category === "hemocentro" ? 0 : 1);
    return score(a) - score(b) || a.city.localeCompare(b.city, "pt-BR") || a.name.localeCompare(b.name, "pt-BR");
  }), [units, stocks, query, stateFilter, cityFilter, networkFilter, bloodFilter, onlyConfirmed, includeAgencies]);

  // Mantém a URL sincronizada para que a busca possa ser compartilhada.
  React.useEffect(() => {
    setLimit(PAGE_SIZE);
    const params = new URLSearchParams();
    if (query.trim()) params.set("q", query.trim());
    if (stateFilter) params.set("uf", stateFilter);
    if (networkFilter) params.set("rede", networkFilter);
    if (bloodFilter) params.set("tipo", bloodFilter);
    const search = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${search ? `?${search}` : ""}`);
  }, [query, stateFilter, cityFilter, networkFilter, bloodFilter, onlyConfirmed, includeAgencies]);

  function clearFilters() {
    setQuery(""); setStateFilter(""); setCityFilter(""); setNetworkFilter(""); setBloodFilter(""); setOnlyConfirmed(false); setIncludeAgencies(false);
  }

  const mapLink = `./mapa.html${stateFilter ? `?uf=${stateFilter}` : ""}`;

  return h(React.Fragment, null,
    h(SiteHeader, { active: "unidades", onAction: () => document.getElementById("units-search")?.focus() }),
    h("main", { className: "content-page" },
      h("div", { className: "page-title" },
        h("h1", null, "Unidades de coleta"),
        h("p", null, "Encontre um local e confira as informações publicadas pela instituição.")),
      h("form", { className: "filter-card", role: "search", onSubmit: event => event.preventDefault() },
        h("div", { className: "filter-row" },
          h("label", { className: "search-input grow" },
            h("span", { className: "search-icon", "aria-hidden": "true" }, h(SearchIcon)),
            h("span", { className: "visually-hidden" }, "Cidade, estado ou nome"),
            h("input", { id: "units-search", type: "search", placeholder: "Cidade, estado ou nome", value: query, onChange: event => setQuery(event.target.value), autoComplete: "off" })),
          h("label", { className: "pill-select" }, h("span", { className: "visually-hidden" }, "Estado"),
            h("select", { value: stateFilter, onChange: event => { setStateFilter(event.target.value); setCityFilter(""); } },
              h("option", { value: "" }, "Estado"), states.map(state => h("option", { key: state.uf, value: state.uf }, `${state.nome} (${state.uf})`)))),
          h("label", { className: "pill-select" }, h("span", { className: "visually-hidden" }, "Cidade"),
            h("select", { value: cityFilter, onChange: event => setCityFilter(event.target.value) },
              h("option", { value: "" }, "Cidade"), cities.map(city => h("option", { key: city, value: city }, city)))),
          h("label", { className: "pill-select" }, h("span", { className: "visually-hidden" }, "Rede"),
            h("select", { value: networkFilter, onChange: event => setNetworkFilter(event.target.value) },
              h("option", { value: "" }, "Rede"), networks.map(network => h("option", { key: network.id, value: network.id }, network.name)))),
          h("button", { className: "btn btn-solid", type: "button", onClick: clearFilters }, "Limpar filtros")),
        h("div", { className: "filter-extra" },
          h("div", { className: "blood-chips", role: "group", "aria-label": "Tipo sanguíneo em falta" },
            h("span", { className: "field-label" }, "Tipo sanguíneo em falta:"),
            BLOOD_TYPES.map(type => h("button", { type: "button", key: type, className: `chip${bloodFilter === type ? " selected" : ""}`, "aria-pressed": bloodFilter === type, onClick: () => setBloodFilter(bloodFilter === type ? "" : type) }, type))),
          h("label", { className: "check" }, h("input", { type: "checkbox", checked: onlyConfirmed, onChange: event => setOnlyConfirmed(event.target.checked) }), "Só coleta confirmada"),
          h("label", { className: "check" }, h("input", { type: "checkbox", checked: includeAgencies, onChange: event => setIncludeAgencies(event.target.checked) }), "Incluir agências transfusionais")),
        h("p", { className: "hint" }, "Dica: pesquise por cidade ou use os filtros para refinar a lista. O filtro de tipo sanguíneo mostra unidades de redes que publicaram estoque crítico ou baixo para o tipo.")
      ),
      error && h(LoadError, { message: error }),
      h("div", { className: "results-head" },
        h("h2", null, "Resultados"),
        h("div", { className: "results-meta" },
          h("span", { "aria-live": "polite" }, ready ? `${results.length} ${results.length === 1 ? "unidade encontrada" : "unidades encontradas"}` : "Carregando…"),
          h("a", { href: mapLink }, "Ver no mapa →"))),
      ready && results.length === 0 && h("div", { className: "empty-state" },
        h("strong", null, "Nenhuma unidade encontrada."),
        h("p", null, bloodFilter ? "Poucas redes publicam estoque por tipo sanguíneo. Tente remover o filtro de tipo." : "Revise a busca ou limpe os filtros."),
        h("button", { className: "btn btn-outline", type: "button", onClick: clearFilters }, "Limpar filtros")),
      h("div", { className: "unit-list" }, results.slice(0, limit).map(unit => h(UnitCard, { key: unit.id, unit, stock: stockForUnit(unit, stocks), bloodFilter }))),
      results.length > limit && h("div", { className: "load-more" },
        h("button", { className: "btn btn-outline", type: "button", onClick: () => setLimit(limit + PAGE_SIZE) }, `Mostrar mais (${results.length - limit} restantes)`))
    ),
    h(SiteFooter)
  );
}

function UnitCard({ unit, stock, bloodFilter }) {
  const detailUrl = `./unidade.html?id=${encodeURIComponent(unit.id)}`;
  return h("article", { className: "unit-card" },
    h("div", { className: "unit-icon", "aria-hidden": "true" }, h(LogoIcon, { size: 36 })),
    h("div", { className: "unit-main" },
      h("h3", null, h("a", { href: detailUrl }, prettyName(unit.name))),
      h("p", { className: "unit-sub" }, `${unit.city} • ${unit.uf} · ${CATEGORY_NAMES[unit.category] || "Estabelecimento"}`),
      h("div", { className: "tag-row" },
        stock
          ? h("span", { className: "tag tag-stock" }, bloodFilter ? `${stock.nome}: ${bloodFilter} ` : `Estoque publicado · ${stock.nome}`, bloodFilter && h(StatusBadge, { status: stock.tipos[bloodFilter] }))
          : h("span", { className: "tag tag-muted" }, "Estoque não informado"),
        unit.collectionConfirmed === true
          ? h("span", { className: "tag tag-ok" }, "Coleta confirmada")
          : h("span", { className: "tag tag-warn" }, "Confirme a coleta no canal oficial")),
      h("p", { className: "source-line" }, `Fonte: ${unit.source} · cadastro atualizado em ${unit.sourceUpdatedAt.split("-").reverse().join("/")}`)
    ),
    h("div", { className: "unit-side" },
      h("p", null, unitAddress(unit)),
      unit.phone && h("p", null, `Telefone: ${unit.phone}`),
      h("a", { className: "btn btn-outline", href: detailUrl }, "Ver detalhes"))
  );
}

// ========================================================================
// 4. DETALHE DA UNIDADE (unidade.html)
// ========================================================================

function UnitDetailPage() {
  const id = new URLSearchParams(window.location.search).get("id");
  const { ready, error, units, stocks } = useCatalog();
  const unit = units.find(item => item.id === id);
  const stock = unit ? stockForUnit(unit, stocks) : null;
  const donorType = readDonor().perfil.tipo;

  React.useEffect(() => {
    if (unit) document.title = `${prettyName(unit.name)} | HemoAtlas`;
  }, [unit]);

  let body;
  if (error) body = h(LoadError, { message: error });
  else if (!ready) body = h("p", { className: "muted" }, "Carregando unidade…");
  else if (!unit) body = h("div", { className: "empty-state" },
    h("strong", null, "Unidade não encontrada."),
    h("p", null, "O endereço pode estar incompleto. Volte à lista e escolha uma unidade."),
    h("a", { className: "btn btn-outline", href: "./unidades.html" }, "Voltar às unidades"));
  else body = h(UnitDetail, { unit, stock, donorType });

  return h(React.Fragment, null,
    h(SiteHeader, { active: "unidades" }),
    h("main", { className: "content-page" }, body),
    h(SiteFooter)
  );
}

function UnitDetail({ unit, stock, donorType }) {
  const confirmed = unit.collectionConfirmed === true;
  return h(React.Fragment, null,
    h("nav", { className: "breadcrumb", "aria-label": "Caminho" }, h("a", { href: "./unidades.html" }, "Unidades"), h("span", { "aria-hidden": "true" }, " / "), h("span", null, prettyName(unit.name))),
    h("div", { className: "detail-head" },
      h("div", null,
        h("h1", null, prettyName(unit.name)),
        h("p", null, `${unit.city} • ${unit.uf} · ${CATEGORY_NAMES[unit.category] || "Estabelecimento"} · ${unit.networkName}`)),
      h("span", { className: `pill-flag ${confirmed ? "ok" : "warn"}` }, confirmed ? "COLETA CONFIRMADA" : "CONFIRME A COLETA")),
    h("div", { className: "detail-grid" },
      h("section", { className: "panel-card" },
        h("h2", null, "Informações para planejar sua visita"),
        h("dl", { className: "info-list" },
          h("dt", null, "Endereço"), h("dd", null, unitAddress(unit)),
          h("dt", null, "Horário de atendimento"), h("dd", null, "Não informado no cadastro. Confira dias e horários de coleta no canal oficial antes de ir."),
          h("dt", null, "Contato e agendamento"), h("dd", null, unit.phone ? `Telefone ${unit.phone}` : "Telefone não informado no CNES.", unit.networkUrl && h(React.Fragment, null, " · ", h("a", { href: unit.networkUrl, target: "_blank", rel: "noreferrer" }, "site da rede ↗"))),
          h("dt", null, "Instituição responsável"), h("dd", null, prettyName(unit.legalName) || "Não informada")),
        !confirmed && h("p", { className: "notice notice-warn" }, "O cadastro no CNES não confirma, por si só, que o local recebe doadores. Confirme diretamente com a instituição.")
      ),
      h("section", { className: "panel-card" },
        h("h2", null, "Situação divulgada"),
        stock ? h(StockPanel, { stock, donorType }) : h(React.Fragment, null,
          h("div", { className: "stock-empty" }, h("strong", null, "Estoque não informado"), h("p", null, "A unidade ou a rede não divulgou dados de estoque.")),
          h("p", { className: "meta-label" }, "Fonte"), h("p", null, "Site oficial da instituição"),
          h("p", { className: "muted-small" }, "Atualização: não informada"))
      )
    ),
    h("section", { className: "panel-card" },
      h("h2", null, "Origem das informações"),
      h("p", null, `Cadastro da unidade: ${unit.source} (código CNES ${unit.cnesCode}), atualizado em ${unit.sourceUpdatedAt.split("-").reverse().join("/")}.`),
      h("p", { className: "muted" }, stock
        ? `Estoque: publicado pela rede ${stock.nome}. O nível vale para a rede inteira, não especificamente para esta unidade.`
        : "Estoque: mostrado apenas quando publicado pela rede ou unidade, sem atribuir dado da rede a cada posto."),
      h("p", { className: "teal-text" }, "Sempre mostramos a fonte e a data de atualização disponível. Quando ausentes, exibimos “não informado”.")
    ),
    h("div", { className: "detail-actions" },
      h("a", { className: "btn btn-outline", href: "./unidades.html" }, "Voltar às unidades"),
      h("div", { className: "action-group" },
        h("a", { className: "btn btn-outline", href: `./mapa.html?unidade=${encodeURIComponent(unit.id)}` }, "Ver no mapa"),
        h("a", { className: "btn btn-outline", href: directionsUrl(unit), target: "_blank", rel: "noreferrer" }, "Como chegar ↗"),
        h("a", { className: "btn btn-outline", href: `./doador.html?local=${encodeURIComponent(unit.id)}` }, "Registrar doação aqui"),
        h("a", { className: "btn btn-solid", href: officialUrl(unit), target: "_blank", rel: "noreferrer" }, "Abrir site oficial ↗")))
  );
}

// Mesmo visual do card de estoque do mapa (pingos com nível animado), em tamanho maior.
function StockPanel({ stock, donorType }) {
  const [ref, visible] = useInView();
  const mine = donorType && stock.tipos[donorType];
  const statusOf = type => (STOCK_LEVELS[stock.tipos[type]] ? stock.tipos[type] : "nao-informado");
  const counts = STOCK_ORDER.reduce((acc, status) => ({ ...acc, [status]: BLOOD_TYPES.filter(type => statusOf(type) === status).length }), {});
  const summary = counts.critico ? `${counts.critico} de 8 tipos em nível crítico` : counts.baixo ? `${counts.baixo} de 8 tipos em nível baixo` : "Nenhum tipo em nível crítico";
  return h("section", { ref, className: `popup-stock detail-stock${visible ? " is-visible" : ""}`, "aria-label": `Estoque da rede ${stock.nome}` },
    h("div", { className: "popup-stock-head" },
      h("div", null, h("strong", null, "Estoque da rede"), h("span", null, stock.nome)),
      h("em", null, daysAgo(stock.atualizadoEm))),
    h("div", { className: "sd-bar", role: "img", "aria-label": `${counts.critico} críticos, ${counts.baixo} baixos, ${counts.estavel} estáveis de 8 tipos` },
      STOCK_ORDER.filter(status => counts[status] > 0).map(status => h("span", { key: status, className: `sd-bar-part ${status}`, style: { "--share": counts[status] / 8 } }))),
    h("p", { className: `sd-summary${counts.critico ? " alert" : ""}` }, summary),
    mine && h("p", { className: `my-type ${mine}` }, `Seu tipo (${donorType}): ${statusName(mine)}`),
    h("div", { className: "sd-drops" }, BLOOD_TYPES.map((type, index) => h(BloodDrop, {
      key: type, type, status: statusOf(type), delay: 120 + index * 60, highlighted: donorType === type, clipId: `detail-drop-${stock.id}-${index}`
    }))),
    h("div", { className: "sd-legend popup-stock-legend" }, ["critico", "baixo", "estavel"].map(status =>
      h("span", { key: status, className: `sd-legend-item ${status}` }, h("i", { "aria-hidden": "true" }), statusName(status)))),
    h("small", null, "Fonte: ", h("a", { href: stock.fonte, target: "_blank", rel: "noreferrer" }, `${stock.nome} ↗`), ` · Atualizado em ${formatDateTime(stock.atualizadoEm)}. A situação é da rede inteira, não desta unidade.`)
  );
}

// ========================================================================
// 5. ÁREA DO DOADOR (doador.html)
// ========================================================================

function DonorPage() {
  const { units, stocks, states } = useCatalog();
  const [donor, setDonor] = React.useState(readDonor);
  const [profileDraft, setProfileDraft] = React.useState(donor.perfil);
  const [message, setMessage] = React.useState("");
  const preselected = React.useMemo(() => new URLSearchParams(window.location.search).get("local") || "", []);
  const [form, setForm] = React.useState({ data: toIsoDate(new Date()), localId: preselected, localTexto: "", obs: "" });

  // Quando o catálogo carrega, preenche o nome do local vindo da página da unidade.
  React.useEffect(() => {
    if (!preselected || !units.length) return;
    const unit = units.find(item => item.id === preselected);
    if (unit) setForm(current => ({ ...current, localTexto: `${prettyName(unit.name)} — ${unit.city}/${unit.uf}` }));
  }, [units, preselected]);

  function update(next, note) {
    setDonor(next);
    const ok = saveDonor(next);
    setMessage(ok ? note : "Não foi possível salvar neste navegador (armazenamento bloqueado).");
  }

  function saveProfile(event) {
    event.preventDefault();
    update({ ...donor, perfil: profileDraft }, "Perfil salvo neste navegador.");
  }

  function addDonation(event) {
    event.preventDefault();
    if (!form.data) return;
    if (form.data > toIsoDate(new Date())) { setMessage("A data da doação não pode estar no futuro."); return; }
    const unit = units.find(item => `${prettyName(item.name)} — ${item.city}/${item.uf}` === form.localTexto);
    const entry = { id: String(Date.now()), data: form.data, local: form.localTexto.trim() || "Local não informado", localId: unit?.id || "", obs: form.obs.trim() };
    update({ ...donor, doacoes: [...donor.doacoes, entry] }, "Doação registrada. Obrigado por doar!");
    setForm({ data: toIsoDate(new Date()), localId: "", localTexto: "", obs: "" });
    if (preselected) window.history.replaceState(null, "", window.location.pathname);
  }

  function removeDonation(id) {
    update({ ...donor, doacoes: donor.doacoes.filter(item => item.id !== id) }, "Registro removido.");
  }

  function eraseAll() {
    if (!window.confirm("Apagar perfil e histórico de doações desta conta?")) return;
    clearDonor();
    const empty = readDonor();
    setDonor(empty); setProfileDraft(empty.perfil);
    setMessage("Seu perfil e seu histórico foram apagados.");
  }

  function removeAccount() {
    if (!window.confirm("Excluir sua conta e todos os dados dela deste navegador? Essa ação não pode ser desfeita.")) return;
    deleteAccount();
    window.location.href = "./index.html";
  }

  const reminder = nextDonationInfo(donor);
  const history = [...donor.doacoes].sort((a, b) => b.data.localeCompare(a.data));
  const unitOptions = React.useMemo(() => units
    .filter(unit => unit.category !== "agencia-transfusional" && (!profileDraft.uf || unit.uf === profileDraft.uf))
    .map(unit => ({ id: unit.id, label: `${prettyName(unit.name)} — ${unit.city}/${unit.uf}` })), [units, profileDraft.uf]);

  const typeNeeds = donor.perfil.tipo ? stocks.redes.filter(stock => ["critico", "baixo"].includes(stock.tipos[donor.perfil.tipo])) : [];

  return h(React.Fragment, null,
    h(SiteHeader, { active: "doador" }),
    h("main", { className: "content-page" },
      h("div", { className: "page-title" },
        h("h1", null, "Área do doador"),
        h("p", null, "Guarde suas preferências, registre suas doações e acompanhe quando poderá doar de novo.")),
      h("p", { className: "notice notice-info" }, h("strong", null, `Conectado como ${currentUser()?.email || ""}. `), "Tudo o que você preencher fica salvo apenas neste navegador, ligado à sua conta. O HemoAtlas não tem servidor com seus dados."),
      message && h("p", { className: "toast-inline", role: "status" }, message),

      h("section", { className: "reminder-grid" },
        h(ReminderCard, { reminder, donor }),
        h("article", { className: "panel-card" },
          h("h2", null, "Necessidade do seu tipo"),
          !donor.perfil.tipo
            ? h("p", { className: "muted" }, "Informe seu tipo sanguíneo no perfil para ver se ele está em falta nas redes que publicam estoque.")
            : typeNeeds.length
              ? h(React.Fragment, null,
                h("p", null, `O tipo ${donor.perfil.tipo} está em nível crítico ou baixo em:`),
                h("ul", { className: "need-list" }, typeNeeds.map(stock => h("li", { key: stock.id },
                  h("strong", null, stock.nome), ` (${stock.uf}) · `, h("span", { className: `status-badge ${stock.tipos[donor.perfil.tipo]}` }, statusName(stock.tipos[donor.perfil.tipo])),
                  h("small", null, ` atualizado em ${formatDateTime(stock.atualizadoEm)} · `), h("a", { href: `./unidades.html?rede=${stock.id}` }, "ver unidades")))))
              : h("p", { className: "muted" }, `Nenhuma rede que publica estoque indica falta do tipo ${donor.perfil.tipo} no momento. Redes sem publicação aparecem como “não informado”.`)
        )
      ),

      h("div", { className: "detail-grid" },
        h("form", { className: "panel-card form-card", onSubmit: saveProfile },
          h("h2", null, "Meu perfil"),
          h("label", { className: "form-field" }, h("span", null, "Nome"), h("input", { value: profileDraft.nome, maxLength: 60, onChange: event => setProfileDraft({ ...profileDraft, nome: event.target.value }) })),
          h("div", { className: "form-row" },
            h("label", { className: "form-field" }, h("span", null, "Tipo sanguíneo"),
              h("select", { value: profileDraft.tipo, onChange: event => setProfileDraft({ ...profileDraft, tipo: event.target.value }) }, h("option", { value: "" }, "Não sei / prefiro não informar"), BLOOD_TYPES.map(type => h("option", { key: type, value: type }, type)))),
            h("label", { className: "form-field" }, h("span", null, "Sexo (para o intervalo entre doações)"),
              h("select", { value: profileDraft.sexo, onChange: event => setProfileDraft({ ...profileDraft, sexo: event.target.value }) }, h("option", { value: "" }, "Selecione"), h("option", { value: "feminino" }, "Feminino"), h("option", { value: "masculino" }, "Masculino")))),
          h("div", { className: "form-row" },
            h("label", { className: "form-field" }, h("span", null, "Estado preferido"),
              h("select", { value: profileDraft.uf, onChange: event => setProfileDraft({ ...profileDraft, uf: event.target.value, cidade: "" }) }, h("option", { value: "" }, "Todos"), states.map(state => h("option", { key: state.uf, value: state.uf }, state.nome)))),
            h("label", { className: "form-field" }, h("span", null, "Cidade preferida"), h("input", { value: profileDraft.cidade, maxLength: 60, onChange: event => setProfileDraft({ ...profileDraft, cidade: event.target.value }) }))),
          h("div", { className: "form-actions" },
            h("button", { className: "btn btn-solid", type: "submit" }, "Salvar perfil"),
            (profileDraft.uf || profileDraft.cidade) && h("a", { className: "btn btn-outline", href: `./unidades.html?${new URLSearchParams({ ...(profileDraft.uf ? { uf: profileDraft.uf } : {}), ...(profileDraft.cidade ? { q: profileDraft.cidade } : {}) })}` }, "Ver unidades perto de mim"))
        ),
        h("form", { className: "panel-card form-card", onSubmit: addDonation },
          h("h2", null, "Registrar doação"),
          h("label", { className: "form-field" }, h("span", null, "Data da doação"), h("input", { type: "date", required: true, value: form.data, max: toIsoDate(new Date()), onChange: event => setForm({ ...form, data: event.target.value }) })),
          h("label", { className: "form-field" }, h("span", null, "Local"), h("input", { list: "unit-options", placeholder: "Comece a digitar o nome ou a cidade", value: form.localTexto, onChange: event => setForm({ ...form, localTexto: event.target.value }) })),
          h("datalist", { id: "unit-options" }, unitOptions.slice(0, 800).map(option => h("option", { key: option.id, value: option.label }))),
          h("label", { className: "form-field" }, h("span", null, "Observação (opcional)"), h("input", { value: form.obs, maxLength: 120, placeholder: "Ex.: doação de sangue total", onChange: event => setForm({ ...form, obs: event.target.value }) })),
          h("div", { className: "form-actions" }, h("button", { className: "btn btn-solid", type: "submit" }, "Adicionar ao histórico"))
        )
      ),

      h("section", { className: "panel-card" },
        h("div", { className: "panel-title-line" }, h("h2", null, "Histórico de doações"), h("span", { className: "muted-small" }, `${history.length} ${history.length === 1 ? "registro" : "registros"}`)),
        history.length === 0
          ? h("p", { className: "muted" }, "Nenhuma doação registrada ainda. Use o formulário acima para adicionar a primeira.")
          : h("ul", { className: "history-list" }, history.map(item => h("li", { key: item.id },
            h("div", { className: "history-date" }, formatDate(item.data)),
            h("div", { className: "history-main" },
              item.localId ? h("a", { href: `./unidade.html?id=${item.localId}` }, item.local) : h("span", null, item.local),
              item.obs && h("small", null, item.obs)),
            h("button", { className: "link-button", type: "button", onClick: () => removeDonation(item.id), "aria-label": `Remover doação de ${formatDate(item.data)}` }, "Remover"))))
      ),
      h("div", { className: "detail-actions" },
        h("p", { className: "muted-small" }, "Regras gerais do Ministério da Saúde: homens podem doar a cada 60 dias (até 4 vezes em 12 meses) e mulheres a cada 90 dias (até 3 vezes em 12 meses). A triagem na unidade tem a palavra final."),
        h("div", { className: "action-group" }, h("button", { className: "btn btn-outline danger", type: "button", onClick: eraseAll }, "Apagar meus dados"), h("button", { className: "btn btn-outline danger", type: "button", onClick: removeAccount }, "Excluir conta")))
    ),
    h(SiteFooter)
  );
}

function ReminderCard({ reminder, donor }) {
  let title, text, tone;
  if (reminder.status === "sem-historico") {
    tone = "neutral"; title = "Sem doações registradas";
    text = "Registre sua última doação para receber o lembrete de retorno aqui e na página inicial.";
  } else if (reminder.status === "sem-perfil") {
    tone = "neutral"; title = "Complete seu perfil";
    text = `Última doação em ${formatDate(reminder.last.data)}. Informe o sexo no perfil para calcularmos o intervalo (${DONATION_RULES.feminino.intervalo} ou ${DONATION_RULES.masculino.intervalo} dias).`;
  } else if (reminder.status === "liberado") {
    tone = "ready"; title = "Você já pode doar novamente";
    text = `Última doação em ${formatDate(reminder.last.data)}. Pelo intervalo mínimo, você está liberado(a) para uma nova doação.`;
  } else {
    tone = "waiting"; title = `Próxima doação a partir de ${formatDate(reminder.next)}`;
    text = reminder.limitedByYear
      ? `Você atingiu ${reminder.rule.maxAno} doações em 12 meses. Faltam ${reminder.daysLeft} dias para a próxima.`
      : `Última doação em ${formatDate(reminder.last.data)}. Faltam ${reminder.daysLeft} ${reminder.daysLeft === 1 ? "dia" : "dias"} (intervalo de ${reminder.rule.intervalo} dias).`;
  }
  return h("article", { className: `panel-card reminder-card ${tone}` },
    h("p", { className: "eyebrow" }, "Lembrete de retorno"),
    h("h2", null, title),
    h("p", null, text),
    reminder.status === "liberado" && h("a", { className: "btn btn-solid", href: donor.perfil.uf ? `./unidades.html?uf=${donor.perfil.uf}` : "./unidades.html" }, "Encontrar unidade"));
}

// ========================================================================
// 6. MAPA (mapa.html)
// ========================================================================

// MapLibre GL é carregado sob demanda apenas na página do mapa.
let maplibregl = null;
const MAPLIBRE_URL = "https://unpkg.com/maplibre-gl@6.18.0/dist/maplibre-gl.mjs";
const BRAZIL_BOUNDS = [[-74.2, -34.1], [-34.7, 5.4]];
const smoothCameraEase = time => time * time * (3 - 2 * time);
const MAP_LIST_LIMIT = 60;
// O mapa fica sempre inclinado (perspectiva 3D), como no layout.
const MAP_PITCH = 52;
const EMPTY_FC = { type: "FeatureCollection", features: [] };

/** Enquadramento do Brasil inteiro já inclinado, um pouco mais próximo que o fitBounds padrão. */
function brazilCamera(map) {
  const camera = map.cameraForBounds(BRAZIL_BOUNDS, { padding: 16, pitch: MAP_PITCH }) || { center: [-52, -14], zoom: 3.4 };
  return { center: camera.center, zoom: (camera.zoom ?? 3.4) + 0.55, pitch: MAP_PITCH, bearing: 0 };
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

/** Distância em km entre dois pontos [lng, lat] (fórmula de haversine). */
function distanceKm([lng1, lat1], [lng2, lat2]) {
  const rad = value => value * Math.PI / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

function formatDistance(km) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km.toLocaleString("pt-BR", { maximumFractionDigits: km < 10 ? 1 : 0 })} km`;
}

function MapApp() {
  const mapRef = React.useRef(null);
  const mapNode = React.useRef(null);
  const popupRef = React.useRef(null);
  const tooltipRef = React.useRef(null);
  const selectedFeatureId = React.useRef(null);
  const filteredRef = React.useRef([]);
  const actionsRef = React.useRef({});
  const [data, setData] = React.useState({ units: [], stocks: { redes: [] }, states: [] });
  const [mapReady, setMapReady] = React.useState(false);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [stateFilter, setStateFilter] = React.useState("");
  const [cityFilter, setCityFilter] = React.useState("");
  const [networkFilter, setNetworkFilter] = React.useState("");
  const [bloodFilter, setBloodFilter] = React.useState("");
  const [onlyConfirmed, setOnlyConfirmed] = React.useState(false);
  const [includeAgencies, setIncludeAgencies] = React.useState(false);
  const [selectedState, setSelectedState] = React.useState(null);
  const [selectedUnitId, setSelectedUnitId] = React.useState(null);
  const [userLocation, setUserLocation] = React.useState(null);
  const [locating, setLocating] = React.useState(false);
  const [locationMessage, setLocationMessage] = React.useState("");
  const [filtersOpen, setFiltersOpen] = React.useState(false);
  const { units, stocks, states } = data;

  // Espera o usuário parar de digitar para não redesenhar o mapa a cada tecla.
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const cities = React.useMemo(() => [...new Set(units.filter(unit => !stateFilter || unit.uf === stateFilter).map(unit => unit.city))]
    .sort((a, b) => a.localeCompare(b, "pt-BR")), [units, stateFilter]);

  const networks = React.useMemo(() => {
    const networkMap = new Map();
    units.forEach(unit => networkMap.set(unit.networkId, unit.networkName));
    return [...networkMap.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [units]);

  const filtered = React.useMemo(() => units.filter(unit => {
    if (!includeAgencies && unit.category === "agencia-transfusional") return false;
    if (stateFilter && unit.uf !== stateFilter) return false;
    if (cityFilter && unit.city !== cityFilter) return false;
    if (networkFilter && unit.networkId !== networkFilter) return false;
    if (onlyConfirmed && unit.collectionConfirmed !== true) return false;
    if (bloodFilter) {
      const stock = stockForUnit(unit, stocks);
      if (!stock || !["critico", "baixo"].includes(stock.tipos[bloodFilter])) return false;
    }
    return matchesQuery(unit, debouncedQuery);
  }), [units, stocks, debouncedQuery, stateFilter, cityFilter, networkFilter, bloodFilter, onlyConfirmed, includeAgencies]);

  // Lista lateral: mais próximas primeiro quando a localização é conhecida.
  const listed = React.useMemo(() => {
    const withDistance = filtered.map(unit => ({ unit, distance: userLocation ? distanceKm(userLocation, unit.coordinates) : null }));
    withDistance.sort((a, b) => userLocation
      ? a.distance - b.distance
      : (b.unit.collectionConfirmed === true) - (a.unit.collectionConfirmed === true) || a.unit.city.localeCompare(b.unit.city, "pt-BR") || a.unit.name.localeCompare(b.unit.name, "pt-BR"));
    return withDistance;
  }, [filtered, userLocation]);

  // ---------- Carregamento ----------
  React.useEffect(() => {
    let disposed = false;
    Promise.all([
      loadJson("./dados/estados.geojson", "Não foi possível carregar a malha estadual."),
      loadStates(), loadUnits(), loadStocks()
    ]).then(([geojson, stateList, unitList, stockData]) => {
      if (disposed) return;
      const byId = new Map(stateList.map(state => [Number(state.id), state]));
      geojson.features.forEach(feature => {
        const code = Number(feature.properties.codarea ?? feature.properties.CD_UF ?? feature.properties.id);
        const state = byId.get(code);
        if (state) Object.assign(feature.properties, { code, uf: state.uf, stateName: state.nome, region: state.regiao });
      });
      setData({ units: unitList, stocks: stockData, states: [...stateList].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")) });
      createMap(geojson, unitList, stockData);
    }).catch(reason => { if (!disposed) setError(reason.message || "Falha ao carregar os dados do mapa."); });
    return () => { disposed = true; mapRef.current?.remove(); };
  }, []);

  function createMap(geojson, unitList, stockData) {
    const map = new maplibregl.Map({
      container: mapNode.current,
      style: { version: 8, glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf", sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#e6f1ee" } }] },
      center: [-52, -13], zoom: 3.1, pitch: MAP_PITCH, minZoom: 2.3, maxZoom: 14,
      minPitch: 40, maxPitch: 60, attributionControl: false, dragRotate: false, touchPitch: false,
      scrollZoom: { around: "center" }
    });
    mapRef.current = map;
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");

    map.on("load", () => {
      map.addImage("hemo-unit", markerImage("unit"), { pixelRatio: 2 });
      map.addImage("hemo-unit-confirmed", markerImage("confirmed"), { pixelRatio: 2 });
      map.addImage("hemo-stock-drop", markerImage("drop"), { pixelRatio: 2 });

      map.addSource("states", { type: "geojson", data: geojson, generateId: true });
      map.addLayer({ id: "state-fill", type: "fill", source: "states", paint: {
        "fill-color": ["case", ["boolean", ["feature-state", "selected"], false], "#0f766e", ["boolean", ["feature-state", "hover"], false], "#b7d9d1", "#cfe5df"],
        "fill-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.72, 0.82]
      } });
      map.addLayer({ id: "state-outline", type: "line", source: "states", paint: { "line-color": "#76a79e", "line-width": ["case", ["boolean", ["feature-state", "hover"], false], 2, 1.1], "line-opacity": 0.9 } });
      map.addSource("state-label-points", { type: "geojson", data: stateLabelPoints(geojson) });
      map.addLayer({ id: "state-labels", type: "symbol", source: "state-label-points", maxzoom: 6.5, layout: { "text-field": ["get", "uf"], "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 6, 13], "text-allow-overlap": false }, paint: { "text-color": "#315d58", "text-halo-color": "#f5fbf9", "text-halo-width": 1.4 } });


      map.addSource("units", { type: "geojson", data: EMPTY_FC, cluster: true, clusterRadius: 45, clusterMaxZoom: 9 });
      map.addSource("stock-centers", { type: "geojson", data: EMPTY_FC });
      map.addSource("selected-unit", { type: "geojson", data: EMPTY_FC });
      map.addLayer({ id: "unit-clusters", type: "circle", source: "units", filter: ["has", "point_count"], paint: { "circle-color": "#b91c3c", "circle-opacity": 0.92, "circle-radius": ["step", ["get", "point_count"], 16, 10, 19, 40, 23, 120, 28], "circle-stroke-color": "#fff", "circle-stroke-width": 2.5 } });
      map.addLayer({ id: "unit-cluster-count", type: "symbol", source: "units", filter: ["has", "point_count"], layout: { "text-field": "{point_count_abbreviated}", "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"], "text-size": 12 }, paint: { "text-color": "#fff" } });
      map.addLayer({ id: "selected-unit-ring", type: "circle", source: "selected-unit", paint: { "circle-radius": 21, "circle-color": "#b91c3c", "circle-opacity": 0.16, "circle-stroke-color": "#b91c3c", "circle-stroke-width": 2 } });
      map.addLayer({ id: "unit-points", type: "symbol", source: "units", filter: ["!", ["has", "point_count"]], layout: { "icon-image": ["case", ["==", ["get", "collectionConfirmed"], true], "hemo-unit-confirmed", "hemo-unit"], "icon-size": 1, "icon-allow-overlap": true, "icon-ignore-placement": true } });

      // Localização da pessoa fica por cima dos marcadores.
      map.addSource("user-location", { type: "geojson", data: EMPTY_FC });
      map.addLayer({ id: "user-location-halo", type: "circle", source: "user-location", paint: { "circle-radius": 22, "circle-color": "#1d4ed8", "circle-opacity": 0.16 } });
      map.addLayer({ id: "user-location-dot", type: "circle", source: "user-location", paint: { "circle-radius": 8, "circle-color": "#1d4ed8", "circle-stroke-color": "#fff", "circle-stroke-width": 3 } });

      // Gota branca das redes com estoque publicado: sempre por cima de todos os pontos.
      map.addLayer({ id: "stock-center-markers", type: "symbol", source: "stock-centers", layout: { "icon-image": "hemo-stock-drop", "icon-size": 1, "icon-anchor": "bottom", "icon-offset": [0, 7], "icon-pitch-alignment": "viewport", "icon-allow-overlap": true, "icon-ignore-placement": true, "symbol-z-order": "source" } });

      map.jumpTo(brazilCamera(map));

      // Clique em um estado aproxima o mapa.
      map.on("click", "state-fill", event => {
        if (map.queryRenderedFeatures(event.point, { layers: ["unit-points", "unit-clusters", "stock-center-markers"] }).length) return;
        const feature = event.features?.[0];
        if (feature) actionsRef.current.selectState(feature.properties.uf, feature.properties.stateName, feature.id);
      });
      // Destaque e dica ao passar o mouse nos estados.
      let hoveredId = null;
      map.on("mousemove", "state-fill", event => {
        const feature = event.features?.[0];
        if (!feature) return;
        if (hoveredId !== null && hoveredId !== feature.id) map.setFeatureState({ source: "states", id: hoveredId }, { hover: false });
        hoveredId = feature.id;
        map.setFeatureState({ source: "states", id: hoveredId }, { hover: true });
        map.getCanvas().style.cursor = "pointer";
        const count = filteredRef.current.filter(unit => unit.uf === feature.properties.uf).length;
        const tip = tooltipRef.current;
        if (tip) {
          tip.innerHTML = `<strong>${esc(feature.properties.stateName)}</strong><span>${count} ${count === 1 ? "local" : "locais"} com os filtros atuais</span>`;
          tip.style.transform = `translate(${event.point.x + 14}px, ${event.point.y + 14}px)`;
          tip.hidden = false;
        }
      });
      map.on("mouseleave", "state-fill", () => {
        if (hoveredId !== null) map.setFeatureState({ source: "states", id: hoveredId }, { hover: false });
        hoveredId = null;
        map.getCanvas().style.cursor = "";
        if (tooltipRef.current) tooltipRef.current.hidden = true;
      });
      map.on("click", "unit-clusters", async event => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ["unit-clusters"] })[0];
        if (!feature) return;
        const source = map.getSource("units");
        const result = source.getClusterExpansionZoom(feature.properties.cluster_id, (err, zoom) => {
          if (!err) map.easeTo({ center: feature.geometry.coordinates, zoom, pitch: MAP_PITCH, duration: 600 });
        });
        if (result && typeof result.then === "function") {
          const zoom = await result.catch(() => null);
          if (zoom !== null) map.easeTo({ center: feature.geometry.coordinates, zoom, pitch: MAP_PITCH, duration: 600 });
        }
      });
      const openUnit = event => {
        const feature = event.features?.[0];
        if (!feature) return;
        actionsRef.current.openUnitById(feature.properties.id, false);
      };
      map.on("click", "unit-points", event => { if (!event.features?.[0]?.properties?.stockNetworkId) openUnit(event); });
      // O card das redes com estoque é mais alto: o mapa desloca o ponto para cima antes de abrir.
      map.on("click", "stock-center-markers", event => { const id = event.features?.[0]?.properties?.id; if (id) actionsRef.current.openUnitById(id, true); });
      ["unit-clusters", "unit-points", "stock-center-markers"].forEach(layer => {
        map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; if (tooltipRef.current) tooltipRef.current.hidden = true; });
        map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
      });
      setMapReady(true);
      map.once("idle", () => actionsRef.current.applyUrlParams());
    });
  }

  // ---------- Ações (guardadas em ref para os eventos do mapa usarem a versão atual) ----------
  function selectState(uf, name, featureId) {
    const map = mapRef.current;
    if (!map) return;
    if (selectedFeatureId.current !== null) map.setFeatureState({ source: "states", id: selectedFeatureId.current }, { selected: false });
    setSelectedState({ uf, name });
    setStateFilter(uf);
    setCityFilter("");
    const feature = map.querySourceFeatures("states", { filter: ["==", ["get", "uf"], uf] })[0];
    const id = featureId ?? feature?.id;
    if (id !== undefined) {
      selectedFeatureId.current = id;
      map.setFeatureState({ source: "states", id }, { selected: true });
    }
    if (feature) {
      const bounds = new maplibregl.LngLatBounds();
      const walk = coordinates => { if (typeof coordinates[0] === "number") bounds.extend(coordinates); else coordinates.forEach(walk); };
      walk(feature.geometry.coordinates);
      map.fitBounds(bounds, { padding: 60, maxZoom: 6.4, duration: 1600, easing: smoothCameraEase, pitch: MAP_PITCH, essential: true });
    }
  }

  function clearStateSelection() {
    const map = mapRef.current;
    if (map && selectedFeatureId.current !== null) map.setFeatureState({ source: "states", id: selectedFeatureId.current }, { selected: false });
    selectedFeatureId.current = null;
    setSelectedState(null);
  }

  function returnToBrazil() {
    clearStateSelection();
    setStateFilter("");
    setCityFilter("");
    if (mapRef.current) mapRef.current.easeTo({ ...brazilCamera(mapRef.current), duration: 1200, easing: smoothCameraEase, essential: true });
  }

  function openUnitById(id, fly = true) {
    const map = mapRef.current;
    const unit = units.find(item => item.id === id) || filteredRef.current.find(item => item.id === id);
    if (!map || !unit) return;
    setSelectedUnitId(unit.id);
    map.getSource("selected-unit")?.setData({ type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: unit.coordinates }, properties: {} }] });
    const feature = unitsToGeoJSON([unit], stocks).features[0];
    const show = () => showUnitPopup(feature, map, popupRef, userLocation);
    if (fly) {
      popupRef.current?.remove();
      const hasStock = Boolean(feature.properties.stockNetworkId);
      map.flyTo({ center: unit.coordinates, zoom: Math.max(map.getZoom(), 12), pitch: MAP_PITCH, offset: [0, hasStock ? -map.getContainer().clientHeight * 0.36 : 120], duration: 1400, easing: smoothCameraEase, essential: true });
      map.once("moveend", show);
    } else show();
    document.getElementById(`map-unit-${unit.id}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }

  function applyUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const uf = (params.get("uf") || "").toUpperCase();
    const text = params.get("q");
    const unitId = params.get("unidade");
    if (text) { setQuery(text); setDebouncedQuery(text); }
    if (unitId) {
      const unit = units.find(item => item.id === unitId);
      if (unit) {
        if (unit.category === "agencia-transfusional") setIncludeAgencies(true);
        openUnitById(unit.id);
        return;
      }
    }
    if (uf) {
      const state = states.find(item => item.uf === uf);
      if (state) selectState(uf, state.nome);
    }
  }

  actionsRef.current = { selectState, openUnitById, applyUrlParams };

  // ---------- Sincroniza o mapa com os filtros ----------
  React.useEffect(() => {
    filteredRef.current = filtered;
    const map = mapRef.current;
    if (!mapReady || !map?.getSource("units")) return;
    map.getSource("units").setData(unitsToGeoJSON(filtered, stocks));
    map.getSource("stock-centers").setData(stockCentersToGeoJSON(filtered, stocks));
  }, [filtered, mapReady]);

  // Ao buscar por texto ou cidade, enquadra os resultados no mapa.
  React.useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map || (!debouncedQuery.trim() && !cityFilter)) return;
    if (!filtered.length) return;
    const bounds = new maplibregl.LngLatBounds();
    filtered.forEach(unit => bounds.extend(unit.coordinates));
    map.fitBounds(bounds, { padding: 80, maxZoom: 12, pitch: MAP_PITCH, duration: 1200, easing: smoothCameraEase, essential: true });
  }, [debouncedQuery, cityFilter, mapReady]);

  React.useEffect(() => {
    const map = mapRef.current;
    if (!mapReady || !map) return;
    map.getSource("user-location").setData(userLocation
      ? { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Point", coordinates: userLocation }, properties: {} }] }
      : EMPTY_FC);
  }, [userLocation, mapReady]);

  function locateMe() {
    if (!navigator.geolocation) { setLocationMessage("Seu navegador não permite obter a localização."); return; }
    setLocating(true);
    setLocationMessage("");
    navigator.geolocation.getCurrentPosition(position => {
      const here = [position.coords.longitude, position.coords.latitude];
      setLocating(false);
      setUserLocation(here);
      clearStateSelection();
      setStateFilter(""); setCityFilter(""); setQuery(""); setDebouncedQuery("");
      // Enquadra a pessoa e as 5 unidades mais próximas.
      const nearest = units
        .filter(unit => includeAgencies || unit.category !== "agencia-transfusional")
        .map(unit => ({ unit, distance: distanceKm(here, unit.coordinates) }))
        .sort((a, b) => a.distance - b.distance).slice(0, 5);
      const bounds = new maplibregl.LngLatBounds(here, here);
      nearest.forEach(item => bounds.extend(item.unit.coordinates));
      mapRef.current?.fitBounds(bounds, { padding: 90, maxZoom: 12, pitch: MAP_PITCH, duration: 1500, easing: smoothCameraEase, essential: true });
      if (nearest[0]) setLocationMessage(`A unidade mais próxima fica a ${formatDistance(nearest[0].distance)}.`);
    }, () => {
      setLocating(false);
      setLocationMessage("Não foi possível obter sua localização. Verifique a permissão do navegador ou busque pela cidade.");
    }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 600000 });
  }

  function clearFilters() {
    setQuery(""); setDebouncedQuery(""); setCityFilter(""); setNetworkFilter(""); setBloodFilter(""); setOnlyConfirmed(false); setIncludeAgencies(false);
    returnToBrazil();
  }

  function focusSearch() {
    const input = document.getElementById("map-search-input");
    input?.focus();
    input?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const activeFilters = [stateFilter, cityFilter, networkFilter, bloodFilter, onlyConfirmed, includeAgencies].filter(Boolean).length;
  const stockCards = stocks.redes.filter(stock => !bloodFilter || ["critico", "baixo"].includes(stock.tipos[bloodFilter]));

  return h(React.Fragment, null,
    h(SiteHeader, { active: "mapa", onAction: focusSearch }),
    h("main", { className: "page map-page" },
      h("div", { className: "page-heading" },
        h("div", null, h("h1", null, "Explore o mapa"), h("p", null, "Selecione um estado, busque uma cidade ou use sua localização para encontrar pontos de coleta.")),
        h("div", { className: "result-count", "aria-live": "polite" }, mapReady ? `${filtered.length} ${filtered.length === 1 ? "local no mapa" : "locais no mapa"}` : "Carregando dados…")),
      h("div", { className: "map-layout" },
        h("aside", { className: "map-sidebar", "aria-label": "Busca, filtros e lista de unidades" },
          h("div", { className: "map-search-row" },
            h("label", { className: "map-search" },
              h("span", { className: "search-icon", "aria-hidden": "true" }, h(SearchIcon)),
              h("span", { className: "visually-hidden" }, "Buscar cidade, estado ou unidade"),
              h("input", { id: "map-search-input", type: "search", placeholder: "Cidade, estado ou unidade", value: query, onChange: event => setQuery(event.target.value), autoComplete: "off" }),
              query && h("button", { className: "search-clear", type: "button", onClick: () => { setQuery(""); setDebouncedQuery(""); }, "aria-label": "Limpar busca" }, "×")),
            h("button", { className: "locate-button", type: "button", onClick: locateMe, disabled: locating, title: "Usar minha localização" },
              h(LocateIcon), h("span", null, locating ? "Localizando…" : "Perto de mim"))),
          locationMessage && h("p", { className: "location-message", role: "status" }, locationMessage),
          h("section", { className: `filter-box${filtersOpen ? " open" : ""}` },
            h("button", { className: "filter-toggle", type: "button", onClick: () => setFiltersOpen(!filtersOpen), "aria-expanded": filtersOpen },
              h("span", null, "Filtrar unidades", activeFilters > 0 && h("b", { className: "filter-count" }, activeFilters)),
              h("span", { "aria-hidden": "true" }, filtersOpen ? "−" : "+")),
            filtersOpen && h("div", { className: "filter-body" },
              h("label", { className: "filter-field" }, h("span", null, "Estado"),
                h("select", { value: stateFilter, onChange: event => { const state = states.find(item => item.uf === event.target.value); if (state) selectState(state.uf, state.nome); else returnToBrazil(); } },
                  h("option", { value: "" }, "Brasil inteiro"), states.map(state => h("option", { key: state.uf, value: state.uf }, `${state.nome} (${state.uf})`)))),
              h("label", { className: "filter-field" }, h("span", null, "Cidade"),
                h("select", { value: cityFilter, onChange: event => setCityFilter(event.target.value), disabled: !cities.length },
                  h("option", { value: "" }, "Todas as cidades"), cities.map(city => h("option", { key: city, value: city }, city)))),
              h("label", { className: "filter-field" }, h("span", null, "Rede / instituição"),
                h("select", { value: networkFilter, onChange: event => setNetworkFilter(event.target.value) },
                  h("option", { value: "" }, "Todas as redes"), networks.map(network => h("option", { key: network.id, value: network.id }, network.name)))),
              h("div", { className: "blood-filter" },
                h("span", { className: "field-label" }, "Tipo sanguíneo em falta*"),
                h("div", { className: "blood-options" }, BLOOD_TYPES.map(type => h("button", { key: type, type: "button", className: `blood-option${bloodFilter === type ? " selected" : ""}`, onClick: () => setBloodFilter(bloodFilter === type ? "" : type), "aria-pressed": bloodFilter === type }, type)))),
              h("label", { className: "check" }, h("input", { type: "checkbox", checked: onlyConfirmed, onChange: event => setOnlyConfirmed(event.target.checked) }), "Só coleta confirmada"),
              h("label", { className: "check" }, h("input", { type: "checkbox", checked: includeAgencies, onChange: event => setIncludeAgencies(event.target.checked) }), "Incluir agências transfusionais"),
              h("div", { className: "filter-footer" },
                h("button", { className: "filter-reset", type: "button", onClick: clearFilters }, "Limpar filtros"),
                h("p", null, "*Redes que publicaram estoque crítico ou baixo para o tipo. Estoque é dado da rede, não de cada unidade."))
            )),
          h("section", { className: "map-results", "aria-label": "Unidades encontradas" },
            h("div", { className: "map-results-head" },
              h("h2", null, userLocation ? "Mais próximas de você" : "Unidades no mapa"),
              h("span", null, filtered.length > MAP_LIST_LIMIT ? `${MAP_LIST_LIMIT} de ${filtered.length}` : filtered.length)),
            mapReady && !filtered.length && h("div", { className: "map-results-empty" },
              h("strong", null, "Nenhuma unidade com esses filtros."),
              h("button", { className: "filter-reset", type: "button", onClick: clearFilters }, "Limpar filtros")),
            h("ol", { className: "map-result-list" }, listed.slice(0, MAP_LIST_LIMIT).map(({ unit, distance }) => {
              const stock = stockForUnit(unit, stocks);
              return h("li", { key: unit.id, id: `map-unit-${unit.id}` },
                h("button", { type: "button", className: `map-result${selectedUnitId === unit.id ? " active" : ""}`, onClick: () => openUnitById(unit.id) },
                  h("span", { className: "map-result-name" }, prettyName(unit.name)),
                  h("span", { className: "map-result-place" }, `${unit.city} · ${unit.uf}`, distance !== null && h("b", null, ` · ${formatDistance(distance)}`)),
                  h("span", { className: "map-result-tags" },
                    unit.collectionConfirmed === true ? h("span", { className: "mini-tag ok" }, "Coleta confirmada") : h("span", { className: "mini-tag" }, CATEGORY_NAMES[unit.category] || "Estabelecimento"),
                    stock && h("span", { className: "mini-tag stock" }, bloodFilter ? `${bloodFilter}: ${statusName(stock.tipos[bloodFilter])}` : "Estoque publicado"))));
            })),
            filtered.length > MAP_LIST_LIMIT && h("a", { className: "map-results-more", href: `./unidades.html?${new URLSearchParams({ ...(stateFilter ? { uf: stateFilter } : {}), ...(debouncedQuery ? { q: debouncedQuery } : {}), ...(networkFilter ? { rede: networkFilter } : {}), ...(bloodFilter ? { tipo: bloodFilter } : {}) })}` }, "Ver a lista completa em Unidades →"))
        ),
        h("section", { className: "map-stage", "aria-label": "Mapa interativo de serviços de hemoterapia" },
          h("div", { className: "map-canvas", ref: mapNode, "aria-label": "Mapa do Brasil dividido por estados" }),
          h("div", { className: "map-tooltip", ref: tooltipRef, hidden: true }),
          h("div", { className: "map-top-chips" },
            selectedState
              ? h("div", { className: "selected-state-chip" }, h("span", null, `${selectedState.name} · ${selectedState.uf}`), h("button", { type: "button", onClick: returnToBrazil }, "Voltar ao Brasil"))
              : h("div", { className: "selected-state-chip neutral" }, h("span", null, "Brasil inteiro"), h("small", null, "clique em um estado para aproximar"))),
          h("div", { className: "map-legend", "aria-label": "Legenda do mapa" },
            h("div", { className: "legend-row" }, h(LegendSwatch, { kind: "unit" }), "Serviço cadastrado no CNES"),
            h("div", { className: "legend-row" }, h(LegendSwatch, { kind: "confirmed" }), "Coleta confirmada"),
            h("div", { className: "legend-row" }, h(LegendSwatch, { kind: "drop" }), "Rede publica estoque"),
            h("div", { className: "legend-row" }, h(LegendSwatch, { kind: "cluster" }), "Grupo de unidades"),
            userLocation && h("div", { className: "legend-row" }, h(LegendSwatch, { kind: "you" }), "Você está aqui"),
            h("div", { className: "legend-source" }, "Malha: IBGE · Unidades: CNES/DATASUS")),
          error && h("div", { className: "map-error", role: "alert" }, h("strong", null, "Não foi possível abrir o mapa"), h("span", null, `${error} Abra a pasta pelo Live Server para carregar os arquivos locais.`))
        )
      ),
      stockCards.length > 0 && h(StockDashboard, { stocks: stockCards, bloodFilter }),
      h("div", { className: "data-note" }, h("span", { className: "note-symbol", "aria-hidden": "true" }, "ⓘ"), h("span", null, h("strong", null, "Sobre os locais: "), "os pontos vêm de cadastros CNES classificados como serviços hemoterápicos. O cadastro não confirma que o local recebe doadores; confira a disponibilidade, os horários e as orientações no canal oficial antes de ir."))
    ),
    h(SiteFooter)
  );
}

function SearchIcon() {
  return h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", "aria-hidden": "true" },
    h("circle", { cx: 11, cy: 11, r: 7 }), h("path", { d: "M20 20l-3.5-3.5" }));
}

function LocateIcon() {
  return h("svg", { width: 16, height: 16, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round", "aria-hidden": "true" },
    h("circle", { cx: 12, cy: 12, r: 4 }), h("path", { d: "M12 2v3M12 19v3M2 12h3M19 12h3" }));
}

function LegendSwatch({ kind }) {
  if (kind === "drop") return h("svg", { width: 13, height: 15, viewBox: "-4 -4 75 85", "aria-hidden": "true" },
    h("g", { transform: "matrix(1 0 0 -1 0 77)" },
      h("path", { d: DROP_OUTLINE, fill: "#fff", stroke: "#b91c3c", strokeWidth: 8 }),
      h("circle", { cx: 33.5, cy: 47.2, r: 13, fill: "#b91c3c" })));
  if (kind === "cluster") return h("span", { className: "legend-dot cluster" });
  return h("span", { className: `legend-dot ${kind}` });
}

/** Desenha os marcadores do mapa em canvas (sem arquivos de imagem). */
function markerImage(kind) {
  const scale = 2;
  if (kind === "drop") {
    // Gota branca com contorno e centro vermelhos e sombra suave.
    const width = 40 * scale, height = 48 * scale, pad = 4 * scale;
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const context = canvas.getContext("2d");
    const outline = new Path2D(LOGO_PATH.slice(0, LOGO_PATH.indexOf("Z") + 1));
    const dropScale = (width - pad * 2) / 67;
    // De ponta-cabeça: a parte redonda fica em cima e a ponta aponta para o local.
    context.translate(pad, pad + 77 * dropScale);
    context.scale(dropScale, -dropScale);
    context.shadowColor = "rgba(18, 52, 59, 0.35)";
    context.shadowBlur = 10;
    context.shadowOffsetY = 4;
    context.fillStyle = "#ffffff";
    context.fill(outline);
    context.shadowColor = "transparent";
    context.lineWidth = 6;
    context.strokeStyle = "#b91c3c";
    context.stroke(outline);
    context.beginPath();
    context.arc(33.5, 47.2, 12.5, 0, Math.PI * 2);
    context.fillStyle = "#b91c3c";
    context.fill();
    return context.getImageData(0, 0, width, height);
  }
  const size = 26 * scale;
  const canvas = document.createElement("canvas");
  canvas.width = size; canvas.height = size;
  const context = canvas.getContext("2d");
  const center = size / 2;
  context.beginPath();
  context.arc(center, center, center - 3, 0, Math.PI * 2);
  context.fillStyle = "#ffffff";
  context.fill();
  context.lineWidth = 3;
  context.strokeStyle = kind === "confirmed" ? "#166534" : "#0f766e";
  context.stroke();
  context.beginPath();
  context.arc(center, center, kind === "confirmed" ? 8 : 7, 0, Math.PI * 2);
  context.fillStyle = kind === "confirmed" ? "#166534" : "#b91c3c";
  context.fill();
  return context.getImageData(0, 0, size, size);
}

// ---------- Painel de estoques (animado) ----------

const STOCK_LEVELS = { critico: 0.22, baixo: 0.5, estavel: 0.86 };
const STOCK_ORDER = ["critico", "baixo", "estavel", "nao-informado"];
// Só o contorno externo da gota (sem o furo), usado como máscara do “nível”.
const DROP_OUTLINE = LOGO_PATH.slice(0, LOGO_PATH.indexOf("Z") + 1);

/** Marca o elemento como visível quando ele entra na tela (para disparar as animações). */
function useInView() {
  const ref = React.useRef(null);
  const [visible, setVisible] = React.useState(false);
  React.useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (!("IntersectionObserver" in window)) { setVisible(true); return; }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { threshold: 0.2 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, visible];
}

function daysAgo(value) {
  const days = Math.floor((Date.now() - new Date(value).getTime()) / 86400000);
  if (days <= 0) return "hoje";
  if (days === 1) return "há 1 dia";
  return `há ${days} dias`;
}

function StockDashboard({ stocks, bloodFilter }) {
  const [ref, visible] = useInView();
  const totals = stocks.reduce((acc, stock) => {
    BLOOD_TYPES.forEach(type => { acc[stock.tipos[type] || "nao-informado"] += 1; });
    return acc;
  }, { critico: 0, baixo: 0, estavel: 0, "nao-informado": 0 });
  const mostNeeded = BLOOD_TYPES
    .map(type => ({ type, count: stocks.filter(stock => stock.tipos[type] === "critico").length }))
    .filter(item => item.count > 0)
    .sort((a, b) => b.count - a.count);
  return h("section", { ref, className: `sd${visible ? " is-visible" : ""}`, "aria-label": "Painel de estoques por rede" },
    h("div", { className: "sd-hero" },
      h("div", { className: "sd-hero-text" },
        h("p", { className: "sd-eyebrow" }, h("span", { className: "sd-live", "aria-hidden": "true" }), "Dados publicados pelas instituições"),
        h("h2", null, "Estoques de sangue"),
        h("p", null, "Veja quais tipos sanguíneos estão em falta em cada rede. Os níveis valem para a rede inteira, não para cada unidade.")),
      h("div", { className: "sd-totals" },
        h(StockTotal, { value: totals.critico, label: "tipos em nível crítico", tone: "critico", visible }),
        h(StockTotal, { value: totals.baixo, label: "em nível baixo", tone: "baixo", visible }),
        h(StockTotal, { value: totals.estavel, label: "estáveis", tone: "estavel", visible }))),
    mostNeeded.length > 0 && h("div", { className: "sd-urgent" },
      h("strong", null, "Mais procurados agora:"),
      mostNeeded.map((item, index) => h("span", { key: item.type, className: "sd-urgent-chip", style: { "--delay": `${index * 90}ms` } }, h(DropMini), item.type))),
    h("div", { className: "sd-grid" }, stocks.map((stock, index) => h(StockNetworkCard, { key: stock.id, stock, index, bloodFilter }))),
    h("div", { className: "sd-legend", "aria-label": "Legenda dos níveis" },
      STOCK_ORDER.map(status => h("span", { key: status, className: `sd-legend-item ${status}` }, h("i", { "aria-hidden": "true" }), statusName(status === "nao-informado" ? "" : status))))
  );
}

function StockTotal({ value, label, tone, visible }) {
  const [shown, setShown] = React.useState(0);
  React.useEffect(() => {
    if (!visible) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) { setShown(value); return; }
    let frame, start;
    const step = time => {
      start ??= time;
      const progress = Math.min(1, (time - start) / 900);
      setShown(Math.round(value * (1 - (1 - progress) ** 3)));
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [visible, value]);
  return h("div", { className: `sd-total ${tone}` }, h("b", null, shown), h("span", null, label));
}

function DropMini() {
  return h("svg", { width: 10, height: 12, viewBox: "0 0 67 77", "aria-hidden": "true" }, h("path", { d: DROP_OUTLINE, fill: "currentColor" }));
}

function StockNetworkCard({ stock, index, bloodFilter }) {
  const counts = STOCK_ORDER.reduce((acc, status) => ({ ...acc, [status]: BLOOD_TYPES.filter(type => (stock.tipos[type] || "nao-informado") === status).length }), {});
  const critical = counts.critico;
  return h("article", { className: "sd-card", style: { "--card-delay": `${index * 140}ms` } },
    h("header", { className: "sd-card-head" },
      h("div", null,
        h("h3", null, stock.nome),
        h("p", null, `Atualizado em ${formatDateTime(stock.atualizadoEm)} · ${daysAgo(stock.atualizadoEm)}`)),
      h("span", { className: "sd-uf" }, stock.uf)),
    h("div", { className: "sd-bar", role: "img", "aria-label": `${counts.critico} críticos, ${counts.baixo} baixos, ${counts.estavel} estáveis de 8 tipos` },
      STOCK_ORDER.filter(status => counts[status] > 0).map(status => h("span", { key: status, className: `sd-bar-part ${status}`, style: { "--share": counts[status] / 8 } }))),
    h("p", { className: `sd-summary${critical ? " alert" : ""}` },
      critical ? `${critical} de 8 tipos em nível crítico` : counts.baixo ? `${counts.baixo} de 8 tipos em nível baixo` : "Nenhum tipo em nível crítico"),
    h("div", { className: "sd-drops" }, BLOOD_TYPES.map((type, typeIndex) => h(BloodDrop, {
      key: type, type, status: stock.tipos[type] || "nao-informado", delay: index * 140 + typeIndex * 70, highlighted: bloodFilter === type, clipId: `drop-${stock.id}-${typeIndex}`
    }))),
    h("a", { className: "sd-source", href: stock.fonte, target: "_blank", rel: "noreferrer" }, "Ver fonte oficial ↗")
  );
}

function BloodDrop({ type, status, delay, highlighted, clipId }) {
  const level = STOCK_LEVELS[status] || 0;
  return h("div", { className: `sd-drop ${status}${highlighted ? " highlighted" : ""}`, style: { "--level": level, "--delay": `${delay}ms` }, title: `${type}: ${statusName(STOCK_LEVELS[status] ? status : "")}` },
    h("svg", { viewBox: "0 0 67 77", className: "sd-drop-svg", "aria-hidden": "true" },
      h("defs", null, h("clipPath", { id: clipId }, h("path", { d: DROP_OUTLINE }))),
      h("path", { d: DROP_OUTLINE, className: "sd-drop-bg" }),
      h("g", { clipPath: `url(#${clipId})` },
        h("g", { className: "sd-drop-fill" },
          h("path", { className: "sd-wave", d: "M-67 6 Q-50 0 -33.5 6 T0 6 T33.5 6 T67 6 T100.5 6 T134 6 V90 H-67 Z" }))),
      h("path", { d: DROP_OUTLINE, className: "sd-drop-outline" })),
    h("b", null, type),
    h("span", null, statusName(STOCK_LEVELS[status] ? status : "")));
}

function unitsToGeoJSON(units, stockData = { redes: [] }) {
  const stockByCenter = new Map(stockData.redes.map(stock => [stock.pontoMapaId, stock]));
  return { type: "FeatureCollection", features: units.map(unit => {
    const stock = stockByCenter.get(unit.id);
    const stockProperties = stock ? { stockNetworkId: stock.id, stockNetworkName: stock.nome, stockUpdatedAt: stock.atualizadoEm, stockTypes: stock.tipos, stockSource: stock.fonte } : {};
    return { type: "Feature", id: unit.id, geometry: { type: "Point", coordinates: unit.coordinates }, properties: { ...unit, ...stockProperties, coordinates: undefined } };
  }) };
}

function stockCentersToGeoJSON(units, stockData) {
  const centerIds = new Set(stockData.redes.map(stock => stock.pontoMapaId));
  return unitsToGeoJSON(units.filter(unit => centerIds.has(unit.id)), stockData);
}

function stateLabelPoints(geojson) {
  const features = geojson.features.map(feature => {
    const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    const outerRings = polygons.map(polygon => polygon[0]).filter(Boolean);
    const ring = outerRings.sort((a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)))[0];
    const center = ringCentroid(ring);
    const coordinates = pointInRing(center, ring) ? center : interiorPoint(ring, center);
    return { type: "Feature", id: feature.properties.code, properties: { uf: feature.properties.uf }, geometry: { type: "Point", coordinates } };
  });
  return { type: "FeatureCollection", features };
}

function ringArea(ring) {
  let area = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return area / 2;
}

function ringCentroid(ring) {
  let x = 0, y = 0, areaFactor = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const cross = ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
    areaFactor += cross;
    x += (ring[j][0] + ring[i][0]) * cross;
    y += (ring[j][1] + ring[i][1]) * cross;
  }
  if (Math.abs(areaFactor) < 1e-12) return ring[0].slice();
  return [x / (3 * areaFactor), y / (3 * areaFactor)];
}

function pointInRing(point, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = point, [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function interiorPoint(ring, target) {
  const xs = ring.map(point => point[0]), ys = ring.map(point => point[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  let best = ring[0], bestDistance = Infinity;
  for (let row = 1; row < 32; row++) for (let column = 1; column < 32; column++) {
    const candidate = [minX + (maxX - minX) * column / 32, minY + (maxY - minY) * row / 32];
    if (!pointInRing(candidate, ring)) continue;
    const distance = (candidate[0] - target[0]) ** 2 + (candidate[1] - target[1]) ** 2;
    if (distance < bestDistance) { best = candidate; bestDistance = distance; }
  }
  return best.slice();
}

// Mesmo visual do painel de estoques (pingos com nível animado), montado como HTML para o popup do MapLibre.
let popupDropCounter = 0;
function popupStockHtml(unit) {
  let types = unit.stockTypes;
  if (typeof types === "string") { try { types = JSON.parse(types); } catch { types = {}; } }
  types = types || {};
  const statusOf = type => (STOCK_LEVELS[types[type]] ? types[type] : "nao-informado");
  const counts = STOCK_ORDER.reduce((acc, status) => ({ ...acc, [status]: BLOOD_TYPES.filter(type => statusOf(type) === status).length }), {});
  const summary = counts.critico ? `${counts.critico} de 8 tipos em nível crítico` : counts.baixo ? `${counts.baixo} de 8 tipos em nível baixo` : "Nenhum tipo em nível crítico";
  const bar = STOCK_ORDER.filter(status => counts[status] > 0).map(status => `<span class="sd-bar-part ${status}" style="--share:${counts[status] / 8}"></span>`).join("");
  const drops = BLOOD_TYPES.map((type, index) => {
    const status = statusOf(type);
    const clipId = `popup-drop-${++popupDropCounter}`;
    return `<div class="sd-drop ${status}" style="--level:${STOCK_LEVELS[status] || 0};--delay:${120 + index * 60}ms" title="${esc(type)}: ${esc(statusName(status === "nao-informado" ? "" : status))}"><svg viewBox="0 0 67 77" class="sd-drop-svg" aria-hidden="true"><defs><clipPath id="${clipId}"><path d="${DROP_OUTLINE}"/></clipPath></defs><path d="${DROP_OUTLINE}" class="sd-drop-bg"/><g clip-path="url(#${clipId})"><g class="sd-drop-fill"><path class="sd-wave" d="M-67 6 Q-50 0 -33.5 6 T0 6 T33.5 6 T67 6 T100.5 6 T134 6 V90 H-67 Z"/></g></g><path d="${DROP_OUTLINE}" class="sd-drop-outline"/></svg><b>${esc(type)}</b><span>${esc(statusName(status === "nao-informado" ? "" : status))}</span></div>`;
  }).join("");
  return `<section class="popup-stock"><div class="popup-stock-head"><div><strong>Estoque da rede</strong><span>${esc(unit.stockNetworkName)}</span></div><em>${esc(daysAgo(unit.stockUpdatedAt))}</em></div><div class="sd-bar" role="img" aria-label="${counts.critico} críticos, ${counts.baixo} baixos, ${counts.estavel} estáveis de 8 tipos">${bar}</div><p class="sd-summary${counts.critico ? " alert" : ""}">${summary}</p><div class="sd-drops">${drops}</div><div class="sd-legend popup-stock-legend">${["critico", "baixo", "estavel"].map(status => `<span class="sd-legend-item ${status}"><i aria-hidden="true"></i>${esc(statusName(status))}</span>`).join("")}</div><small>Atualizado em ${esc(formatDateTime(unit.stockUpdatedAt))}. A situação é da rede inteira, não desta unidade.</small></section>`;
}

function showUnitPopup(feature, map, popupRef, userLocation) {
  if (!feature) return;
  const unit = feature.properties;
  const warning = unit.collectionConfirmed === true ? "Coleta confirmada pela instituição." : "Cadastro CNES não confirma atendimento a doadores. Confirme com a instituição antes de ir.";
  const address = unitAddress(unit);
  const distance = userLocation ? ` · a ${formatDistance(distanceKm(userLocation, feature.geometry.coordinates))} de você` : "";
  const phone = unit.phone ? `<div>Telefone: ${esc(unit.phone)}</div>` : "<div>Telefone não informado no CNES.</div>";
  const stockSummary = unit.stockNetworkId ? popupStockHtml(unit) : "";
  const [lng, lat] = feature.geometry.coordinates;
  const html = `<p class="popup-kicker">${esc(CATEGORY_NAMES[unit.category] || "Estabelecimento")}${esc(distance)}</p><h3 class="popup-title">${esc(prettyName(unit.name))}</h3><div class="popup-meta"><div>${esc(address)}</div>${phone}<div>CNES ${esc(unit.cnesCode)}</div></div>${stockSummary}<div class="popup-warning${unit.collectionConfirmed === true ? " ok" : ""}">${esc(warning)}</div><div class="popup-actions"><a class="popup-button primary" href="./unidade.html?id=${encodeURIComponent(unit.id)}">Ver detalhes</a><a class="popup-button" href="https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}" target="_blank" rel="noreferrer">Como chegar ↗</a></div><div class="popup-links"><a href="${esc(unit.sourceUrl)}" target="_blank" rel="noreferrer">Fonte CNES ↗</a>${unit.stockSource ? `<a href="${esc(unit.stockSource)}" target="_blank" rel="noreferrer">Fonte do estoque ↗</a>` : unit.networkUrl ? `<a href="${esc(unit.networkUrl)}" target="_blank" rel="noreferrer">Site da rede ↗</a>` : ""}</div>`;
  popupRef.current?.remove();
  popupRef.current = new maplibregl.Popup({ closeButton: true, closeOnClick: true, maxWidth: "340px", offset: 16 }).setLngLat(feature.geometry.coordinates).setHTML(html).addTo(map);
  // Dispara as animações do painel de estoque depois que o popup entra na tela.
  const stockPanel = popupRef.current.getElement()?.querySelector(".popup-stock");
  if (stockPanel) requestAnimationFrame(() => requestAnimationFrame(() => stockPanel.classList.add("is-visible")));
}

// ========================================================================
// 7. LOGIN (login.html)
// ========================================================================

function LoginPage() {
  const params = React.useMemo(() => new URLSearchParams(window.location.search), []);
  const returnTo = safeReturnPath(params.get("voltar"));
  const [user] = React.useState(currentUser);
  const [mode, setMode] = React.useState(params.get("modo") === "criar" ? "criar" : "entrar");
  const [form, setForm] = React.useState({ nome: "", email: "", senha: "", confirmar: "" });
  const [errors, setErrors] = React.useState({});
  const [busy, setBusy] = React.useState(false);
  const [showPassword, setShowPassword] = React.useState(false);

  function change(field) {
    return event => { setForm({ ...form, [field]: event.target.value }); setErrors({ ...errors, [field]: "", geral: "" }); };
  }

  function validate() {
    const found = {};
    if (mode === "criar" && form.nome.trim().length < 2) found.nome = "Informe seu nome.";
    if (!isValidEmail(normalizeEmail(form.email))) found.email = "Informe um e-mail válido.";
    if (form.senha.length < 6) found.senha = "A senha precisa ter pelo menos 6 caracteres.";
    if (mode === "criar" && form.confirmar !== form.senha) found.confirmar = "As senhas não são iguais.";
    return found;
  }

  async function submit(event) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      if (mode === "criar") await registerAccount(form);
      else await loginAccount(form);
      window.location.href = `./${returnTo}`;
    } catch (reason) {
      setErrors({ geral: reason.message });
      setBusy(false);
    }
  }

  function switchMode(next) {
    setMode(next);
    setErrors({});
    setForm({ ...form, senha: "", confirmar: "" });
  }

  const field = (name, label, props) => h("label", { className: `form-field${errors[name] ? " has-error" : ""}` },
    h("span", null, label),
    h("input", { name, value: form[name], onChange: change(name), "aria-invalid": Boolean(errors[name]), ...props }),
    errors[name] && h("small", { className: "field-error" }, errors[name]));

  return h(React.Fragment, null,
    h(SiteHeader, { active: "login" }),
    h("main", { className: "content-page auth-page" },
      h("section", { className: "auth-intro" },
        h("p", { className: "eyebrow" }, "Área do doador"),
        h("h1", null, "Entre para acompanhar suas doações"),
        h("p", null, "Com uma conta você guarda seu tipo sanguíneo, registra suas doações e recebe o lembrete de quando pode doar de novo."),
        h("ul", { className: "auth-benefits" },
          h("li", null, h("b", null, "Perfil"), " com tipo sanguíneo e cidade preferida"),
          h("li", null, h("b", null, "Histórico"), " de todas as suas doações"),
          h("li", null, h("b", null, "Lembrete"), " de retorno conforme o intervalo do Ministério da Saúde"),
          h("li", null, h("b", null, "Alerta"), " quando seu tipo está em falta nas redes"))),
      user
        ? h("section", { className: "panel-card auth-card" },
          h("h2", null, `Você já entrou como ${user.nome.split(" ")[0]}`),
          h("p", { className: "muted" }, user.email),
          h("div", { className: "form-actions" },
            h("a", { className: "btn btn-solid", href: `./${returnTo}` }, "Ir para a Área do doador"),
            h("button", { className: "btn btn-outline", type: "button", onClick: logout }, "Sair")))
        : h("form", { className: "panel-card auth-card", onSubmit: submit, noValidate: true },
          h("div", { className: "auth-tabs", role: "tablist" },
            h("button", { type: "button", role: "tab", "aria-selected": mode === "entrar", className: mode === "entrar" ? "active" : "", onClick: () => switchMode("entrar") }, "Entrar"),
            h("button", { type: "button", role: "tab", "aria-selected": mode === "criar", className: mode === "criar" ? "active" : "", onClick: () => switchMode("criar") }, "Criar conta")),
          h("h2", null, mode === "entrar" ? "Acesse sua conta" : "Crie sua conta"),
          mode === "criar" && field("nome", "Nome", { autoComplete: "name", maxLength: 60 }),
          field("email", "E-mail", { type: "email", autoComplete: "email", maxLength: 120 }),
          field("senha", "Senha", { type: showPassword ? "text" : "password", autoComplete: mode === "criar" ? "new-password" : "current-password" }),
          mode === "criar" && field("confirmar", "Confirme a senha", { type: showPassword ? "text" : "password", autoComplete: "new-password" }),
          h("label", { className: "check" }, h("input", { type: "checkbox", checked: showPassword, onChange: event => setShowPassword(event.target.checked) }), "Mostrar senha"),
          errors.geral && h("p", { className: "notice notice-error", role: "alert" }, errors.geral),
          h("button", { className: "btn btn-solid auth-submit", type: "submit", disabled: busy }, busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta e entrar"),
          h("p", { className: "auth-switch" }, mode === "entrar" ? "Ainda não tem conta? " : "Já tem conta? ",
            h("button", { type: "button", className: "text-link", onClick: () => switchMode(mode === "entrar" ? "criar" : "entrar") }, mode === "entrar" ? "Criar conta" : "Entrar")),
          h("p", { className: "notice notice-info" }, h("strong", null, "Privacidade: "), "este é um protótipo sem servidor. A conta e os dados ficam salvos só neste navegador, e a senha é guardada apenas de forma cifrada (hash)."))
    ),
    h(SiteFooter)
  );
}

// ========================================================================
// 8. QUEM SOMOS (quem_somos.html) — conteúdo da equipe, com cabeçalho e rodapé padrão do site
// ========================================================================

const e = React.createElement;

const DADOS_EQUIPE = [
  {
    nome: "Brenno Oliveira Souza",
    iniciais: "BS",
    ra: "2026108788",
    curso: "Ciência da Computação — 2º semestre",
    corIdentidade: "#2eb91cb0",
    fundoIdentidade: "#FFF1F2",
    bordaIdentidade: "#FECDD3",
    papel: "Arquitetura & Mapa Interativo",
    bio: "Trabalha no front-end e no back-end do projeto, estruturando funcionalidades, integração de informações e estabilidade da plataforma HemoAtlas.",
    highlights: ["Arquitetura e código", "Integração back-end", "Interface do usuário"]
  },
  {
    nome: "Murillo Manoel Silva Mendes",
    iniciais: "MM",
    ra: "2026104915",
    curso: "Ciência da Computação — 2º semestre",
    corIdentidade: "#0fada0",
    fundoIdentidade: "#E6F4F1",
    bordaIdentidade: "#CCFBF1",
    papel: "Filtros, Busca & Estoques",
    bio: "Atua no desenvolvimento front-end e back-end do HemoAtlas, construindo telas responsivas, interações fluidas e a estrutura técnica que mantém a aplicação funcionando.",
   highlights: ["Interface web (Front-end)", "Lógica e dados (Back-end)", "Experiência interativa"]
  },
  {
    nome: "Rayssa Morais de Aquino",
    iniciais: "RM",
    ra: "2026112326",
    curso: "Ciência da Computação – 2º semestre",
    corIdentidade: "#e72b05",
    fundoIdentidade: "#FFF7ED",
    bordaIdentidade: "#FED7AA",
    papel: "LGPD & Cibersegurança",
    bio: "Faz parte da proteção de dados, privacidade e cibersegurança do HemoAtlas, apoiando boas práticas de segurança digital e conformidade com a LGPD.",
    highlights: ["LGPD", "Cibersegurança", "Proteção de dados"]
  },
  {
    nome: "Ahmad Fayaz Kohistani",
    iniciais: "AK",
    ra: "2026114693",
    curso: "Ciência da Computação — 2º semestre",
    corIdentidade: "#1D4ED8",
    fundoIdentidade: "#EFF6FF",
    bordaIdentidade: "#BFDBFE",
    papel: "Interação & Visão do Cliente",
bio: "Cuida da interação com o público e traz a visão dos clientes ao HemoAtlas, usando vários idiomas para aproximar pessoas e melhorar a experiência.",
focoExtra: "Foco: visão do cliente e comunicação multilíngue"
  }
];

const FONTES_OFICIAIS = [
  {
    nome: "CNES / DATASUS",
    descricao: "Cadastro nacional, endereços, municípios e coordenadas oficiais das unidades."
  },
  {
    nome: "Ministério da Saúde & IBGE",
    descricao: "Lista nacional de hemocentros e malhas geográficas dos estados brasileiros."
  },
  {
    nome: "Hemorredes Estaduais",
    descricao: "Painéis públicos de estoque (Pró-Sangue, Hemominas, HEMOSC, Hemoba e outras)."
  }
];

function HeroSection() {
  return e(
    "section",
    { className: "hero" },
    e(
      "div",
      { className: "container" },
      e("span", { className: "hero-badge" }, "Encontre onde doar. Entenda onde faz falta."),
      e("h1", null, "Conectando a vontade de doar à informação sobre onde ajudar."),
      e(
        "p",
        { className: "hero-subtitle" },
        "O HemoAtlas é uma plataforma web interativa que centraliza endereços, horários de atendimento e a situação dos estoques de sangue divulgados pelas hemorredes públicas do Brasil."
      ),
      e(
        "div",
        { className: "hero-meta" },
        e("span", { className: "meta-pill" }, "FMU Tech Inovação · 2026.2"),
        e("span", { className: "meta-pill" }, "Ciência da Computação · 2º Semestre"),
        e("span", { className: "meta-pill" }, "Alinhado à ODS 3 (ONU)")
      )
    )
  );
}

function PropositoSection() {
  return e(
    "section",
    { className: "section" },
    e(
      "div",
      { className: "container" },
      e(
        "div",
        { className: "section-header" },
        e("span", { className: "section-tag" }, "Por que criamos o HemoAtlas"),
        e("h2", { className: "section-title" }, "Informação dispersa não pode ser barreira para salvar vidas"),
        e(
          "p",
          { className: "section-desc" },
          "Unimos a referência ao sangue à ideia de um atlas: um mapa claro para localizar unidades de coleta e consultar onde cada tipo sanguíneo é mais necessário."
        )
      ),
      e(
        "div",
        { className: "grid-2" },
        e(
          "article",
          { className: "card card-highlight-pink" },
          e("div", { className: "card-icon-box icon-pink" }, "!"),
          e("h3", null, "O Problema"),
          e(
            "p",
            null,
            "Endereços, horários de funcionamento e alertas de estoque estão espalhados em dezenas de sites diferentes. Isso dificulta a decisão de quem deseja doar pela primeira vez e de doadores recorrentes que querem ajudar onde há maior urgência."
          )
        ),
        e(
          "article",
          { className: "card card-highlight-green" },
          e("div", { className: "card-icon-box icon-green" }, "✓"),
          e("h3", null, "Nossa Solução"),
          e(
            "p",
            null,
            "Um mapa interativo do Brasil em perspectiva com filtros por estado, cidade, rede e tipo sanguíneo. Além de visualizar os estoques por rede e unidade, o doador conta com histórico pessoal e lembretes locais de retorno."
          )
        )
      )
    )
  );
}

function OdsBanner() {
  return e(
    "section",
    { className: "container" },
    e(
      "div",
      { className: "ods-banner" },
      e(
        "div",
        { className: "ods-content" },
        e("span", { className: "ods-tag" }, "Impacto Social · Agenda 2030"),
        e("h3", null, "ODS 3 — Saúde e Bem-Estar"),
        e(
          "p",
          null,
          "O projeto contribui diretamente com o Objetivo de Desenvolvimento Sustentável 3 da ONU ao democratizar o acesso a informações confiáveis de saúde pública e incentivar a cultura da doação voluntária e regular de sangue."
        )
      )
    )
  );
}

function FontesSection() {
  return e(
    "section",
    { className: "section" },
    e(
      "div",
      { className: "container" },
      e(
        "div",
        { className: "section-header" },
        e("span", { className: "section-tag" }, "Transparência e Confiabilidade"),
        e("h2", { className: "section-title" }, "Compromisso com dados oficiais"),
        e(
          "p",
          { className: "section-desc" },
          "Cada dado exibido na plataforma identifica sua fonte oficial e a data de atualização. Indicadores de rede não são atribuídos indevidamente a unidades isoladas, e quando não há divulgação oficial, exibimos “estoque não informado”."
        )
      ),
      e(
        "div",
        { className: "sources-grid" },
        FONTES_OFICIAIS.map((fonte, index) =>
          e(
            "div",
            { key: index, className: "source-item" },
            e("strong", null, fonte.nome),
            e("span", null, fonte.descricao)
          )
        )
      )
    )
  );
}

function MemberCard(props) {
  const { membro, ativo, onAtivar, onDesativar } = props;

  return e(
    "article",
    {
      className: "member-card",
      tabIndex: 0,
      style: {
        "--membro-cor": membro.corIdentidade,
        "--membro-fundo": membro.fundoIdentidade,
        "--membro-borda": membro.bordaIdentidade
      },
      onMouseEnter: () => onAtivar(membro.ra),
      onMouseLeave: () => onDesativar(null),
      onFocus: () => onAtivar(membro.ra),
      onBlur: () => onDesativar(null)
    },
    e(
      "div",
      null,
      e(
        "div",
        { className: "member-top" },
        e("div", { className: "member-avatar" }, membro.iniciais),
        e("span", { className: "member-color-tag" }, membro.rotuloCor)
      ),
      e("h3", { className: "member-name" }, membro.nome),
      e("p", { className: "member-course" }, membro.curso),
      e("span", { className: "member-ra" }, "RA: " + membro.ra),
      e(
        "div",
        { className: "member-hover-details", "aria-hidden": !ativo },
        e("div", { className: "member-role-title" }, membro.papel),
        e("p", { className: "member-bio" }, membro.bio),
        e("p", { className: "member-extra-line" }, membro.focoExtra)
      )
    ),
    e(
      "p",
      { className: "member-hint" },
      ativo ? "Visualizando detalhes do integrante" : "Passe o mouse para ver mais informações"
    )
  );
}

function EquipeSection() {
  const [membroAtivo, setMembroAtivo] = React.useState(null);

  return e(
    "section",
    { className: "section" },
    e(
      "div",
      { className: "container" },
      e(
        "div",
        { className: "section-header" },
        e("span", { className: "section-tag" }, "Desenvolvimento"),
        e("h2", { className: "section-title" }, "Equipe HemoAtlas"),
        e(
          "p",
          { className: "section-desc" },
          "Passe o mouse sobre cada integrante para ver o papel no projeto e os detalhes da contribuição no FMU Tech Inovação (2026.2)."
        )
      ),
      e(
        "div",
        { className: "team-grid" },
        DADOS_EQUIPE.map((membro) =>
          e(MemberCard, {
            key: membro.ra,
            membro: membro,
            ativo: membroAtivo === membro.ra,
            onAtivar: setMembroAtivo,
            onDesativar: setMembroAtivo
          })
        )
      )
    )
  );
}

function CtaSection() {
  return e(
    "section",
    { className: "section" },
    e(
      "div",
      { className: "container" },
      e(
        "div",
        { className: "cta-box" },
        e("h2", null, "Pronto para encontrar um ponto de coleta?"),
        e(
          "p",
          null,
          "Explore o mapa interativo do Brasil, filtre pelo seu tipo sanguíneo e veja os horários de atendimento mais próximos de você."
        ),
        e(
          "a",
          { href: "mapa.html", className: "btn-primary" },
          "Explorar o Mapa Interativo"
        )
      )
    )
  );
}

function QuemSomosApp() {
  return e(
    React.Fragment,
    null,
    e(SiteHeader, { active: "quem-somos" }),
    e(
      "main",
      null,
      e(HeroSection),
      e(PropositoSection),
      e(OdsBanner),
      e(FontesSection),
      e(EquipeSection),
      e(CtaSection)
    ),
    e(SiteFooter)
  );
}

// ========================================================================
// 9. INICIALIZAÇÃO
// ========================================================================

const PAGES = {
  inicio: HomePage,
  unidades: UnitsPage,
  unidade: UnitDetailPage,
  doador: DonorPage,
  mapa: MapApp,
  login: LoginPage,
  "quem-somos": QuemSomosApp
};

// Páginas que só abrem depois do login.
const PROTECTED_PAGES = new Set(["doador"]);

async function start() {
  const pagina = document.body.dataset.pagina;
  const Page = PAGES[pagina];
  const container = document.getElementById("app") || document.getElementById("root");
  if (!Page || !container) return;
  if (PROTECTED_PAGES.has(pagina) && !currentUser()) {
    const here = `${window.location.pathname.split("/").pop()}${window.location.search}`;
    window.location.replace(loginUrl(here));
    return;
  }
  if (pagina === "mapa") maplibregl = await import(MAPLIBRE_URL);
  ReactDOM.createRoot(container).render(h(Page));
}

start();
