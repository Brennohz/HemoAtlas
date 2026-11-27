# Dados usados no mapa

## Malha estadual

- `estados.geojson` contém a malha oficial de UFs do IBGE, em GeoJSON simplificado.
- `estados.json` liga o código da malha à sigla, ao nome e à região da UF.
- API de origem: `https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application%2Fvnd.geo%2Bjson&qualidade=minima&intrarregiao=UF`.
- A malha foi consultada em 16/11/2026.

## Estabelecimentos

- `unidades.json` foi gerado do arquivo público **CNES Estabelecimentos** do Ministério da Saúde.
- A carga consultada foi atualizada em 14/11/2026.
- Foram selecionados cadastros CNES de tipo 69 (Centro de Atenção Hemoterápica e/ou Hematológica) com coordenadas válidas no Brasil: 745 registros de tipo 69 em todos os 27 estados. Um cadastro oficial adicional da Fundação Pró-Sangue (CNES 2088789, tipo 39) foi incluído a partir da lista do Ministério da Saúde e do CNES. Total no mapa: 746 cadastros.
- O arquivo mantém código CNES, nome, endereço, município do IBGE, telefone, coordenadas e origem.
- A classificação do CNES não confirma, por si só, que o estabelecimento recebe doadores. Registros identificados como agência transfusional ficam separados no campo `category` e são ocultados do mapa por padrão. O campo `collectionConfirmed` só é verdadeiro quando há confirmação complementar; os demais cadastros não são tratados como confirmação negativa ou positiva e exibem aviso ao usuário. Outros estabelecimentos também exibem um aviso para confirmar a coleta no canal oficial.
- Para complementar a identificação de hemocentros de referência, consulte a lista do Ministério da Saúde indicada no [README do projeto](../../README.md#fontes).

## Estoques

- `estoques.json` é um retrato das publicações consultadas em 16/11/2026: Fundação Pró-Sangue e Hemoba.
- O campo `escopo: rede` indica que a informação é da rede, não de cada unidade marcada no mapa.
- `pontoMapaId` liga cada rede ao seu hemocentro de referência no mapa. A gota marca o local associado à publicação; os níveis apresentados continuam sendo da rede inteira. Na Hemoba, é o Hemocentro Coordenador em Salvador; na Pró-Sangue, o Hemocentro de São Paulo.
- A Hemominas publicava uma atualização de 24/09/2026 na consulta feita para esta implementação; esse retrato não foi incluído por estar desatualizado. A página da HEMOSC consultada não apresentou uma data legível para o estoque, então não foi convertida em situação atual.
- Os estoques são estáticos neste protótipo e não se atualizam automaticamente. A tela mostra a data/hora publicada pela instituição.

## Referências oficiais

- IBGE, API de Malhas: https://servicodados.ibge.gov.br/api/docs/malhas?versao=3
- CNES Estabelecimentos, Dados Abertos SUS: https://dadosabertos.saude.gov.br/dataset/cnes-cadastro-nacional-de-estabelecimentos-de-saude
- Ministério da Saúde, Lista de Hemocentros: https://www.gov.br/saude/pt-br/composicao/saes/doacao-de-sangue/arquivos/lista-de-hemocentros.pdf
- Fundação Pró-Sangue: https://prosangue.sp.gov.br/reqestoque/posicao_estoque.php
- Hemoba: https://www.ba.gov.br/hemoba/
- Hemominas: https://hemominas.mg.gov.br/
- HEMOSC: https://www.hemosc.org.br/index.php
