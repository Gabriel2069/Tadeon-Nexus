// Called by verify-tdv2 with NEXUS_AUDIT_SCOPE=november. REST is intercepted.
export async function verifyNovember({ page, role, geometry, assert, writes, getRow, saved }) {
  const button = name => page.getByRole("button", { name, exact: true });
  const tab = name => page.getByRole("tab", { name, exact: true }).click();
  const close = async () => { await page.keyboard.press("Escape"); await page.locator('[data-slot="dialog-content"]:visible').last().waitFor({state:"hidden"}); };
  await tab("Transformação");
  await button("Comparar com o Caderno de novembro").click();
  const comparison = page.getByRole("dialog", { name: "Comparar com o Caderno de novembro" });
  await comparison.getByRole("slider").focus();
  await page.keyboard.press("End");
  assert((await comparison.innerText()).includes("100 PU"), "Projection reaches Marco 20");
  assert(writes.length === 0, "Projection has no writes");
  await geometry("comparacao");
  await close();
  await tab("Expressão");
  await button("Consultar equipamentos").click();
  const arsenal = page.getByRole("dialog", { name: "Consultar equipamentos" });
  await arsenal.getByRole("searchbox").fill("binoculos");
  assert((await arsenal.getByRole("heading", {name:"Binóculos"}).count()) === 1, "Accent-insensitive catalog search");
  await geometry("arsenal");
  if (role === "jogador") {
    await button("Adicionar à ficha").click();
    await saved(() => getRow().tdv2_data.records.some(r => r.name === "Binóculos" && r.fields["Edição"] === "v1.5"));
  } else {
    if (role === "espectador") assert(await button("Adicionar à ficha").count() === 0, "Readonly catalog");
    await close();
  }
  await button("Modo de jogo").click();
  await page.locator(".tdv-test-entry").scrollIntoViewIfNeeded();
  await geometry("jogo");
  const prepare = button("Preparar teste");
  if (role === "espectador") {
    assert(await prepare.isDisabled() && writes.length === 0, "Spectator consults without committing a test");
    return;
  }
  await button("Híbrido").click();
  await prepare.click();
  const dialog = page.locator(".tdv-roll-dialog");
  assert(await dialog.getByRole("checkbox",{name:"Usar dados físicos"}).isChecked(), "Hybrid starts with physical faces");
  await dialog.getByLabel("Face física de Prumo").fill("5");
  await dialog.getByLabel("Face física de Tento").fill("3");
  await button("Conferir dados físicos").click();
  assert((await dialog.locator(".tdv-result").innerText()).includes("Enlace 8"), "Shared engine reads both physical faces");
  assert(await button("Conferir dados físicos").isDisabled(), "No duplicate physical confirmation");
  await dialog.locator(".tdv-result").scrollIntoViewIfNeeded();
  await geometry("enlace");
  await close();
  await button("Digital").click();
  await prepare.click();
  assert(!(await dialog.getByRole("checkbox",{name:"Usar dados físicos"}).isChecked()), "Digital generates its faces");
  await button("Rolar os dois Fios").click();
  await dialog.locator(".tdv-result").waitFor();
  await close();
  if (role === "mestre") {
    await page.goto(new URL("/master-panel?tab=balance",page.url()).href);
    const trace = page.getByRole("region", {name:"Traçado dos Encontros"});
    await trace.scrollIntoViewIfNeeded();
    assert((await trace.getByRole("status").innerText()).includes("7,76 rodadas"), "Reference rhythm");
    await geometry("tracado");
    await trace.getByLabel("Alvo ao alcance das intervenções").uncheck();
    assert((await trace.innerText()).includes("Sem acesso por dano direto"), "Inaccessible state");
  }
}

export async function verifyNovemberPlay({ page, role, assert, saved, getRow, geometry }) {
  // Validate the four local indices in edit mode before the game/master routes.
  for (const [folio, title, id] of [
    ["Feição", "Âncora", "tdv-ancora"],
    ["Ação", "Alinhavos", "tdv-alinhavos-title"],
    ["Expressão", "Continuidade", "tdv-permanencias"],
    ["Transformação", "Trajetória", "tdv-trajetoria"],
  ]) {
    await page.getByRole("tab", { name: folio, exact: true }).click();
    await page.getByRole("navigation", { name: "Ir para instrumento de " + folio }).getByRole("button", { name: title, exact: true }).click();
    await page.locator("#" + id + ":focus-within").waitFor({ state: "visible" });
  }
  await page.getByRole("tab", { name: "Ação", exact: true }).click();
  if (await page.locator('#tdv-constituicao[data-collapsed="false"]').count()) await page.locator("#tdv-constituicao [data-sheet-fold-trigger]").first().click();
  await page.getByRole("navigation", { name: "Ir para instrumento de Ação" }).getByRole("button", { name: "Alinhavos", exact: true }).click();
  await page.locator("#tdv-alinhavos-title:focus").waitFor({ state: "visible" });
  await page.getByRole("tab", { name: "Expressão", exact: true }).click();
  assert(await page.locator("#sec-inv").evaluate(node => Boolean(node.compareDocumentPosition(document.getElementById("tdv-permanencias")) & Node.DOCUMENT_POSITION_FOLLOWING)), "Continuidade após Armas e Inventário");
  const cart = page.locator("#tdv-composicao");
  const actual = cart.locator("[data-occupied]");
  const planned = cart.locator("[data-planned]");
  const occupiedBeforePreview = Number(await actual.innerText());
  const capacity = await cart.locator(".tdv-compose-weave > i").count();
  const spare = capacity - occupiedBeforePreview;
  const add = label => cart.getByRole("button", {name: "Adicionar " + label, exact: true});
  const remove = label => cart.getByRole("button", {name: "Remover " + label, exact: true});
  if (spare >= 3 && await add("Tração").isEnabled()) {
    await add("Tração").click();
    await add("Repuxo").click();
    assert(Number(await planned.innerText()) === 3, "Carrinho combina Repuxo e Tração");
    assert(await cart.locator('.tdv-compose-weave i[data-intensity="2"]').count() === 2, "Tração ocupa dois espaços");
    await remove("Tração").click();
    assert(Number(await planned.innerText()) === 1, "Remover Tração libera dois espaços");
  }
  for (let step = 0; step < capacity && await add("Repuxo").isEnabled(); step++) await add("Repuxo").click();
  if (Number(await planned.innerText()) > 0) {
    assert(Number(await planned.innerText()) === spare, "Carrinho preenche a capacidade livre");
    assert(await add("Tração").isDisabled() && await add("Estiramento").isDisabled(), "Limite impede outras intensidades");
  }
  assert(Number(await actual.innerText()) === occupiedBeforePreview, "Planejamento não altera a ocupação real");
  const clearCart = cart.getByRole("button", {name:"Limpar combinação"});
  if (await clearCart.isEnabled()) await clearCart.click();
  assert(Number(await planned.innerText()) === 0, "Limpar retorna à ocupação real");
  await geometry("expressao-indice-e-composicao");
  await page.getByRole("tab", { name: "Feição", exact: true }).click();
  const pocket = page.locator(".tdv-pocket-reserves");
  if (await pocket.isVisible()) {
    assert(!(await page.locator(".tdv-cockpit").isVisible()), "Reservas compactas ao abrir a ficha");
    await pocket.click();
    const equilibrium = page.getByRole("button",{name:"Consultar Equilíbrio 0"});
    await equilibrium.waitFor({state:"visible"});
    await equilibrium.click();
    const axisMenu = page.locator(".tdv-domain-popup");
    await axisMenu.waitFor({state:"visible"});
    assert(await axisMenu.locator(".tdv-domain-axis-track > i").count() === 21, "Equilíbrio tem 21 posições axiais");
    assert(await axisMenu.locator(".tdv-domain-marks > i").count() === 9, "Tensão tem um eixo independente");
    await axisMenu.getByRole("heading",{name:"Humano Pleno",exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await axisMenu.waitFor({state:"hidden"});
    await pocket.click();
  }
  const addCondition = page.getByRole("button",{name:"Condição",exact:true});
  if (await addCondition.isVisible() && await addCondition.isEnabled()) {
    const before = getRow().tdv2_data.conditions.length;
    await addCondition.click();
    const editor = page.locator(".tdv-condition-popup");
    await editor.waitFor({state:"visible"});
    await editor.getByRole("button",{name:/^Mental/}).click();
    assert(await editor.locator(".tdv-condition-ladder button").count() === 3, "Três graus ordinários; Extremo exige entrada própria");
    await editor.getByRole("button",{name:/Fissurado/}).click();
    assert(await editor.getByRole("button",{name:/Fissurado/}).getAttribute("aria-pressed") === "true", "Grau e ramo escolhidos");
    await editor.getByRole("button",{name:"Cancelar",exact:true}).click();
    await editor.waitFor({state:"hidden"});
    assert(getRow().tdv2_data.conditions.length === before, "Cancelar não registra condição");
  }
  for (const [label, value] of [["Elemento","O cais"], ["Significado","O lugar de retorno"], ["Alcance","O cais e seus moradores"]]) {
    await page.getByRole("button", { name: "Editar " + label, exact:true }).click();
    const field = page.getByRole("textbox", {name: label, exact:true});
    await field.fill(value);
    await field.blur();
  }
  assert(await page.getByText("Ancorar e abalar Âncora", {exact:true}).count() === 0, "Anchor has no wear");
  assert(await page.locator(".tdv-friction-weave i").count() === 3, "Atrito tem somente três segmentos visuais");
  const frictionBefore = getRow().tdv2_data.face.friction ?? 0;
  await page.getByRole("button",{name:"Ganhar um ponto de Atrito"}).click();
  assert(await page.getByRole("button",{name:"Ganhar um ponto de Atrito"}).isDisabled(), "Um ganho manual de Atrito por cena");
  await page.getByRole("button", { name: "Escolher Incidências" }).click();
  await page.getByRole("dialog").getByLabel("Investigação", {exact:true}).check();
  await page.keyboard.press("Escape");
  await saved(() => getRow().tdv2_data.face.anchor.scope === "O cais e seus moradores" && getRow().tdv2_data.face.friction === frictionBefore + 1 && getRow().tdv2_data.face.incidences.includes("Investigação"));
  await page.locator("#tdv-feicao").scrollIntoViewIfNeeded();
  const bond = page.locator("#tdv-vinculos .tdv-link-folio").first();
  await bond.locator("summary").first().click();
  await bond.getByText("Mobilizar vínculo",{exact:true}).click();
  await bond.getByRole("button",{name:"Cobrar",exact:true}).click();
  await bond.getByRole("group",{name:"Face do dado de Vínculo"}).getByRole("button",{name:"1",exact:true}).click();
  await bond.getByText("+1 ao teste · perda de um grau",{exact:true}).waitFor();
  await bond.getByRole("button",{name:"Aplicar perda de um grau"}).click();
  await saved(() => getRow().tdv2_data.face.links[0].grade === 0);
  await bond.locator("summary").first().click();
  await page.locator("#tdv-feicao").scrollIntoViewIfNeeded();
  await geometry("feicao-caderno");
  await page.getByRole("tab", {name:"Ação",exact:true}).click();
  await page.getByRole("navigation",{name:"Ir para instrumento de Ação"}).getByRole("button",{name:"Proteção",exact:true}).click();
  await page.locator("#tdv-protecao h2:focus").waitFor({state:"visible"});
  await geometry("acao-caderno");
  await page.getByRole("button",{name:"Proteção e cobertura",exact:true}).click();
  const guard = page.getByRole("dialog",{name:"Proteção e cobertura",exact:true});
  await guard.locator(".tdv-guard-options button").nth(2).click();
  assert(await guard.locator(".tdv-guard-options button").nth(2).getAttribute("aria-pressed") === "true", "Proteção dominante selecionável");
  await geometry("protecao-cobertura");
  await page.keyboard.press("Escape");
  await guard.waitFor({state:"hidden"});
  await page.getByRole("button",{name:"Recuperação e efeitos",exact:true}).click();
  const recovery = page.getByRole("dialog",{name:"Recuperação e efeitos",exact:true});
  await recovery.getByRole("group",{name:"Abrigo · PE",exact:true}).getByRole("button",{name:"+2",exact:true}).click();
  assert(await recovery.getByRole("group",{name:"Abrigo · PE",exact:true}).getByRole("button",{name:"+2",exact:true}).getAttribute("aria-pressed") === "true", "Frente de recuperação selecionável");
  assert(await recovery.locator(".tdv-recovery-reserves > div").count() === 3,"Prévia das três reservas");
  await geometry("recuperacao-frentes");
  await page.keyboard.press("Escape");
  await recovery.waitFor({state:"hidden"});
  await page.getByRole("tab", { name: "Expressão", exact: true }).click();
  await page.getByRole("heading", {name:"Composição de Nexo"}).waitFor();
  const composition = page.locator("#tdv-composicao");
  const current = composition.locator("[data-occupied]");
  const occupiedBeforeTraction = await current.innerText();
  const traction = composition.getByRole("button",{name:"Adicionar Tração",exact:true});
  if (await traction.isEnabled()) {
    await traction.click();
    assert(await composition.locator("[data-planned]").innerText() === "2", "Tração acrescenta dois espaços");
  }
  assert(await current.innerText()===occupiedBeforeTraction,"Prévia de Tração não altera ocupação");
  await geometry("expressao-caderno");
  assert(await page.locator("#tdv-arvores:visible").count() === 0, "Árvore fora de Expressão");
  await page.getByRole("tab",{name:"Transformação",exact:true}).click();
  if (role === "mestre") {
    assert(await page.getByRole("button",{name:"Investir PU",exact:true}).evaluate(node => {
      const buttons = Array.from(document.querySelectorAll(".tdv-development-commands button"));
      const correction = buttons.find(b => b.textContent.trim() === "Correções e permissões");
      return correction && Boolean(node.compareDocumentPosition(correction) & Node.DOCUMENT_POSITION_FOLLOWING);
    }), "Investir PU precede Correções");
  }
  await page.getByRole("button",{name:"Consultar Marco 12",exact:true}).click();
  await page.getByRole("button",{name:"Rastro da Falha",exact:true}).click();
  assert(await page.getByRole("button",{name:"Comprar · 3 PU",exact:true}).isDisabled(), "A projeção permite consultar, mas não comprar níveis futuros");
  assert(await page.locator(".tdv-acquisition").innerText().then(text => text.includes("Disponível no Marco 4")), "O bloqueio do Marco real permanece explícito");
  assert(await page.locator(".tdv-tree-column").count() === 3, "Três profundidades visíveis na árvore original");
  await page.getByRole("button",{name:"Linha de Cedência",exact:true}).click();
  await page.getByRole("button",{name:"Comprar · 2 PU",exact:true}).click();
  await saved(() => getRow().tdv2_data.investments.some(i => i.target === "Linha de Cedência") && getRow().tdv2_data.records.some(r => r.id === "atlas:01.01"));
  await page.getByRole("button",{name:"Ver na ficha de Lavores",exact:false}).click();
  await page.getByRole("button",{name:"Usar Linha de Cedência",exact:true}).waitFor();
  await page.reload();
  await page.getByRole("tab",{name:"Transformação",exact:true}).click();
  await page.getByRole("button",{name:"Ver na ficha de Lavores",exact:false}).waitFor();

  if (role === "mestre") {
    for (let i=1;i<=4;i++) {
      await page.getByRole("button",{name:/^Conceder Marco/}).click();
      const celebration = page.getByRole("dialog",{name:"Marco alcançado"});
      await celebration.getByText("Marco " + i,{exact:true}).waitFor();
      await celebration.getByRole("button",{name:"Continuar trajetória"}).click();
    }
    await page.getByRole("button",{name:"Rastro da Falha",exact:true}).click();
    await page.getByRole("button",{name:"Comprar · 3 PU",exact:true}).click();
    await saved(() => getRow().tdv2_data.investments.some(i => i.target === "Rastro da Falha"));
    await page.getByRole("button",{name:"Queda Mestra",exact:true}).click();
    assert(await page.getByRole("button",{name:"Comprar · 4 PU",exact:true}).isDisabled(), "Culminância consultável, mas bloqueada no Marco 4");
    assert(await page.locator(".tdv-acquisition").innerText().then(text => text.includes("Disponível no Marco 12")), "Culminância exige Marco 12");
  }
  await page.getByRole("button",{name:"Compasso",exact:true}).click();
  await page.getByRole("button",{name:"Primeiro Sinal",exact:true}).click();
  await page.getByRole("heading",{name:"Primeiro Sinal",exact:true}).waitFor();
  await page.locator("#tdv-arvores").scrollIntoViewIfNeeded();
  for (const tree of await page.locator(".tdv-tree-index button").all()) {
    await tree.click();
    const invalid = await page.locator(".tdv-tree-loom").evaluate(loom => {
      const frame = loom.getBoundingClientRect();
      const nodes = [...loom.querySelectorAll("button")];
      const boxes = nodes.map(button => button.getBoundingClientRect());
      return nodes.filter((_, i) => {
        const r = boxes[i];
        return r.left < frame.left - 1 || r.right > frame.right + 1 ||
          r.top < frame.top - 1 || r.bottom > frame.bottom + 1 ||
          boxes.some((b, j) => i !== j && r.left < b.right && r.right > b.left && r.top < b.bottom && r.bottom > b.top);
      }).map(button => button.textContent);
    });
    assert(!invalid.length, "Nós sobrepostos ou fora da árvore: " + invalid.join(", "));
  }
  await geometry("arvores-transformacao");
  await page.getByRole("tab", { name: "Transformação", exact: true }).click();
  await page.getByRole("button",{name:"Explorar os próximos Marcos"}).click();
  const projection = page.getByRole("dialog",{name:"Explorar os próximos Marcos"});
  assert(await projection.evaluate(node => getComputedStyle(node).getPropertyValue("--dialog-ink").trim()) === "226 191 126", "Pigmento da projeção");
  assert(await projection.locator("tbody tr").evaluateAll(rows => rows.map(row => getComputedStyle(row).getPropertyValue("--reserve-tone").trim()).join(";")) === "255 91 116;179 139 255;91 239 147", "Paleta original das três reservas na projeção");
  await projection.getByRole("button",{name:"Projetar até o Patamar 2, Marco 8"}).click();
  assert(await projection.getByRole("slider").inputValue() === "8", "Patamar projeta o Marco correspondente");
  await projection.getByRole("slider").focus();
  await page.keyboard.press("End");
  assert((await projection.innerText()).includes("100 PU"), "Projeção inclui o Marco final");
  await geometry("transformacao-caderno");
  await page.keyboard.press("Escape");
  assert((await page.locator(".tdv-development-instrument").innerText()).includes("10 PU na criação"), "Dated development");
  await page.getByRole("button", { name: "Modo de jogo", exact: true }).click();
  await page.getByRole("button", { name: "Híbrido", exact: true }).click();
  await page.getByRole("button", { name: "Preparar teste", exact: true }).click();
  const dialog = page.locator(".tdv-roll-dialog");
  await dialog.getByLabel("Registrar a próxima rolagem").check();
  await dialog.getByLabel("Intenção", { exact: true }).fill("Ler o selo");
  await dialog.getByLabel("Abordagem", { exact: true }).fill("Examinar a inscrição");
  await dialog.getByLabel("Existe risco ou oposição relevante").check();
  await dialog.getByText("Proveito, Desproveito e Forçar", { exact: true }).click();
  await dialog.getByRole("group",{name:"Forçar um Fio"}).getByRole("radio",{name:"Prumo",exact:true}).check();
  await dialog.getByLabel("DT ou Defesa", { exact: true }).fill("8");
  await dialog.getByRole("button",{name:"Face 5 de Prumo",exact:true}).click();
  await dialog.getByRole("button",{name:"Face 3 de Tento",exact:true}).click();
  await dialog.getByRole("group",{name:"Atrito no Enlace"}).getByRole("button",{name:"+2",exact:true}).click();
  await dialog.getByRole("button", { name: "Conferir dados físicos · 1 PE · +2 no Enlace" }).click();
  await dialog.getByText(/Enlace 10 \/ DT 8/).waitFor();
  await geometry("enlace-novembro");
  await page.keyboard.press("Escape");
  await saved(() => getRow().tdv2_data.resources.pe === 9 && getRow().tdv2_data.face.friction === 0 && getRow().tdv2_data.scene.tests.length === 1);
  await page.reload();
  await page.locator(".tdv-character-name").waitFor();
  if (!(await page.locator(".tdv-game-panel").count())) await page.getByRole("button", { name: "Modo de jogo", exact: true }).click();
  await page.getByText(/Último registro · Nexo 5 · Investigação 3/).waitFor();
  const station = page.getByRole("region", { name: "Painel de jogo" });
  await station.locator(".tdv-game-presence").waitFor();
  if (await station.locator(".tdv-game-matrices .tdv-competency").count() !== 4 ||
      await station.locator(".tdv-game-skills .tdv-competency").count() !== 21) {
    throw Error("A estação não reuniu todas as quatro Matrizes e 21 Alinhavos por padrão.");
  }
  await station.getByLabel("Buscar Alinhavo no modo de jogo").fill("Investigação");
  if (await station.locator(".tdv-game-skills .tdv-competency").count() !== 1) throw Error("Busca da estação incorreta.");
  await station.getByLabel("Buscar Alinhavo no modo de jogo").clear();
  await station.getByRole("button", { name: "Consultar Âncora", exact: true }).click();
  await page.getByRole("dialog", { name: "Instrumentos da personagem" }).waitFor();
  await page.keyboard.press("Escape");
  await geometry("estacao-jogo-integral");
  if (role === "mestre") {
    await page.goto(new URL("/master-panel?edition=tdv2", page.url()).href);
    await page.getByText("Adicionar personagens TdV II", { exact: true }).click();
    await page.getByText("9 PE · Ler o selo", { exact: true }).scrollIntoViewIfNeeded();
    await geometry("leitura-mestre-novembro");
    const phaseTrack = page.getByRole("list", { name: "Etapas da rodada" });
    if (await phaseTrack.locator("li").count() !== 4) throw Error("A linha da rodada deve mostrar quatro etapas reais.");
    await page.getByRole("button", { name: "Nova frente de Pressão", exact: true }).click();
    const front = page.locator(".tdv-master-pressure-front").last();
    await front.getByLabel("Nome da frente", { exact: true }).fill("Frente de prova visual");
    if (await front.locator('[data-filled="true"]').count() !== 0) throw Error("Uma nova frente começa sem Pressão.");
    await page.getByLabel("Acontecimento ou intervenção que altera a Pressão").fill("Acontecimento de prova da interface");
    await front.getByRole("button", { name: "Aumentar Pressão", exact: true }).click();
    if (await front.locator('.tdv-master-pressure-track [data-filled="true"]').count() !== 1 ||
        await front.getByLabel("Pressão de Frente de prova visual").innerText() !== "1 / 4") {
      throw Error("A leitura visual de Pressão deve acompanhar o contador real.");
    }
    await front.getByRole("button", { name: "Reduzir Pressão", exact: true }).click();
    if (await front.locator('.tdv-master-pressure-track [data-filled="true"]').count() !== 0) throw Error("A redução deve apagar o segmento.");
    await front.getByRole("button", { name: "Encerrar frente", exact: true }).click();
  }
}

