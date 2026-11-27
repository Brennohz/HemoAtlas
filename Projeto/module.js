import * as maplibregl from "https://unpkg.com/maplibre-gl@6.18.0/dist/maplibre-gl.mjs";

const h = React.createElement;
const BLOOD_TYPES = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
const CATEGORY_NAMES = {
  "hemocentro": "Hemocentro", "hemonucleo": "Hemocentro regional",
  "servico-hemoterapico": "Serviço hemoterápico", "banco-de-sangue": "Banco de sangue",
  "unidade-de-coleta": "Unidade de coleta", "agencia-transfusional": "Agência transfusional"
};
const BRAZIL_BOUNDS = [[-74.2, -34.1], [-34.7, 5.4]];
const smoothCameraEase = time => time * time * (3 - 2 * time);

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]);
}

function formatDateTime(value) {
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(value));
}

function MapApp() {
  const mapRef = React.useRef(null);
  const mapNode = React.useRef(null);
  const unitsRef = React.useRef([]);
  const stocksRef = React.useRef({ redes: [] });
  const popupRef = React.useRef(null);
  const selectedFeatureId = React.useRef(null);
  const [states, setStates] = React.useState([]);
  const [stocks, setStocks] = React.useState({ redes: [] });
  const [ready, setReady] = React.useState(false);
  const [error, setError] = React.useState("");
  const [query, setQuery] = React.useState("");
  const [stateFilter, setStateFilter] = React.useState("");
  const [cityFilter, setCityFilter] = React.useState("");
  const [networkFilter, setNetworkFilter] = React.useState("");
  const [bloodFilter, setBloodFilter] = React.useState("");
  const [includeAgencies, setIncludeAgencies] = React.useState(false);
  const [selectedState, setSelectedState] = React.useState(null);
  const [visibleCount, setVisibleCount] = React.useState(0);

  const cities = React.useMemo(() => {
    const citySet = new Set(unitsRef.current.filter(unit => !stateFilter || unit.uf === stateFilter).map(unit => unit.city));
    return [...citySet].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [stateFilter, ready]);

  const networks = React.useMemo(() => {
    const networkMap = new Map();
    unitsRef.current.forEach(unit => networkMap.set(unit.networkId, unit.networkName));
    return [...networkMap.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [ready]);

  React.useEffect(() => {
    let disposed = false;
    Promise.all([
      fetch("./dados/estados.geojson").then(response => { if (!response.ok) throw new Error("Não foi possível carregar a malha estadual."); return response.json(); }),
      fetch("./dados/estados.json").then(response => { if (!response.ok) throw new Error("Não foi possível carregar a lista de estados."); return response.json(); }),
      fetch("./dados/unidades.json").then(response => { if (!response.ok) throw new Error("Não foi possível carregar o catálogo do CNES."); return response.json(); }),
      fetch("./dados/estoques.json").then(response => { if (!response.ok) throw new Error("Não foi possível carregar os estoques divulgados."); return response.json(); })
    ]).then(([geojson, stateList, units, stockData]) => {
      if (disposed) return;
      const byId = new Map(stateList.map(state => [Number(state.id), state]));
      geojson.features.forEach(feature => {
        const code = Number(feature.properties.codarea ?? feature.properties.CD_UF ?? feature.properties.id);
        const state = byId.get(code);
        if (state) Object.assign(feature.properties, { code, uf: state.uf, stateName: state.nome, region: state.regiao });
      });
      unitsRef.current = units;
      stocksRef.current = stockData;
      setStates(stateList.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")));
      setStocks(stockData);
      setVisibleCount(units.filter(unit => includeAgencies || unit.category !== "agencia-transfusional").length);
      createMap(geojson, units, stockData);
      setReady(true);
    }).catch(reason => { if (!disposed) setError(reason.message || "Falha ao carregar os dados do mapa."); });
    return () => { disposed = true; if (mapRef.current) mapRef.current.remove(); };
  }, []);

  function createMap(geojson, units, stockData) {
    const map = new maplibregl.Map({
      container: mapNode.current,
      style: { version: 8, glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf", sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#e6f1ee" } }] },
      center: [-52, -13], zoom: 3.1, pitch: 18, minZoom: 2.3, maxZoom: 12,
      maxPitch: 55, attributionControl: false, dragRotate: false, reduceMotion: true,
      scrollZoom: { around: "center" }, cooperativeGestures: false
    });
    mapRef.current = map;
    map.scrollZoom.setWheelZoomRate(1 / 600);
    map.scrollZoom.setZoomRate(1 / 140);
    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "Malha estadual: IBGE · Estabelecimentos: CNES/DATASUS" }), "bottom-left");
    map.on("load", async () => {
      try {
        const unitIcon = await loadSvgIcon("./assets/marcador-unidade.svg");
        const centerIcon = await loadSvgIcon("./assets/ponto-unidade.svg");
        const stockIcon = await loadSvgIcon("./assets/logo-hemoatlas.svg");
        map.addImage("hemo-marker", unitIcon, { pixelRatio: 2 });
        map.addImage("hemo-marker-center", centerIcon, { pixelRatio: 2 });
        map.addImage("hemo-stock-drop", stockIcon, { pixelRatio: 2 });
      } catch (err) { console.warn("Ícones do mapa não foram carregados:", err); }

      map.addSource("states", { type: "geojson", data: geojson, generateId: true });
      map.addLayer({ id: "state-fill", type: "fill", source: "states", paint: { "fill-color": ["case", ["boolean", ["feature-state", "selected"], false], "#0f766e", "#cfe5df"], "fill-opacity": ["case", ["boolean", ["feature-state", "selected"], false], 0.72, 0.79] } });
      map.addLayer({ id: "state-outline", type: "line", source: "states", paint: { "line-color": "#76a79e", "line-width": 1.15, "line-opacity": 0.88 } });
      map.addSource("state-label-points", { type: "geojson", data: stateLabelPoints(geojson), maxzoom: 5 });
      map.addLayer({ id: "state-labels", type: "symbol", source: "state-label-points", layout: { "text-field": ["get", "uf"], "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"], "text-size": ["interpolate", ["linear"], ["zoom"], 3, 10, 6, 13], "text-allow-overlap": false, "symbol-avoid-edges": true }, paint: { "text-color": "#315d58", "text-halo-color": "#f5fbf9", "text-halo-width": 1.4 } });
      map.addSource("units", { type: "geojson", data: unitsToGeoJSON(units, stockData), cluster: true, clusterRadius: 45, clusterMaxZoom: 9 });
      map.addSource("stock-centers", { type: "geojson", data: stockCentersToGeoJSON(units, stockData) });
      map.addLayer({ id: "unit-clusters", type: "circle", source: "units", filter: ["has", "point_count"], paint: { "circle-color": "#b91c3c", "circle-radius": ["step", ["get", "point_count"], 17, 20, 20, 80, 24], "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
      updateMap();
      map.addLayer({ id: "unit-cluster-count", type: "symbol", source: "units", filter: ["has", "point_count"], layout: { "text-field": "{point_count_abbreviated}", "text-font": ["Open Sans Semibold", "Arial Unicode MS Bold"], "text-size": 11 }, paint: { "text-color": "#fff" } });
      if (map.hasImage("hemo-marker") && map.hasImage("hemo-marker-center")) {
        map.addLayer({ id: "unit-points", type: "symbol", source: "units", filter: ["!", ["has", "point_count"]], layout: { "icon-image": "hemo-marker", "icon-size": 0.9, "icon-allow-overlap": true, "icon-ignore-placement": true } });
        map.addLayer({ id: "unit-center-points", type: "symbol", source: "units", filter: ["!", ["has", "point_count"]], layout: { "icon-image": "hemo-marker-center", "icon-size": 0.68, "icon-allow-overlap": true, "icon-ignore-placement": true } });
      } else {
        map.addLayer({ id: "unit-points", type: "circle", source: "units", filter: ["!", ["has", "point_count"]], paint: { "circle-color": "#b91c3c", "circle-radius": 6, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
      }
      if (map.hasImage("hemo-stock-drop")) {
        map.addLayer({ id: "stock-center-markers", type: "symbol", source: "stock-centers", layout: { "icon-image": "hemo-stock-drop", "icon-size": 0.62, "icon-anchor": "bottom", "icon-offset": [0, -0.9], "icon-allow-overlap": true, "icon-ignore-placement": true } });
      } else {
        map.addLayer({ id: "stock-center-markers", type: "circle", source: "stock-centers", paint: { "circle-color": "#b91c3c", "circle-radius": 9, "circle-stroke-color": "#fff", "circle-stroke-width": 2 } });
      }
      map.fitBounds(BRAZIL_BOUNDS, { padding: { top: 86, right: 38, bottom: 48, left: 390 }, duration: 0 });

      map.on("click", "state-fill", event => {
        if (map.queryRenderedFeatures(event.point, { layers: ["unit-points", "unit-clusters", "stock-center-markers"] }).length) return;
        const feature = event.features?.[0];
        if (feature) selectState(feature.properties.uf, feature.properties.stateName, feature.id);
      });
      map.on("mouseenter", "state-fill", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "state-fill", () => { map.getCanvas().style.cursor = ""; });
      map.on("click", "unit-clusters", event => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ["unit-clusters"] })[0];
        if (!feature) return;
        map.getSource("units").getClusterExpansionZoom(feature.properties.cluster_id, (err, zoom) => {
          if (!err) map.easeTo({ center: feature.geometry.coordinates, zoom, duration: 600 });
        });
      });
      map.on("click", "unit-points", event => {
        const feature = event.features?.[0];
        if (feature?.properties?.stockNetworkId) return;
        showUnitPopup(feature, map, popupRef);
      });
      map.on("click", "stock-center-markers", event => showUnitPopup(event.features?.[0], map, popupRef));
      map.on("mouseenter", "unit-clusters", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "unit-clusters", () => { map.getCanvas().style.cursor = ""; });
      map.on("mouseenter", "unit-points", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "unit-points", () => { map.getCanvas().style.cursor = ""; });
      map.on("mouseenter", "stock-center-markers", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "stock-center-markers", () => { map.getCanvas().style.cursor = ""; });
    });
  }

  function selectState(uf, name, featureId) {
    if (selectedFeatureId.current !== null) mapRef.current.setFeatureState({ source: "states", id: selectedFeatureId.current }, { selected: false });
    setSelectedState({ uf, name });
    setStateFilter(uf);
    setCityFilter("");
    const feature = mapRef.current.querySourceFeatures("states", { filter: ["==", ["get", "uf"], uf] })[0];
    const id = featureId ?? feature?.id;
    if (id !== undefined) {
      selectedFeatureId.current = id;
      mapRef.current.setFeatureState({ source: "states", id }, { selected: true });
    }
    if (feature) {
      const bounds = new maplibregl.LngLatBounds();
      const walk = coordinates => {
        if (typeof coordinates[0] === "number") bounds.extend(coordinates);
        else coordinates.forEach(walk);
      };
      walk(feature.geometry.coordinates);
      mapRef.current.fitBounds(bounds, {
        padding: { top: 100, right: 270, bottom: 80, left: 370 },
        maxZoom: 6.2, minZoom: 2.3, curve: 1.12, duration: 1750, easing: smoothCameraEase, pitch: 18, essential: true
      });
    } else {
      mapRef.current.flyTo({ center: [-52, -13], zoom: 4, duration: 900, easing: smoothCameraEase, essential: true });
    }
  }

  function returnToBrazil() {
    if (!mapRef.current) return;
    if (selectedFeatureId.current !== null) mapRef.current.setFeatureState({ source: "states", id: selectedFeatureId.current }, { selected: false });
    selectedFeatureId.current = null;
    setSelectedState(null);
    setStateFilter("");
    setCityFilter("");
    mapRef.current.fitBounds(BRAZIL_BOUNDS, { padding: { top: 86, right: 38, bottom: 48, left: 390 }, duration: 1250, easing: smoothCameraEase, pitch: 18, essential: true });
  }

  function updateMap() {
    const map = mapRef.current;
    if (!map?.getSource("units")) return;
    const queryText = query.trim().toLocaleLowerCase("pt-BR");
    const filtered = unitsRef.current.filter(unit => {
      if (!includeAgencies && unit.category === "agencia-transfusional") return false;
      if (stateFilter && unit.uf !== stateFilter) return false;
      if (cityFilter && unit.city !== cityFilter) return false;
      if (networkFilter && unit.networkId !== networkFilter) return false;
      if (queryText && !`${unit.name} ${unit.city} ${unit.uf} ${unit.address} ${unit.networkName}`.toLocaleLowerCase("pt-BR").includes(queryText)) return false;
      if (bloodFilter) {
        const networkStock = stocksRef.current.redes.find(item => item.id === unit.networkId);
        if (!networkStock || !["critico", "baixo"].includes(networkStock.tipos[bloodFilter])) return false;
      }
      return true;
    });
    map.getSource("units").setData(unitsToGeoJSON(filtered, stocksRef.current));
    map.getSource("stock-centers")?.setData(stockCentersToGeoJSON(filtered, stocksRef.current));
    setVisibleCount(filtered.length);
  }

  React.useEffect(() => { updateMap(); }, [query, stateFilter, cityFilter, networkFilter, bloodFilter, includeAgencies, ready, stocks]);

  function clearFilters() {
    setQuery(""); setStateFilter(""); setCityFilter(""); setNetworkFilter(""); setBloodFilter("");
    if (selectedState) returnToBrazil();
  }

  function focusSearch() {
    document.getElementById("map-search-input")?.focus();
    mapNode.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  const stockCards = stocks.redes.filter(stock => !bloodFilter || ["critico", "baixo"].includes(stock.tipos[bloodFilter]));

  return h(React.Fragment, null,
    h("header", { className: "site-header" },
      h("a", { className: "brand", href: "./mapa.html", "aria-label": "HemoAtlas, mapa do Brasil" }, h("img", { className: "brand-logo", src: "./assets/logo-hemoatlas.svg", alt: "" }), "HemoAtlas"),
      h("nav", { className: "nav-tabs", "aria-label": "Navegação principal" }, h("span", { className: "nav-tab disabled", "aria-disabled": "true", title: "Em construção" }, "Início"), h("a", { className: "nav-tab active", href: "./mapa.html", "aria-current": "page" }, "Mapa"), h("span", { className: "nav-tab disabled", "aria-disabled": "true", title: "Em construção" }, "Unidades"), h("span", { className: "nav-tab disabled", "aria-disabled": "true", title: "Em construção" }, "Quem somos")),
      h("button", { className: "header-action", onClick: focusSearch }, "Encontrar unidade")
    ),
    h("main", { className: "page" },
      h("div", { className: "page-heading" }, h("div", null, h("p", { className: "eyebrow" }, "Mapa interativo do Brasil"), h("h1", null, "Explore o mapa"), h("p", null, "Encontre serviços de hemoterapia e confira informações publicadas pelas redes.")), h("div", { className: "result-count", "aria-live": "polite" }, ready ? `${visibleCount} ${visibleCount === 1 ? "local no mapa" : "locais no mapa"}` : "Carregando dados…")),
      h("section", { className: "map-shell", "aria-label": "Mapa interativo de serviços de hemoterapia" },
        h("div", { className: "map-canvas", ref: mapNode, "aria-label": "Mapa do Brasil dividido por estados" }),
        h("label", { className: "map-search" }, h("span", { className: "search-icon", "aria-hidden": "true" }, "⌕"), h("input", { id: "map-search-input", type: "search", placeholder: "Busque por cidade ou unidade", value: query, onChange: event => setQuery(event.target.value), autoComplete: "off" }), query && h("button", { className: "search-clear", onClick: () => setQuery(""), "aria-label": "Limpar busca" }, "×")),
        h("aside", { className: "side-panel", "aria-label": "Filtros do mapa" },
          h("div", { className: "panel-title-row" }, h("h2", null, "Filtrar unidades"), h("button", { className: "filter-reset", onClick: clearFilters }, "Limpar filtros")),
          h("label", { className: "filter-field" }, h("span", null, "Estado"), h("select", { value: stateFilter, onChange: event => { const state = states.find(item => item.uf === event.target.value); setStateFilter(event.target.value); setCityFilter(""); if (state) selectState(state.uf, state.nome); else returnToBrazil(); } }, h("option", { value: "" }, "Todos os estados"), states.map(state => h("option", { key: state.id, value: state.uf }, `${state.nome} (${state.uf})`)))),
          h("label", { className: "filter-field" }, h("span", null, "Cidade"), h("select", { value: cityFilter, onChange: event => setCityFilter(event.target.value), disabled: !cities.length }, h("option", { value: "" }, "Todas as cidades"), cities.map(city => h("option", { key: city, value: city }, city)))),
          h("label", { className: "filter-field" }, h("span", null, "Rede / instituição"), h("select", { value: networkFilter, onChange: event => setNetworkFilter(event.target.value) }, h("option", { value: "" }, "Todas as redes"), networks.map(network => h("option", { key: network.id, value: network.id }, network.name)))),
          h("div", { className: "blood-filter" }, h("span", { className: "field-label" }, "Tipo sanguíneo com estoque crítico*"), h("div", { className: "blood-options" }, BLOOD_TYPES.map(type => h("button", { key: type, className: `blood-option${bloodFilter === type ? " selected" : ""}`, onClick: () => setBloodFilter(bloodFilter === type ? "" : type), "aria-pressed": bloodFilter === type }, type)))),
          h("label", { className: "toggle-agencies" }, h("input", { type: "checkbox", checked: includeAgencies, onChange: event => setIncludeAgencies(event.target.checked) }), h("span", null, "Incluir agências transfusionais (cadastros CNES; não confirmam atendimento a doadores)")),
          h("p", { className: "panel-footnote" }, "*Exibe unidades das redes com estoque crítico ou baixo para o tipo escolhido. Estoque é um dado da rede, não de cada unidade. ", h("a", { href: "./dados/README.md" }, "Sobre os dados"))
        ),
        selectedState && h("div", { className: "selected-state-chip" }, `${selectedState.name} · ${selectedState.uf}`, h("button", { onClick: returnToBrazil }, "Voltar ao Brasil")),
        h("div", { className: "map-legend", "aria-label": "Legenda do mapa" }, h("div", { className: "legend-row" }, h("img", { src: "./assets/marcador-legenda.svg", alt: "" }), "Serviço cadastrado no CNES"), h("div", { className: "legend-row" }, h("img", { className: "stock-legend-icon", src: "./assets/logo-hemoatlas.svg", alt: "" }), "Rede publica estoque"), h("div", { className: "legend-row" }, h("span", { className: "legend-state" }), "Estado selecionável"), h("div", { className: "legend-row" }, h("span", { style: { width: 13, height: 13, borderRadius: "50%", background: "#b91c3c", display: "inline-block", border: "2px solid #fff", boxShadow: "0 0 0 1px #d9a0ac" } }), "Grupo de unidades")),
        error && h("div", { className: "map-error", role: "alert" }, h("strong", null, "Não foi possível abrir o mapa"), h("span", null, `${error} Abra a pasta pelo Live Server para carregar os arquivos locais.`))
      ),
      stockCards.length > 0 && h("section", { className: "stock-dashboard", "aria-label": "Painel de estoques por rede" },
        h("div", { className: "stock-dashboard-heading" }, h("img", { src: "./assets/logo-hemoatlas.svg", alt: "" }), h("div", null, h("p", { className: "eyebrow" }, "Dados publicados pelas instituições"), h("h2", null, "Estoques de sangue"), h("p", { className: "stock-dashboard-subtitle" }, "Compare os tipos sanguíneos por rede. Os níveis se referem à rede inteira."))),
        h("div", { className: "stock-dashboard-grid" }, stockCards.map(stock => h(StockSummary, { key: stock.id, stock })))
      ),
      h("div", { className: "data-note" }, h("span", { className: "note-symbol", "aria-hidden": "true" }, "ⓘ"), h("span", null, h("strong", null, "Sobre os locais: "), "os pontos vêm de cadastros CNES classificados como serviços hemoterápicos. O cadastro não confirma que o local recebe doadores; confira a disponibilidade, os horários e as orientações no canal oficial antes de ir."))
    )
  );
}

function StockSummary({ stock }) {
  const criticalCount = BLOOD_TYPES.filter(type => stock.tipos[type] === "critico").length;
  const lowCount = BLOOD_TYPES.filter(type => stock.tipos[type] === "baixo").length;
  const summary = criticalCount ? `${criticalCount} ${criticalCount === 1 ? "tipo crítico" : "tipos críticos"}` : lowCount ? `${lowCount} ${lowCount === 1 ? "tipo baixo" : "tipos baixos"}` : "Sem níveis críticos publicados";
  return h("div", { className: "stock-network" },
    h("div", { className: "stock-head" }, h("h3", null, stock.nome), h("span", { className: "scope-tag" }, "Estoque da rede")),
    h("p", { className: "stock-time" }, `Atualizado ${formatDateTime(stock.atualizadoEm)}`),
    h("p", { className: `stock-summary-line${criticalCount ? " has-critical" : lowCount ? " has-low" : ""}` }, summary),
    h("div", { className: "stock-grid" }, BLOOD_TYPES.map(type => {
      const status = stock.tipos[type] || "nao-informado";
      return h("div", { className: `stock-item ${status}`, key: type }, h("b", null, type), h("span", null, statusName(stock.tipos[type])));
    })),
    h("a", { className: "stock-link", href: stock.fonte, target: "_blank", rel: "noreferrer" }, "Ver fonte oficial ↗")
  );
}

function statusName(status) {
  return ({ critico: "Crítico", baixo: "Baixo", estavel: "Estável" })[status] || "Não informado";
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

async function loadSvgIcon(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`Ícone indisponível: ${path}`);
  const svg = await response.text();
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image(); image.src = url; await image.decode(); return image;
  } finally { URL.revokeObjectURL(url); }
}

function showUnitPopup(feature, map, popupRef) {
  if (!feature) return;
  const unit = feature.properties;
  const warning = unit.collectionConfirmed === true ? "Coleta confirmada pela instituição." : "Cadastro CNES não confirma atendimento a doadores. Confirme diretamente com a instituição antes de ir.";
  const address = [unit.address, unit.district, unit.city, unit.uf, unit.postalCode ? `CEP ${unit.postalCode}` : ""].filter(Boolean).join(" · ");
  const phone = unit.phone ? `<div>Telefone: ${esc(unit.phone)}</div>` : "<div>Telefone não informado no CNES.</div>";
  const stockSummary = unit.stockNetworkId ? `<section class="popup-stock"><div class="popup-stock-head"><strong>Estoque publicado pela rede</strong><span>${esc(unit.stockNetworkName)}</span></div><div class="popup-stock-grid">${BLOOD_TYPES.map(type => { const status = unit.stockTypes?.[type]; return `<div class="popup-stock-item ${esc(status || "nao-informado")}"><b>${esc(type)}</b><span>${esc(statusName(status))}</span></div>`; }).join("")}</div><small>Atualizado ${esc(formatDateTime(unit.stockUpdatedAt))}. A situação é da rede inteira, não desta unidade.</small></section>` : "";
  const html = `<p class="popup-kicker">${esc(CATEGORY_NAMES[unit.category] || "Estabelecimento")}</p><h3 class="popup-title">${esc(unit.name)}</h3><div class="popup-meta"><div>${esc(address)}</div>${phone}<div>CNES ${esc(unit.cnesCode)}</div></div>${stockSummary}<div class="popup-warning">${esc(warning)}</div><div class="popup-links"><a href="${esc(unit.sourceUrl)}" target="_blank" rel="noreferrer">Fonte CNES ↗</a>${unit.stockSource ? `<a href="${esc(unit.stockSource)}" target="_blank" rel="noreferrer">Fonte do estoque ↗</a>` : unit.networkUrl ? `<a href="${esc(unit.networkUrl)}" target="_blank" rel="noreferrer">Site da rede ↗</a>` : ""}</div>`;
  popupRef.current?.remove();
  popupRef.current = new maplibregl.Popup({ closeButton: true, closeOnClick: true, maxWidth: "340px", offset: 14 }).setLngLat(feature.geometry.coordinates).setHTML(html).addTo(map);
}

ReactDOM.createRoot(document.getElementById("app")).render(h(MapApp));
