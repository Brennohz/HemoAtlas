# HemoAtlas

**Encontre onde doar. Entenda onde faz falta.**

Plataforma web para encontrar locais de doação de sangue, consultar horários de atendimento e acompanhar os estoques dos hemocentros.

**FMU Tech Inovação · 2026.2 · Ciência da Computação · 2º semestre · ODS 3**

## Sumário

- [Sobre o projeto](#sobre-o-projeto)
- [Problema](#problema)
- [Público-alvo](#publico)
- [Solução](#solucao)
- [Funcionalidades](#funcionalidades)
- [Checkpoint 2 — protótipo funcional](#checkpoint-2)
- [Evolução desde o Checkpoint 1](#evolucao)
- [Como executar](#como-executar)
- [Estrutura do projeto](#estrutura)
- [Prints do protótipo](#prints)
- [Vídeo de demonstração](#video)
- [Fontes de dados](#fontes)
  - [Dados usados no protótipo](#dados)
- [Tecnologias e ferramentas](#tecnologias)
- [Identidade visual](#identidade)
- [Equipe](#equipe)
- [Pitch](#pitch)

<a id="sobre-o-projeto"></a>
## Sobre o projeto

O **HemoAtlas** reúne informações sobre redes e unidades de coleta de sangue em um mapa interativo do Brasil. A proposta é facilitar a busca por locais de doação e dar visibilidade às necessidades divulgadas pelas instituições.

O projeto está alinhado à **ODS 3 — Saúde e Bem-Estar**, ao facilitar o acesso à informação e incentivar a doação de sangue.

<a id="problema"></a>
## Problema

Endereços, horários e informações sobre estoques de sangue estão distribuídos em diferentes sites. Isso dificulta encontrar um local para doar e saber quais instituições precisam de determinado tipo sanguíneo.

O HemoAtlas busca reunir essas informações em um só lugar, com fontes identificadas e indicação de atualização.

<a id="publico"></a>
## Público-alvo

- Pessoas que desejam doar sangue pela primeira vez.
- Doadores que querem acompanhar suas doações e planejar o retorno.
- Pessoas que procuram unidades de coleta em sua cidade ou estado.

<a id="solucao"></a>
## Solução

Um mapa do Brasil em perspectiva permite selecionar um estado e visualizar suas unidades de coleta. Ao clicar em um marcador, o usuário encontra endereço, horários, contato e necessidades de sangue, quando divulgadas pela instituição.

Os locais também podem ser consultados em uma lista, com filtros por estado, cidade, rede e tipo sanguíneo. A área do doador reúne preferências, histórico de doações e lembretes de retorno.

<a id="funcionalidades"></a>
## Funcionalidades

| Funcionalidade | Descrição |
|---|---|
| Mapa interativo | Visualização do Brasil em perspectiva, com divisões estaduais |
| Navegação por estado | Aproximação animada para o estado selecionado e opção de voltar ao Brasil |
| Redes e unidades | Organização dos locais de coleta por rede e unidade |
| Busca e filtros | Consulta por estado, cidade, rede e tipo sanguíneo |
| Informações da unidade | Endereço, horários de coleta, contato e fonte oficial |
| Situação dos estoques | Consulta às necessidades por tipo sanguíneo divulgadas pelas instituições |
| Painel geral | Resumo das necessidades das redes e unidades acompanhadas |
| Perfil do doador | Registro de preferências e tipo sanguíneo |
| Histórico de doações | Registro e consulta das doações |
| Lembretes | Avisos de retorno |

<a id="checkpoint-2"></a>
## Checkpoint 2 — protótipo funcional

O protótipo roda no navegador e o **fluxo principal é navegável de ponta a ponta**, com dados reais e públicos (CNES/DATASUS, IBGE, Fundação Pró-Sangue e Hemoba) organizados em arquivos JSON e GeoJSON.

**Fluxo principal**

1. **Início** — a pessoa digita a cidade ou o estado (ex.: “Salvador, BA”) e clica em **Buscar unidades**.
2. **Unidades** — a lista mostra os resultados e pode ser refinada por estado, cidade, rede, tipo sanguíneo em falta e “só coleta confirmada”. Os filtros ficam na URL, então a busca pode ser compartilhada.
3. **Detalhe da unidade** — endereço, contato, instituição responsável, situação de estoque divulgada (ou “estoque não informado”), fonte e data de atualização. Daqui é possível abrir o site oficial, traçar a rota, ver a unidade no mapa ou registrar uma doação.
4. **Mapa** — mapa do Brasil sempre inclinado (perspectiva 3D fixa) com os 27 estados (malha do IBGE). Tem uma barra lateral com busca, filtros e a lista das unidades visíveis; ao clicar em um estado o mapa aproxima com animação, e passar o mouse mostra quantos locais há no estado. O botão **Perto de mim** usa a localização do navegador para ordenar as unidades pela distância. Os marcadores abrem um resumo com **Ver detalhes** e **Como chegar**. As redes que publicam estoque aparecem como um **pingo branco de ponta-cabeça** (como um alfinete) que fica por cima dos outros pontos; ao clicar nele, o resumo mostra o estoque da rede com os mesmos pingos animados do painel. Abaixo do mapa, o **painel de estoques** é animado: cada tipo sanguíneo é um pingo que enche até o nível do estoque, os totais (crítico, baixo, estável) contam até o valor, os tipos “mais procurados agora” aparecem em destaque e cada rede tem uma barra com a proporção de níveis.
5. **Entrar / Criar conta** — a Área do doador só abre depois do login. O botão **Entrar** fica na barra de navegação; depois de entrar, aparece o menu com o nome da pessoa, o link da Área do doador e a opção **Sair**.
6. **Área do doador** — perfil (tipo sanguíneo, sexo, cidade preferida), histórico de doações e **lembrete de retorno** calculado pelo intervalo mínimo do Ministério da Saúde (60 dias para homens e 90 para mulheres, com limite de 4 e 3 doações em 12 meses). Também avisa se o tipo sanguíneo da pessoa está em falta nas redes que publicam estoque.
7. **Início com lembrete** — ao voltar à página inicial, o lembrete de retorno aparece no topo.

**Sobre o login:** como o projeto não tem back-end (decisão registrada em [Tecnologias](#tecnologias)), as contas ficam no `localStorage` do navegador. A senha nunca é salva em texto: guardamos só o hash SHA-256 com um “sal” aleatório (Web Crypto API). Cada conta tem seu próprio perfil e histórico, e a pessoa pode apagar os dados ou excluir a conta. Em uma versão com servidor, essa parte seria trocada por autenticação no back-end.

**O que está implementado de cada funcionalidade**

| Funcionalidade | Situação no protótipo |
|---|---|
| Mapa interativo | Pronto — MapLibre GL JS com malha estadual do IBGE, visão sempre inclinada, agrupamento de marcadores, pingo branco para redes com estoque, lista lateral e busca “Perto de mim” |
| Navegação por estado | Pronto — aproximação animada e botão “Voltar ao Brasil”; também abre direto por `mapa.html?uf=BA` |
| Redes e unidades | Pronto — 746 cadastros CNES, agrupados por rede quando identificada |
| Busca e filtros | Pronto — por texto, estado, cidade, rede e tipo sanguíneo, no mapa e na lista |
| Informações da unidade | Pronto — endereço, telefone, CNES e fonte; o horário aparece como “não informado” porque o CNES não publica horários de coleta |
| Situação dos estoques | Pronto para as redes que publicam (Pró-Sangue e Hemoba); as demais mostram “estoque não informado” |
| Painel geral | Pronto — painel de estoques animado no mapa (pingos com nível, contadores, “mais procurados agora”) e “Onde faz falta agora” na página inicial. As animações são desligadas quando o sistema pede menos movimento |
| Login | Pronto — criar conta, entrar e sair; Área do doador protegida |
| Perfil do doador | Pronto — salvo no navegador, separado por conta |
| Histórico de doações | Pronto — registrar, listar e remover |
| Lembretes | Pronto — exibidos na área do doador e na página inicial |

<a id="evolucao"></a>
## Evolução desde o Checkpoint 1

| Checkpoint 1 (proposta) | Checkpoint 2 (protótipo) |
|---|---|
| Ideia, problema, público e identidade visual definidos | Identidade visual aplicada em todas as telas (paleta, Manrope e Inter, logo) |
| Telas planejadas no Figma (Início, Mapa, Unidades, Quem somos e Detalhe — [ver telas](./Identidade%20Visual/HemoAtlas%20%E2%80%94%20Layout%20do%20projeto/)) | As cinco telas implementadas em HTML, CSS e React, mais a Área do doador |
| Fontes de dados listadas | Dados reais baixados e tratados: 746 unidades do CNES, malha dos 27 estados do IBGE e estoques da Pró-Sangue e da Hemoba ([detalhes](#dados)) |
| Mapa previsto | Mapa em perspectiva funcionando (sempre inclinado), com seleção de estado, marcadores, popups e painel de estoques animado |
| Área do doador prevista | Login, perfil, histórico e lembrete de retorno funcionando, com dados apenas no navegador e senha guardada como hash (LGPD) |
| — | Cuidado com a confiabilidade: cada estoque mostra fonte e data; dado da rede não é atribuído a cada posto; cadastros do CNES sem confirmação de coleta exibem aviso |

**Retorno do Professor Mentor:** _[preencher: o que o mentor apontou no Checkpoint 1 e o que foi ajustado no protótipo por causa disso]_

**Limitações conhecidas** (próximos passos): os estoques são um retrato estático de 16/11/2026 e não se atualizam sozinhos; o CNES não informa horários de coleta; apenas duas redes têm estoque por tipo sanguíneo publicado em formato legível.

<a id="como-executar"></a>
## Como executar

O site é estático (HTML, CSS e JavaScript) e não precisa de instalação de pacotes nem de banco de dados. Só é necessário abrir a pasta `Projeto` por um **servidor local**, porque o navegador bloqueia a leitura dos arquivos JSON quando a página é aberta direto pelo explorador de arquivos (`file://`).

**Pré-requisitos**

- Um navegador atualizado (Chrome, Edge ou Firefox).
- Conexão com a internet (React, MapLibre e as fontes são carregados por CDN).
- Uma das opções de servidor abaixo.

**Opção 1 — VS Code + Live Server (recomendada)**

1. Clone o repositório: `git clone https://github.com/Brennohz/HemoAtlas.git`
2. Abra a pasta `HemoAtlas` no VS Code.
3. Instale a extensão **Live Server** (Ritwick Dey).
4. Abra `Projeto/index.html` e clique em **Go Live** no canto inferior direito.
5. O navegador abre a página inicial (ex.: `http://127.0.0.1:5500/Projeto/index.html`).

**Opção 2 — Python (já vem instalado no macOS e na maioria das distribuições Linux)**

```bash
git clone https://github.com/Brennohz/HemoAtlas.git
cd HemoAtlas/Projeto
python -m http.server 8000
```

Depois acesse `http://localhost:8000` no navegador.

**Roteiro rápido para testar o fluxo principal**

1. Na página inicial, busque “Salvador, BA” e clique em **Buscar unidades**.
2. Clique no tipo **O-** para ver só as unidades de redes com falta desse tipo e abra **Ver detalhes**.
3. Clique em **Ver no mapa** e teste o botão **Perto de mim** (o navegador vai pedir permissão de localização).
4. Abra uma unidade e clique em **Registrar doação aqui**. O site pede login: use **Criar conta** (nome, e-mail e senha com 6 caracteres ou mais).
5. Preencha o perfil, adicione uma doação e volte ao **Início** para ver o lembrete de retorno.
6. Use o menu com o seu nome para **Sair** e entre de novo com o mesmo e-mail e senha.

> As contas criadas ficam só no navegador em que foram criadas. Para começar do zero, use a opção **Excluir conta** na Área do doador ou limpe os dados do site no navegador.

<a id="estrutura"></a>
## Estrutura do projeto

```
HemoAtlas/
├── README.md
├── Identidade Visual/        # marca, paleta, tipografia e telas do Figma (HemoAtlas — Layout do projeto/)
├── Logos/                    # logo em SVG
├── Documentação/
│   ├── prints/               # capturas de tela do protótipo
│   └── video/                # vídeo de demonstração (demo-hemoatlas.mp4)
└── Projeto/                  # o site
    ├── index.html            # Início
    ├── mapa.html             # Mapa interativo
    ├── unidades.html         # Lista de unidades com filtros
    ├── unidade.html          # Detalhe da unidade (?id=<código CNES>)
    ├── doador.html           # Área do doador (só depois do login)
    ├── login.html            # Entrar e criar conta
    ├── quem_somos.html       # Quem somos
    ├── module.js             # script único: componentes React de todas as páginas
    ├── style.css             # folha de estilo única
    └── dados/                # unidades.json, estoques.json, estados.json, estados.geojson (ver Dados usados no protótipo)
```

Cada página HTML carrega o mesmo `module.js` e o mesmo `style.css`. O atributo `data-pagina` no `<body>` diz qual tela o script deve montar. O `module.js` está dividido em seções comentadas (utilidades, contas e dados; Início; Unidades; Detalhe; Área do doador; Mapa; Login; Quem somos; inicialização). O logo e os marcadores do mapa são desenhados no próprio código (SVG e canvas), sem arquivos de imagem.

<a id="prints"></a>
## Prints do protótipo

Capturas do protótipo rodando localmente, na ordem do fluxo principal. Os arquivos ficam em [`Documentação/prints/`](./Documenta%C3%A7%C3%A3o/prints/).

| Início | Início — onde faz falta agora |
|---|---|
| ![Página inicial com busca e lembrete](Documenta%C3%A7%C3%A3o/prints/01-inicio.png) | ![Tipos sanguíneos em falta nas redes](Documenta%C3%A7%C3%A3o/prints/02-inicio-onde-faz-falta.png) |

| Mapa do Brasil | Mapa — estado e card com estoque |
|---|---|
| ![Mapa do Brasil inclinado com marcadores](Documenta%C3%A7%C3%A3o/prints/03-mapa-brasil.png) | ![São Paulo selecionado com o card de estoque da Pró-Sangue](Documenta%C3%A7%C3%A3o/prints/04-mapa-sp-card-estoque.png) |

| Mapa — painel de estoques | Unidades — lista |
|---|---|
| ![Painel animado de estoques por rede](Documenta%C3%A7%C3%A3o/prints/05-mapa-painel-estoques.png) | ![Lista de unidades com filtros](Documenta%C3%A7%C3%A3o/prints/06-unidades-lista.png) |

| Unidades — busca | Unidades — mais resultados |
|---|---|
| ![Busca por Fundação Hemoba](Documenta%C3%A7%C3%A3o/prints/07-unidades-busca-hemoba.png) | ![Unidades com estoque não informado e botão Mostrar mais](Documenta%C3%A7%C3%A3o/prints/08-unidades-mostrar-mais.png) |

| Login — entrar | Login — criar conta |
|---|---|
| ![Tela de login](Documenta%C3%A7%C3%A3o/prints/09-login-entrar.png) | ![Tela de criação de conta](Documenta%C3%A7%C3%A3o/prints/10-login-criar-conta.png) |

| Área do doador — lembrete | Área do doador — histórico |
|---|---|
| ![Lembrete de retorno e necessidade do tipo sanguíneo](Documenta%C3%A7%C3%A3o/prints/11-area-doador-lembrete.png) | ![Perfil, registro e histórico de doações](Documenta%C3%A7%C3%A3o/prints/12-area-doador-historico.png) |

| Início com login | Quem somos |
|---|---|
| ![Página inicial com menu do usuário logado](Documenta%C3%A7%C3%A3o/prints/13-inicio-logado-menu.png) | ![Página Quem somos](Documenta%C3%A7%C3%A3o/prints/14-quem-somos.png) |

| Quem somos — ODS 3 | Quem somos — dados oficiais |
|---|---|
| ![Problema, solução e ODS 3](Documenta%C3%A7%C3%A3o/prints/15-quem-somos-ods3.png) | ![Compromisso com dados oficiais](Documenta%C3%A7%C3%A3o/prints/16-quem-somos-dados-oficiais.png) |

| Quem somos — equipe |
|---|
| ![Equipe HemoAtlas](Documenta%C3%A7%C3%A3o/prints/17-quem-somos-equipe.png) |

<a id="video"></a>
## Vídeo de demonstração

> **Pendente:** o vídeo será adicionado em [`Documentação/video/demo-hemoatlas.mp4`](./Documenta%C3%A7%C3%A3o/video/demo-hemoatlas.mp4).

O vídeo vai mostrar o fluxo principal: busca na página inicial, filtros da lista de unidades, detalhe da unidade, mapa (estado, card com estoque, painel de estoques e “Perto de mim”), criação de conta, registro de doação, lembrete de retorno, sair e entrar de novo, e a página Quem somos.

<a id="fontes"></a>
## Fontes de dados

As informações vêm de bases públicas e dos sites oficiais das instituições. A coluna **Uso no protótipo** indica o que entrou nesta versão.

| Fonte | Informações utilizadas | Uso no protótipo |
|---|---|---|
| [CNES / DATASUS — consulta de estabelecimentos](https://cnes.datasus.gov.br/pages/estabelecimentos/consulta.jsp) | Nome, código CNES, endereço, município, estado e coordenadas da unidade, quando disponíveis | Usada: 746 unidades no mapa e na lista |
| [Ministério da Saúde](https://www.gov.br/saude/pt-br/composicao/saes/doacao-de-sangue/arquivos/lista-de-hemocentros.pdf/view) | Lista nacional de hemocentros para complementar o levantamento | Usada: inclusão do Hemocentro de São Paulo (Pró-Sangue) |
| [IBGE](https://servicodados.ibge.gov.br/api/docs/malhas?versao=3) | Contornos do Brasil e dos estados para o mapa | Usada: malha dos 27 estados |
| [Fundação Pró-Sangue](https://prosangue.sp.gov.br/reqestoque/posicao_estoque.php) | Painel de estoque da instituição | Usada: estoque por tipo sanguíneo |
| [Hemoba](https://www.ba.gov.br/hemoba/) | Estoque da rede por tipo sanguíneo, unidades de coleta, endereços e contatos | Usada: estoque por tipo sanguíneo |
| [Hemominas](https://hemominas.mg.gov.br/) | Situação do estoque da rede por tipo sanguíneo e data de atualização | Não usada: a publicação consultada era de 24/09/2026, desatualizada |
| [HEMOSC](https://www.hemosc.org.br/index.php) | Níveis de estoque de concentrado de hemácias da hemorrede | Não usada: a página não mostrava data legível do estoque |

Cada informação de estoque mostra sua fonte e a data de atualização publicada. Indicadores de uma rede aparecem como dados da rede, sem serem atribuídos a cada unidade. Quando não há divulgação, o site mostra **“estoque não informado”**. O catálogo pode ser ampliado com outras fontes oficiais nas próximas etapas.

<a id="dados"></a>
### Dados usados no protótipo

Os arquivos ficam em `Projeto/dados/` e são lidos pelo site como JSON e GeoJSON estáticos.

**Malha estadual**

- `estados.geojson`: malha oficial das UFs do IBGE, em GeoJSON simplificado, obtida pela [API de Malhas](https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application%2Fvnd.geo%2Bjson&qualidade=minima&intrarregiao=UF) em 16/11/2026.
- `estados.json`: liga o código da malha à sigla, ao nome e à região de cada UF.

**Estabelecimentos**

- `unidades.json` foi gerado do arquivo público [CNES Estabelecimentos](https://dadosabertos.saude.gov.br/dataset/cnes-cadastro-nacional-de-estabelecimentos-de-saude) do Ministério da Saúde, na carga atualizada em 14/11/2026.
- Foram selecionados os cadastros de tipo 69 (Centro de Atenção Hemoterápica e/ou Hematológica) com coordenadas válidas: 745 registros nos 27 estados. A Fundação Pró-Sangue (CNES 2088789, tipo 39) foi incluída a partir da lista do Ministério da Saúde. Total: 746 cadastros.
- Cada registro mantém código CNES, nome, endereço, município do IBGE, telefone, coordenadas e origem.
- A classificação do CNES não confirma, por si só, que o local recebe doadores. Agências transfusionais ficam separadas no campo `category` e são ocultadas do mapa por padrão. O campo `collectionConfirmed` só é verdadeiro quando há confirmação complementar; nos demais casos o site mostra um aviso para confirmar a coleta no canal oficial.

**Estoques**

- `estoques.json` é um retrato das publicações da Fundação Pró-Sangue e da Hemoba consultadas em 16/11/2026. Os dados são estáticos e não se atualizam sozinhos; a tela mostra a data e a hora publicadas pela instituição.
- O campo `escopo: rede` indica que a informação vale para a rede inteira, não para cada unidade do mapa.
- `pontoMapaId` liga cada rede ao seu hemocentro de referência, onde aparece o pingo branco: o Hemocentro Coordenador em Salvador (Hemoba) e o Hemocentro de São Paulo (Pró-Sangue).
- A Hemominas publicava uma atualização de 24/09/2026 na consulta e não foi incluída por estar desatualizada. A página da HEMOSC não apresentou data legível para o estoque, então não foi convertida em situação atual.

<a id="tecnologias"></a>
## Tecnologias e ferramentas

### Tecnologias

| Tecnologia | Uso |
|---|---|
| HTML | Estrutura das seis páginas do site |
| JavaScript (ES Modules) | Filtros, busca, login, navegação, cálculo dos lembretes e distâncias, e tratamento dos dados |
| React 18.3.1 (UMD, sem JSX) | Componentes e atualização da interface, com `React.createElement` |
| CSS | Estilos, identidade visual e adaptação para celular, tablet e computador |
| MapLibre GL JS 6.18.0 | Mapa em perspectiva, agrupamento de marcadores, popups e animações |
| GeoJSON | Malha dos estados do IBGE e pontos das unidades no mapa |
| JSON | Dados das unidades (CNES), estados e estoques das redes |

A aplicação é executada localmente, sem back-end ou banco de dados compartilhado. O React é utilizado sem JSX. O login e os dados do doador ficam no navegador (`localStorage`), com a senha guardada como hash SHA-256 pela Web Crypto API do próprio navegador, e os lembretes são exibidos dentro do site.

### Ferramentas

| Ferramenta | Finalidade |
|---|---|
| VS Code | Desenvolvimento do código |
| Git e GitHub | Versionamento e organização do projeto |
| Figma | Planejamento das telas e da identidade visual |

<a id="identidade"></a>
## Identidade visual

Logo e Identidade visual localizados em:
- [Identidade Visual](./Identidade%20Visual/)
- [Logos](./Logos/)
- [Telas do Figma — Layout do projeto](./Identidade%20Visual/HemoAtlas%20%E2%80%94%20Layout%20do%20projeto/) (Início, Mapa, Unidades, Quem somos e Detalhe da unidade), que serviram de base para as páginas do site

### Conceito

O nome **HemoAtlas** une a referência ao sangue à ideia de um atlas: um mapa que ajuda a localizar unidades e consultar suas necessidades.

### Paleta de cores

#### Principais

| Cor | HEX | Aplicação |
|---|---|---|
| Vermelho Hemo | `#B91C3C` | Marca e botões principais |
| Azul-petróleo | `#12343B` | Títulos e navegação |

#### Secundárias

| Cor | HEX | Aplicação |
|---|---|---|
| Verde-petróleo | `#0F766E` | Seleção no mapa e elementos de apoio |
| Rosa suave | `#FFF1F2` | Fundos de destaque |
| Verde suave | `#E6F4F1` | Fundos de informações complementares |

#### Indicadores

| Cor | HEX | Aplicação |
|---|---|---|
| Vermelho | `#B91C1C` | Necessidade crítica |
| Âmbar | `#92400E` | Atenção ou estoque baixo |
| Verde | `#166534` | Estoque adequado |
| Cinza | `#64748B` | Informação indisponível |

Os indicadores têm rótulos (Crítico, Baixo, Estável, Não informado) para que a informação não dependa apenas da cor.

#### Neutros

| Cor | HEX | Aplicação |
|---|---|---|
| Branco | `#FFFFFF` | Cartões e fundos |
| Gelo | `#F8FAFC` | Fundo geral |
| Cinza claro | `#E2E8F0` | Divisórias e contornos |
| Grafite | `#1E293B` | Texto principal |

### Tipografia

| Fonte | Pesos | Uso |
|---|---|---|
| [Manrope](https://fonts.google.com/specimen/Manrope) | 600 e 700 | Títulos e marca |
| [Inter](https://fonts.google.com/specimen/Inter) | 400, 500 e 600 | Textos, filtros e botões |

<a id="equipe"></a>
## Equipe

| Integrante | RA | Curso e semestre |
|---|---|---|
| Brenno Oliveira Souza | 2026108788 | Ciência da Computação — 2º semestre |
| Murillo Manoel Silva Mendes | 2026104915 | Ciência da Computação — 2º semestre |
| Rayssa Morais de Aquino | 2026112326 | Ciência da Computação — 2º semestre |
| Ahmad Fayaz Kohistani | 2026114693 | Ciência da Computação — 2º semestre |

<a id="pitch"></a>
## Pitch

O HemoAtlas conecta a vontade de doar à informação sobre onde ajudar. Em um mapa interativo do Brasil, reúne unidades de coleta, horários e necessidades de sangue divulgadas por fontes oficiais. Com filtros por localização e tipo sanguíneo, histórico de doações e lembretes de retorno, o projeto busca facilitar a escolha de onde doar e incentivar a continuidade das doações. Seu diferencial é apresentar as informações por rede e unidade, com estoques atualizados.
