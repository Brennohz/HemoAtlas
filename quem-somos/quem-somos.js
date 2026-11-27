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

function Navbar() {
  return e(
    "header",
    { className: "navbar" },
    e(
      "div",
      { className: "navbar-container" },
      e(
        "a",
        { href: "index.html", className: "brand" },
        e(
          "div",
          { className: "brand-icon", "aria-hidden": "true" },
          e("img", {
            src: "Logo_Vermelho.svg",
            alt: "Logo HemoAtlas",
            className: "brand-logo-img"
          })
        ),
        e("span", { className: "brand-name" }, "HemoAtlas")
      ),
      e(
        "nav",
        { className: "nav-links", "aria-label": "Navegação principal" },
        e("a", { href: "index.html", className: "nav-link" }, "Mapa"),
        e("a", { href: "doador.html", className: "nav-link" }, "Área do Doador"),
        e("a", { href: "quem-somos.html", className: "nav-link active" }, "Quem Somos")
      )
    )
  );
}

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
          { href: "index.html", className: "btn-primary" },
          "Explorar o Mapa Interativo"
        )
      )
    )
  );
}

function Footer() {
  return e(
    "footer",
    { className: "footer" },
    e(
      "div",
      { className: "container" },
      e(
        "p",
        null,
        "HemoAtlas · FMU Tech Inovação 2026.2 · Projeto acadêmico sem fins lucrativos. Dados pessoais permanecem armazenados localmente no navegador."
      )
    )
  );
}

function QuemSomosApp() {
  return e(
    React.Fragment,
    null,
    e(Navbar),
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
    e(Footer)
  );
}

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(e(QuemSomosApp));