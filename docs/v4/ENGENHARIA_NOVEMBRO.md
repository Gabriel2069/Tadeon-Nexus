# Tadeon Nexus · Primeiro lote de Engenharia

Base de trabalho em 24/11/2026 · `587d248a4095f559521b92e092b179d15560fb17` · Plano TN-ENG-20261123-v2.0.

| Superfície | Comportamento implementado |
| --- | --- |
| Ficha, guia Transformação | Comparação com as reservas e os créditos de novembro a partir do Marco da personagem. O cálculo mantém os graus, reforços e modificadores da ficha. Os valores atuais continuam ligados à edição salva. |
| Expressão e inventário | Busca por nome ou propriedade no Arsenal v0.9, 30 armas e 30 equipamentos. A inclusão guarda uma cópia com identificador, edição e propriedades do registro. O espectador tem acesso à consulta. |
| Jogo | Atalho para o teste com Prumo e Tento, entrada de faces físicas e rolagem digital. A leitura recente identifica os Fios e a origem dos dados. Ficha e Jogo usam a mesma função de custo e os mesmos limites de progressão. |
| Mestre, Traçado dos Encontros | Estima rodadas de dano direto a partir de Guarda, PP, oportunidades, dados e redução. Permite registrar a hipótese nas notas. Seis ataques de 2d8 com d12 e d12 contra Guarda 13 e 227 PP dão 29,25 PP esperados por rodada e uma razão de 7,76 rodadas. |
| Mestre, rascunho da campanha | Cada gravação envia os campos editados e exige a versão lida. Se outra janela salvar primeiro, o painel conserva o rascunho e exibe o conflito. Trocas de edição passam pela proteção de saída. Uma resposta atrasada perde efeito quando outro rascunho é carregado. |

## Reprodução

- Rodar `npm run check` e `npm audit --audit-level=high`.
- Rodar `node scripts/verify-tdv2-postgres.mjs` com PGlite fornecido por `NEXUS_PGLITE_MODULE`. O roteiro inclui duas edições baseadas no mesmo instante de leitura, a preservação do estado TdV e uma tentativa de gravação com papel de jogador.
- Com Chromium e Playwright configurados, rodar `node scripts/verify-tdv2.mjs` com `NEXUS_AUDIT_SCOPE=november` e viewports `[[320,720],[390,844],[820,1180],[1440,900]]` em `NEXUS_AUDIT_VIEWPORTS`. O cenário usa uma personagem sintética.
- Rodar `node scripts/verify-master-workspace.mjs` com `NEXUS_AUDIT_WIDTHS=[1440,320]`. Duas páginas editam o mesmo registro em uma API de teste. O roteiro confere o texto de ambas após a disputa.

## Ficha jogável no ambiente de ensaio

A criação pelo painel de jogador ou de mestre utiliza a revisão TDV-2026-11-23. A personagem recebe 10 PU na criação, seguido de 4 PU por Marco e 2 adicionais a cada novo Patamar. A Ficha mantém a edição de origem ao salvar. O Jogo usa o mesmo motor para Enlace físico e digital. O painel privado do Mestre lê o último teste e o saldo de PE da personagem.

O roteiro de PostgreSQL aplica a migração versionada 20261203105225_tdv_november_revision no banco de teste. Compara o conteúdo, a data de atualização e o resultado da validação das fichas históricas antes e depois da migração. Confere o registro do resultado, a cobrança de 1 PE, a recusa da repetição com versão desatualizada e a leitura conforme o papel. O roteiro de navegador usa NEXUS_AUDIT_SCOPE=november-play para jogar, salvar, recarregar e conferir a leitura do Mestre. A criação de produção continua na Fundação VIII.

A migração 20261203105225 foi aplicada e verificada no banco de produção em 03/12/2026. A criação pública pela interface continua na Fundação VIII e tem ativação própria. Desvio com dois Prumos, Arremate com Corte e rodada por etapas continuam pendentes. Os resultados de navegador usam serviços simulados. O playtest em mesa e a inspeção em dispositivos físicos têm verificações próprias.

## Leituras avulsas da revisão de novembro

A Ficha oferece Desvio com dois Prumos, tolerância declarada e alocação sequencial dos d4. Arremate compara um único Dado de Corte com as faces originais e conserva igualdade. Um Corte em Desvio precede as correções. Este instrumento digital utiliza os graus da ficha e apresenta a leitura na sessão aberta. Registro na cena, custos e modificadores temporários seguem pendentes para esses procedimentos. Referência do lote: NEX-047, Caderno do Motor de novembro.

## Registro na cena

O Caderno de Regras consolidado em 30/11/2026 orienta a implementação de NEX-047 e NEX-049. Fonte consultada em 02/12/2026: https://docs.google.com/document/d/1JE6QI7h9gJ7V7nh54byYTyDOriatkGNve0cxRqi0wGE/edit. O custo declarado e a leitura concluída compartilham o identificador do acontecimento. O painel privado do Mestre recupera as faces, correções, resultado e custos da cena. O botão de registro está disponível na ficha de novembro e os procedimentos com resolução própria conservam o fluxo anterior.

## Rodada por etapas no Mestre

NEX-049 · Caderno consolidado III.3. O Mestre pode abrir a próxima rodada por etapas. A condução anterior continua disponível nas cenas sem etapa. Abertura conserva a declaração e a escolha individual. Suporte e Intervenção liberam os Impulsos apenas na etapa escolhida. Fechamento expira o saldo. A próxima Abertura renova a economia respeitando Sucumbindo. Respostas dependem de gatilho adjudicado pelo Mestre. Pressão, Urgência e durações dependem da ficção. Declarações permanecem no estado privado de condução.

## Ficha · composição do Caderno

NEX-046 e NEX-047. Feição reúne identidade, princípios e a Marca. A edição consolidada registra quatro Incidências distintas, saldo manual de Atrito e Avesso. Anotações históricas da Marca continuam legíveis. Ação explicita base, Matriz e bônus de Patamar nas Defesas. Expressão apresenta capacidade permanente de Composição e organiza os contratos de Lavor, Trama e Fragmento em blocos de consulta e de inscrição (Caderno VI.9). Transformação mostra os seis Patamares e o crédito do próximo Marco. A criação pública utiliza o Caderno consolidado. A Âncora registra Elemento, Significado e Alcance. Cada Vínculo mostra grau e dado, com uso e desgaste conforme I.9.4. Os campos de outras edições continuam no registro de origem.

NEX-046 · Ao abrir o endereço habitual, personagens de edições anteriores usam o Caderno. A migração arquiva a linha integral, mantém o identificador e os Marcos e testa a distribuição e cada investimento contra o validador. O que exige redistribuição volta para revisão. Dono e mestre podem baixar a cópia integral em Registros históricos.
