import { installDesignFonts } from "./design-font-fixtures.mjs";
/** NEX-008/020 browser fixtures. No credentials or live backend writes.
 * Uses the same externally supplied Playwright/Chromium as the header audit.
 * Run after `npm run check`; artifacts stay outside the repository by default.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { resolve } from "node:path";
const { chromium } = await import(process.env.NEXUS_BROWSER_MODULE || "playwright-core");
const root = resolve(process.env.NEXUS_AUDIT_OUTPUT || "/tmp/nexus-master-workspace");
const port = Number(process.env.NEXUS_AUDIT_PORT || 6134);
mkdirSync(root, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.NEXUS_CHROMIUM_PATH,
  args: JSON.parse(process.env.NEXUS_CHROMIUM_ARGS || "[]"),
});
const server = spawn(
  "npm",
  ["run", "dev", "--", "--host", "127.0.0.1", "--strictPort", "--port", String(port)],
  { detached: true, stdio: ["ignore", "pipe", "pipe"] },
);
let serverLog = "";
const captureServerLog = (chunk) => {
  serverLog = (serverLog + chunk.toString()).slice(-8000);
};
server.stdout.on("data", captureServerLog);
server.stderr.on("data", captureServerLog);
const userId = "00000000-0000-4000-8000-000000000001";
const user = {
  id: userId,
  aud: "authenticated",
  role: "authenticated",
  email: "fixture@nexus.test",
  app_metadata: { provider: "email", providers: ["email"] },
  user_metadata: {},
  created_at: "2026-01-01T00:00:00Z",
};
const token = [
  { alg: "HS256", typ: "JWT" },
  { sub: userId, aud: "authenticated", role: "authenticated", exp: 2000000000 },
  "fixture",
]
  .map((x) => (typeof x === "string" ? x : Buffer.from(JSON.stringify(x)).toString("base64url")))
  .join(".");
const sheets = Array.from({ length: 14 }, (_, i) => ({
  id: `00000000-0000-4000-8000-${String(i + 10).padStart(12, "0")}`,
  owner_id: userId,
  name:
    i === 0
      ? "A guardiã dos vestígios que permaneceram além do último limiar"
      : `Personagem de exemplo ${i + 1}`,
  occupation: "Leitora de vestígios",
  exposure: i * 5,
  equilibrium: i - 3,
  stats: { pv_current: 12 + i, ps_current: 8, pe_current: 6, pa_current: 2 },
}));
const results = [];
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};

const settings = {
  updated_at: "2026-11-01T00:00:00Z",
  id: "00000000-0000-4000-8000-000000000099",
  key: "global",
  campaign_id: "00000000-0000-4000-8000-000000000095",
  campaign_title: "O arquivo dos fios esquecidos",
  campaign_phase: "Localizar a Âncora antes do próximo limiar",
  scenes_detailed: [
    {
      id: "scene-a",
      title: "O salão onde os vestígios se encontram além das portas do arquivo",
      status: "Em curso",
    },
    { id: "scene-b", title: "A última passagem", status: "Planejada" },
  ],
  master_npcs: [{ id: "npc-a", name: "A guardiã", state: "Pleno" }],
  investigation_clues: [
    { id: "clue-a", title: "O fio de marfim", guaranteed: true, discovered: false },
  ],
  tdv2_state: {
    version: 2, title: "Cena de prova", objective: "", oppositionGoal: "", endCondition: "", position: "", urgency: "", rest: "", round: 1,
    pressures: [], participants: [], opposition: [], investigation: { question: "", hypothesis: "", contradiction: "", intervention: "", clues: [] }, seals: [], notes: "",
    operations: ["Ocultação", "Infiltração"].map((branch, index) => ({ id: "operation-" + index, kind: "Malha", name: branch + " de prova", objective: "", dt: 12, pressureId: "", malha: { branch, fields: {} }, stages: [{ id: "stage-" + index, name: "Acesso", done: false, evidence: "" }], history: [] })),
  },
  threats: [{ id: "threat-a", name: "Ameaça de prova", magnitude: 1, tdv2: { kind: "Ameaça", magnitude: 2, fields: { "Intenção": "Impedir passagem" } } }],
  folds: [],
  interludes: [],
};
try {
  const deadline = Date.now() + 120000;
  while (true) {
    if (server.exitCode !== null) throw new Error(`Vite exited ${server.exitCode}: ${serverLog}`);
    try {
      const response = await fetch(`http://127.0.0.1:${port}`, {
        signal: AbortSignal.timeout(2000),
      });
      if (response.ok) break;
    } catch {
      /* HTTP readiness, not a terminal message. */
    }
    if (Date.now() > deadline) throw new Error(`Vite HTTP readiness timeout: ${serverLog}`);
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  for (const width of JSON.parse(process.env.NEXUS_AUDIT_WIDTHS || "[320,390,820,1440]")) {
    const context = await browser.newContext({
      viewport: { width, height: 1000 },
      hasTouch: width < 768,
      reducedMotion: "reduce",
    });
    const page = await context.newPage();
    page.setDefaultTimeout(45000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    let writes = [];
    const stored = structuredClone(settings);
    let failSave = false;
    let failLoad = false;
    let holdSave = null;
    await context.addInitScript(
      ({ user, token }) =>
        localStorage.setItem(
          "sb-nkxpstyfrzufsnowjrdi-auth-token",
          JSON.stringify({
            access_token: token,
            refresh_token: "fixture",
            token_type: "bearer",
            expires_in: 86400,
            expires_at: 2000000000,
            user,
          }),
        ),
      { user, token },
    );
    await context.route("**/*.supabase.co/**", async (r) => {
      const req = r.request(),
        url = new URL(req.url());
      let body = [];
      if (req.method() === "POST" && url.pathname.includes("/app_error_logs")) {
        await r.fulfill({ status: 201, contentType: "application/json", body: "{}" });
        return;
      }
      if (req.method() === "PATCH" && url.pathname.includes("/game_settings")) {
        const change = req.postDataJSON();
        assert(!("updated_at" in change) && !("tdv2_state" in change), "Protected fields excluded");
        assert(url.searchParams.get("id") === "eq." + stored.id, "Scoped master record");
        writes.push(change);
        if (holdSave) await holdSave;
        const matches = url.searchParams.get("updated_at") === "eq." + stored.updated_at;
        if (!failSave && matches) {
          Object.assign(stored, change);
          stored.updated_at = new Date(Date.parse(stored.updated_at) + 1000).toISOString();
        }
        await r.fulfill({
          status: failSave ? 503 : 200,
          contentType: "application/json",
          body: failSave
            ? JSON.stringify({ message: "Fixture unavailable" })
            : JSON.stringify(matches ? { id: stored.id, updated_at: stored.updated_at } : null),
        });
        return;
      }
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method()) &&
        !url.pathname.endsWith("/rpc/project_heartbeat")
      ) {
        await r.fulfill({ status: 500, body: "Unexpected fixture mutation" });
        errors.push("Unexpected write: " + url.pathname);
        return;
      }
      if (url.pathname.endsWith("/user")) body = user;
      else if (url.pathname.includes("/profiles"))
        body = [{ id: userId, email: user.email, full_name: "Tadeu de exemplo" }];
      else if (url.pathname.includes("/user_roles")) body = [{ user_id: userId, role: "mestre" }];
      else if (url.pathname.includes("/feature_flags"))
        body = [{ key: "nexus_knowledge_enabled", enabled: true }, { key: "nexus_assets_v2_enabled", enabled: true }];
      else if (url.pathname.endsWith("/campaigns"))
        body = [{ id: stored.campaign_id, workspace_id: "00000000-0000-4000-8000-000000000096" }];
      else if (url.pathname.endsWith("/assets"))
        body = [{ id: "00000000-0000-4000-8000-000000000097", workspace_id: "00000000-0000-4000-8000-000000000096", campaign_id: stored.campaign_id, display_name: "Mapa de prova.pdf", original_name: "Mapa de prova.pdf", provider: "supabase", mime_type: "application/pdf", extension: "pdf", size_bytes: 2048, bucket: "nexus-assets", object_key: "fixture/mapa.pdf", visibility: "private", status: "ready", created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z", deleted_at: null }];
      else if (url.pathname.endsWith("/asset_workspace_quotas"))
        body = [{ provider: "supabase", max_total_bytes: 1048576, max_file_size_bytes: 1048576 }];
      else if (url.pathname.includes("/character_sheets"))
        body = [
          ...sheets,
          {
            ...sheets[0],
            id: "00000000-0000-4000-8000-000000000088",
            name: "Ficha TdV II fora do arquivo anterior",
            rules_version: 2,
          },
        ];
      else if (url.pathname.includes("/game_settings")) {
        if (failLoad) {
          await r.fulfill({
            status: 503,
            contentType: "application/json",
            body: JSON.stringify({ message: "Fixture load unavailable" }),
          });
          return;
        }
        body = [stored];
      } else if (url.pathname.includes("project_heartbeat")) body = "2026-10-15T00:00:00Z";
      if (Array.isArray(body) && req.headers().accept?.includes("vnd.pgrst.object"))
        body = body[0] || null;
      await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    });
    await installDesignFonts(page);
    const geometry = async (label, capture = true) => {
      const result = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > innerWidth,
        h1: document.querySelectorAll("h1").length,
        boundary: document.body.textContent.includes("Something went wrong"),
      }));
      assert(
        !result.overflow && result.h1 === 1 && !result.boundary,
        `${label}/${width}: ${JSON.stringify(result)}`,
      );
      assert(!errors.length, errors.join("\n"));
      if (capture)
        await page.screenshot({
          path: `${root}/${label}-${width}.png`,
          fullPage: label === "master-overview",
        });
      results.push({ width, label, captured: capture, ...result });
      writeFileSync(`${root}/results.json`, JSON.stringify(results, null, 2));
      console.log(`${width}: ${label}`);
    };
    const icons = async (container, label) => {
      for (const path of ["/master-panel", "/nexus-tools"]) {
        const el = container.locator(`a.tadeon-nav-item[href="${path}"] .tadeon-nav-item__icon`);
        const result = await el.evaluate((e) => {
          const svg = e.querySelector("svg"),
            s = getComputedStyle(svg),
            p = getComputedStyle(e, "::before"),
            r = svg.getBoundingClientRect(),
            canvas = document.createElement("canvas");
          canvas.width = canvas.height = 1;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = s.color;
          ctx.fillRect(0, 0, 1, 1);
          const rgb = [...ctx.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => {
            v /= 255;
            return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
          });
          const luminance = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
          return {
            color: s.color,
            luminance,
            display: s.display,
            visibility: s.visibility,
            opacity: s.opacity,
            width: r.width,
            height: r.height,
            pseudo: p.content,
            mask: p.maskImage,
            viewBox: svg.getAttribute("viewBox"),
          };
        });
        assert(
          result.display !== "none" &&
            result.visibility === "visible" &&
            Number(result.opacity) > 0 &&
            result.width >= 16 &&
            result.height >= 16 &&
            result.luminance > 0.18 &&
            ["none", "normal"].includes(result.pseudo),
          `${label}/${width}${path}: ${JSON.stringify(result)}`,
        );
      }
    };
    await page.goto(`http://127.0.0.1:${port}/master-panel?edition=legacy`, {
      waitUntil: "domcontentloaded",
    });
    await page
      .getByRole("heading", { name: "Painel do Mestre", exact: true, level: 1 })
      .waitFor({ timeout: 180000 });
    await page.getByLabel("Campanha", { exact: true }).waitFor();
    assert(
      (await page.getByText("Ficha TdV II fora do arquivo anterior", { exact: true }).count()) ===
        0,
      "Legacy workspace mixed a TdV II character into old mechanics",
    );
    if (width < 768) {
      await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
      const drawer = page.getByRole("dialog", { name: "Navegação principal", exact: true });
      await drawer.waitFor();
      await icons(drawer, "drawer");
      await page.screenshot({ path: `${root}/icons-${width}.png` });
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
    } else {
      const sidebar = page.locator("#tadeon-desktop-sidebar");
      await icons(sidebar, "expanded");
      await page.getByRole("button", { name: "Recolher menu", exact: true }).click();
      await page.waitForTimeout(300);
      await icons(sidebar, "collapsed");
      await page.screenshot({ path: `${root}/icons-${width}.png` });
      await page.getByRole("button", { name: "Expandir menu", exact: true }).click();
      await page.waitForTimeout(350);
    }
    if (width < 768) {
      const dock = await page
        .locator('.tadeon-mobile-dock__item[href="/master-panel"] > svg')
        .evaluate((e) => ({
          display: getComputedStyle(e).display,
          visibility: getComputedStyle(e).visibility,
          width: e.getBoundingClientRect().width,
        }));
      assert(
        dock.display !== "none" && dock.visibility === "visible" && dock.width >= 20,
        "Dock uses the real Master SVG",
      );
    }
    await geometry("master-overview");
    if (process.env.NEXUS_AUDIT_SCOPE === "preview") {
      await page.goto(`http://127.0.0.1:${port}/nexus-tools`);
      await page
        .getByRole("heading", { name: "Backup e diagnóstico", exact: true, level: 1 })
        .waitFor();
      if (width < 768) {
        await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
        const drawer = page.getByRole("dialog", { name: "Navegação principal", exact: true });
        await drawer.waitFor();
        await icons(drawer, "backup-active");
        await page.keyboard.press("Escape");
        await drawer.waitFor({ state: "hidden" });
      } else {
        const sidebar = page.locator("#tadeon-desktop-sidebar");
        await icons(sidebar, "backup-active-expanded");
        await page.getByRole("button", { name: "Recolher menu", exact: true }).click();
        await page.waitForTimeout(300);
        await icons(sidebar, "backup-active-collapsed");
        await page.getByRole("button", { name: "Expandir menu", exact: true }).click();
        await page.waitForTimeout(300);
      }
      await geometry("icons-backup-active");
      await context.close();
      continue;
    }
    const area = async (tab) => {
      if (tab === "assets") await page.locator('[data-master-tab="assets"]').waitFor({ state: "attached" });
      if (width < 1100) {
        await page.getByRole("combobox", { name: "Ir para uma ferramenta do mestre" }).click();
        const destination = page.locator('[data-master-destination="' + tab + '"]:visible');
        await destination.click();
        await destination.waitFor({state:"hidden"});
      } else await page.locator(`[data-master-tab="${tab}"]`).click();
      await page.waitForFunction(
        (tab) =>
          document.querySelector(`[data-master-head-tab="${tab}"]`) &&
          document.querySelector(`[data-master-tab="${tab}"][data-state="active"]`),
        tab,
      );
      await page.locator(`.tadeon-master-workspace[data-material-scope="master-${tab}"]`).waitFor();
      assert(
        tab === "dashboard"
          ? !new URL(page.url()).searchParams.has("tab")
          : new URL(page.url()).searchParams.get("tab") === tab,
        "URL follows selected tool",
      );
    };
    const checkPopup = async (popup, tool) => {
      await popup.waitFor();
      assert(await popup.getAttribute("data-material-scope") === "master-" + tool, "Portal retains active instrument: " + tool);
      const pigment = await popup.evaluate((node) => getComputedStyle(node).getPropertyValue("--master-tool-ink").trim());
      assert(pigment.length > 0, "Portal inherits instrument pigment");
    };
    const choose = async (trigger, name, tool) => {
      await trigger.click();
      const menu = page.locator('[data-slot="select-content"]:visible');
      await checkPopup(menu, tool);
      await menu.getByRole("option", {name, exact:true}).click();
      await menu.waitFor({state:"hidden"});
    };
    const title = page.getByLabel("Campanha", { exact: true });
    if (width === 320 || width >= 1100) {
      const search = page.getByRole("searchbox", { name: "Buscar personagem" });
      await search.fill("Personagem de exemplo 14");
      assert(
        await page
          .getByRole("button", { name: "Abrir ficha de Personagem de exemplo 14", exact: true })
          .isVisible(),
        "Search includes characters beyond the initial page",
      );
      await search.fill("no-match");
      await page.getByText("Nenhum personagem encontrado", { exact: true }).waitFor();
      await page.getByRole("button", { name: "Limpar busca", exact: true }).click();
      await page.getByRole("button", { name: /Mostrar mais personagens/ }).click();
      assert(
        (await page.getByRole("button", { name: /^Abrir ficha de / }).count()) === 12,
        "Show more expands roster",
      );
      await geometry("master-roster");
      await title.fill("Rascunho preservado");
      await page.getByRole("button", { name: /^Pistas ocultas:/ }).click();
      await page.waitForURL("**/master-panel?*tab=investigation*");
      await area("dashboard");
      assert(
        (await title.inputValue()) === "Rascunho preservado",
        "Tabs preserve unsaved campaign draft",
      );
      failSave = true;
      await page.getByRole("button", { name: "Salvar painel", exact: true }).click();
      await page.getByRole("alert").filter({ hasText: "Não foi possível salvar" }).waitFor();
      assert((await title.inputValue()) === "Rascunho preservado", "Failed save retains draft");
      await geometry("master-save-error");
      failSave = false;
      let release;
      holdSave = new Promise((ok) => (release = ok));
      const before = writes.length;
      await page.getByRole("button", { name: "Salvar painel", exact: true }).click();
      await page.waitForFunction(() => document.querySelector('[aria-label="Salvando…"]'));
      await title.fill("Edição durante o salvamento");
      release();
      holdSave = null;
      await page
        .getByRole("button", { name: "Salvar painel", exact: true })
        .waitFor({ state: "visible" });
      await page.waitForFunction(
        () => !document.querySelector('button[aria-label="Salvar painel"]').disabled,
      );
      assert(writes.length === before + 1, "One write for a pending manual save");
      assert(
        await page.getByLabel("Alterações pendentes", { exact: true }).isVisible(),
        "Newer edit remains pending",
      );
      await page.getByRole("button", { name: "Salvar painel", exact: true }).click();
      await page.waitForFunction(
        () =>
          document.querySelector('button[aria-label="Salvar painel"]').disabled &&
          !document.querySelector('[aria-label="Salvando…"]'),
      );
      assert(
        writes.at(-1).campaign_title === "Edição durante o salvamento",
        "Retry writes latest draft",
      );
    }
    await page.emulateMedia({ reducedMotion: "no-preference" });
    const destinations = [
      "session",
      "scenes",
      "initiative",
      "rules",
      "npcs-v2",
      "threats",
      "investigation",
      "interludes",
      "folds",
      "balance",
      "catalog",
      "assets",
      "pinned",
      "notes",
      "data",
    ];
    for (const tab of destinations) {
      await area(tab);
      if (tab === "session") {
        await page.getByRole("combobox", { name: "Cena em foco" }).click();
        await checkPopup(page.locator('[data-slot="select-content"]:visible'), "session");
        await page.keyboard.press("Escape");
      } else if (tab === "rules") {
        const rules = page.locator(".tadeon-tdv2-master");
        await rules.waitFor();
        for (const [label, tool] of [
          ["Resolução e operações", "procedures"],
          ["Pessoas e ameaças", "world"],
          ["Investigação e Selagem", "investigation"],
          ["Referência", "reference"],
          ["Arquivos e miniaturas", "assets"],
          ["Cena e rodada", "scene"],
        ]) {
          const trigger = rules.getByRole("tab", { name: label, exact: true });
          await trigger.waitFor();
          await trigger.click();
          await page.locator(`.tadeon-tdv2-master[data-material-scope="master-${tool}"]`).waitFor();
          if (tool === "procedures") {
            for (const [branch, titles] of [
              ["Ocultação", ["Sombra e Esconderijos · privado", "Compasso de Urgência · opcional"]],
              ["Infiltração", ["Cadeia de Credenciais"]],
            ]) {
              const operation = rules.locator(".tdv-master-operation").filter({ hasText: branch + " de prova" });
              await operation.locator("summary").first().click();
              for (const title of titles) {
                await operation.getByRole("button", { name: title, exact: true }).click();
                const popup = page.getByRole("dialog", { name: title, exact: true });
                await checkPopup(popup, "procedures");
                await page.keyboard.press("Escape");
                await popup.waitFor({ state: "hidden" });
              }
            }
          }
          await geometry("master-rule-" + tool, false);
        }
      } else if (tab === "npcs-v2") {
        await page.getByRole("button", { name: "Editar NPC A guardiã" }).click();
        const npc = page.getByRole("dialog");
        await checkPopup(npc, tab);
        await page.keyboard.press("Escape");
        await npc.waitFor({ state: "hidden" });
      } else if (tab === "threats") {
        await page.getByRole("button", { name: "Editar ameaça Ameaça de prova" }).click();
        const threat = page.getByRole("dialog");
        await checkPopup(threat, tab);
        await page.keyboard.press("Escape");
        await threat.waitFor({ state: "hidden" });
      } else if (tab === "catalog") {
        await page.getByRole("button", { name: "Adicionar", exact: true }).first().click();
        const catalog = page.getByRole("dialog");
        await checkPopup(catalog, tab);
        await page.keyboard.press("Escape");
        await catalog.waitFor({ state: "hidden" });
      } else if (tab === "assets") {
        await page.getByRole("combobox", { name: "Filtrar por formato" }).click();
        await checkPopup(page.locator('[data-slot="select-content"]:visible'), tab);
        await page.keyboard.press("Escape");
        await page.getByRole("button", { name: "Ações de Mapa de prova.pdf" }).click();
        const menu = page.getByRole("menu");
        await checkPopup(menu, tab);
        await menu.getByRole("menuitem", { name: "Renomear" }).click();
        const rename = page.getByRole("dialog", { name: "Renomear arquivo" });
        await checkPopup(rename, tab);
        await page.keyboard.press("Escape");
        await rename.waitFor({ state: "hidden" });
      }
      await geometry("master-" + tab, ["session", "scenes", "notes", "data", "assets"].includes(tab));
    }
    await area("scenes");
    await page.getByRole("button", { name: "Nova Cena", exact: true }).click();
    const editor = page.getByRole("dialog");
    await checkPopup(editor, "scenes");
    await editor
      .getByLabel("Título", { exact: true })
      .fill("Uma cena com título longo para conferir leitura e continuidade");
    await editor.getByRole("button", { name: "Excluir", exact: true }).click();
    await editor.getByRole("button", { name: "Manter cena", exact: true }).click();
    assert(
      (await editor.getByLabel("Título", { exact: true }).inputValue()) ===
        "Uma cena com título longo para conferir leitura e continuidade",
      "Deletion cancellation retains scene",
    );
    await geometry("master-scene-editor");
    await page.keyboard.press("Escape");
    await editor.waitFor({ state: "hidden" });
    await page.waitForFunction(
      () => document.activeElement?.textContent?.trim() === "Nova Cena",
      undefined,
      { timeout: 5000 },
    );
    await area("dashboard");
    await title.fill("Revisar antes de sair");
    const destination =
      width < 768
        ? page.getByRole("link", { name: "Início", exact: true })
        : page
            .locator("#tadeon-desktop-sidebar")
            .getByRole("link", { name: "Dashboard", exact: true });
    await destination.click();
    const review = page.getByRole("alertdialog");
    await checkPopup(review, "dashboard");
    await page.waitForFunction(
      () => document.querySelector('[role="alertdialog"]')?.contains(document.activeElement),
      undefined,
      { timeout: 5000 },
    );
    await geometry("master-leave-review");
    await page.getByRole("button", { name: "Continuar no painel", exact: true }).click();
    await review.waitFor({ state: "hidden" });
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("href") === "/",
      undefined,
      { timeout: 5000 },
    );
    assert(
      (await title.inputValue()) === "Revisar antes de sair",
      "Cancel navigation preserves draft",
    );
    await destination.click();
    await review.waitFor();
    await page.getByRole("button", { name: "Salvar e sair", exact: true }).click();
    await page.waitForURL(`http://127.0.0.1:${port}/`);
    await page.goto(`http://127.0.0.1:${port}/master-panel?edition=legacy&popout=1&tab=notes`);
    await page.getByRole("heading", { name: "Painel do Mestre", exact: true, level: 1 }).waitFor();
    await area("dashboard");
    assert(
      new URL(page.url()).searchParams.get("popout") === "1",
      "Dedicated window flag survives tool navigation",
    );
    await page.goto(`http://127.0.0.1:${port}/nexus-tools`);
    await page
      .getByRole("heading", { name: "Backup e diagnóstico", exact: true, level: 1 })
      .waitFor();
    if (width >= 768) await icons(page.locator("#tadeon-desktop-sidebar"), "backup-active");
    else {
      await page.getByRole("button", { name: "Abrir menu", exact: true }).click();
      const drawer = page.getByRole("dialog", { name: "Navegação principal", exact: true });
      await drawer.waitFor();
      await icons(drawer, "backup-active");
      await page.keyboard.press("Escape");
      await drawer.waitFor({ state: "hidden" });
    }
    await geometry("backup-active");
    await page.emulateMedia({ reducedMotion: "reduce" });
    failLoad = true;
    await page.goto(`http://127.0.0.1:${port}/master-panel?edition=legacy`);
    await page.getByRole("heading", { name: "Painel indisponível", exact: true }).waitFor();
    await geometry("master-load-error");
    failLoad = false;
    await page.getByRole("button", { name: "Tentar novamente", exact: true }).click();
    await title.waitFor();
    await geometry("master-recovered");
    const other = await context.newPage();
    await installDesignFonts(other);
    await other.goto(page.url());
    const otherTitle = other.getByLabel("Campanha", { exact: true });
    await otherTitle.fill("Rascunho da segunda janela");
    await title.fill("Edição salva na primeira janela");
    await page.getByRole("button", { name: "Salvar painel", exact: true }).click();
    await page.waitForFunction(() => document.querySelector('button[aria-label="Salvar painel"]')?.disabled);
    await other.getByRole("button", { name: "Salvar painel", exact: true }).click();
    await other.getByRole("alert").filter({ hasText: "A campanha mudou" }).waitFor();
    assert((await otherTitle.inputValue()) === "Rascunho da segunda janela", "Conflict retains the second draft");
    assert(stored.campaign_title === "Edição salva na primeira janela", "Conflict preserves the winning write");
    assert(Object.keys(writes.at(-1)).join() === "campaign_title", "Only the edited column is submitted");
    results.push({ width, label: "master-two-window-conflict", captured: false });
    await other.close();
    // Current-edition presence dialogs use the same context without sharing legacy fields.
    await page.goto(`http://127.0.0.1:${port}/master-panel?tab=npcs-v2`);
    await page.getByRole("searchbox", { name: "Buscar presença" }).fill("guardia");
    await page.getByRole("button", { name: "Editar A guardiã", exact: true }).click();
    const currentNpc = page.getByRole("dialog");
    await checkPopup(currentNpc, "npcs-v2");
    assert(await currentNpc.getByRole("combobox", { name: "Molde de construção" }).count() === 1, "Current NPC offers the four molds");
    await choose(currentNpc.getByRole("combobox", { name: "Molde de construção" }), "Sintético", "npcs-v2");
    await currentNpc.getByRole("button",{name:"Excluir presença",exact:true}).click();
    await currentNpc.getByRole("button",{name:"Cancelar",exact:true}).click();
    await currentNpc.getByText("Ação · Marco, Matrizes e Aptidões", {exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await currentNpc.waitFor({ state: "hidden" });
    await area("threats");
    await page.getByRole("button", { name: "Editar Ameaça de prova", exact: true }).click();
    const currentThreat = page.getByRole("dialog");
    await checkPopup(currentThreat, "threats");
    await choose(currentThreat.getByRole("combobox", { name: "Molde de construção" }), "Ameaça", "threats");
    const magnitudeControl = currentThreat.getByRole("combobox", {name:"Magnitude vigente"});
    assert((await magnitudeControl.innerText()).trim() === "Por definir", "Historical scale must not become a canonical magnitude");
    await choose(magnitudeControl, "XX", "threats");
    const summary = currentThreat.getByLabel("Constituição da Ameaça");
    assert((await summary.innerText()).includes("227") && (await summary.innerText()).includes("75"), "Magnitude XX has canonical PP and ET");
    await choose(currentThreat.getByRole("combobox", {name:"Pendor",exact:true}), "Predador", "threats");
    await currentThreat.getByText("Ascendência:",{exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await currentThreat.waitFor({ state: "hidden" });
    await geometry("master-current-presences");
    const before = writes.length;
    for (const tab of ["dashboard", ...destinations]) {
      await area(tab);
      assert(!new URL(page.url()).searchParams.has("edition"), "Default edition retained");
      if (["initiative","rules","data"].includes(tab)) {
        await page.getByRole("button",{name:"Salvar condução",exact:true}).waitFor();
      }
      if (tab === "initiative") {
        await page.getByRole("button",{name:"Ir às etapas"}).click();
        assert(await page.locator("#tdv-round-phases").evaluate(node => node === document.activeElement), "Round jump transfers focus");
      }
      if (tab === "balance") {
        const first = page.locator(".tdv-master-encounter-choice").first();
        await first.click();
        assert(await first.getAttribute("aria-pressed") === "true", "Focus is visible");
        await page.getByLabel("PP restantes previstos após uma rodada").waitFor();
        await first.click();
        const archive = page.locator(".tdv-master-archive");
        assert(!await archive.evaluate(node => node.open), "Previous calculations are folded");
      }
      await geometry("master-current-" + tab, ["initiative","balance"].includes(tab));
    }
    assert(writes.length === before, "Reading tools leaves campaign drafts untouched");
    assert(!errors.length, errors.join("\n"));
    await context.close();
  }
} finally {
  writeFileSync(`${root}/results.json`, JSON.stringify(results, null, 2));
  await browser.close();
  try {
    process.kill(-server.pid, "SIGTERM");
  } catch {
    /*already stopped*/
  }
}
