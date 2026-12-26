#!/usr/bin/env node
/**
 * pi-share 仓库一致性与对外口径校验脚本（零依赖，Node 18+）
 *
 * 用法：node scripts/check.mjs
 *
 * 校验内容：
 * 1. 仓库发布边界（根目录不含 .pi/、.gemini/，不追踪 models.json、plugins/、skills/ 等）
 * 2. home/ 下 JSON 语法与对外样例字段约束
 * 3. 子代理 frontmatter 约束与 AGENTS.md 章节标题联动
 * 4. 文档声明计数（packages、lean tools）与站内链接/锚点完整性
 * 5. 防泄漏扫描（明文密钥、真实飞书 chat ID、以及从 LOCAL.md 动态提取的本机私有模型/主机名）
 */

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const errors = [];
const warnings = [];
let checkCount = 0;

function pass() {
  checkCount += 1;
}

function fail(category, message) {
  checkCount += 1;
  errors.push(`[${category}] ${message}`);
}

function warn(category, message) {
  warnings.push(`[${category}] ${message}`);
}

function assert(condition, category, message) {
  if (condition) {
    pass();
  } else {
    fail(category, message);
  }
}

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), "utf8");
}

function walkFiles(dirAbs, predicate) {
  const results = [];
  if (!fs.existsSync(dirAbs)) return results;
  for (const entry of fs.readdirSync(dirAbs, { withFileTypes: true })) {
    const full = path.join(dirAbs, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(full, predicate));
    } else if (!predicate || predicate(full)) {
      results.push(full);
    }
  }
  return results;
}

function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { data: null, body: content };
  const data = {};
  for (const rawLine of match[1].split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx === -1) continue;
    const key = line.slice(0, idx).trim();
    let val = line.slice(idx + 1).trim();
    if (
      (val.startsWith("'") && val.endsWith("'")) ||
      (val.startsWith('"') && val.endsWith('"'))
    ) {
      val = val.slice(1, -1);
    }
    data[key] = val;
  }
  return { data, body: match[2] };
}

function stripFencedCodeBlocks(markdown) {
  return markdown.replace(/^```[\s\S]*?^```/gm, "");
}

function githubSlug(headingText) {
  const cleaned = headingText
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, "")
    .trim()
    .toLowerCase();

  let slug = "";
  for (const ch of cleaned) {
    if (ch === " " || ch === "-") {
      slug += "-";
    } else if (/[\p{L}\p{N}_]/u.test(ch)) {
      slug += ch;
    }
  }
  return slug;
}

function extractHeadings(markdown) {
  const body = stripFencedCodeBlocks(markdown);
  const rawHeadings = [];
  const slugs = new Set();
  const slugCounts = new Map();

  for (const line of body.split(/\r?\n/)) {
    const m = line.match(/^(#{1,6})\s+(.+?)\s*#*$/);
    if (!m) continue;
    const raw = `${m[1]} ${m[2].trim()}`;
    rawHeadings.push({ level: m[1].length, text: m[2].trim(), raw });
    const base = githubSlug(m[2].trim());
    const count = slugCounts.get(base) ?? 0;
    slugCounts.set(base, count + 1);
    slugs.add(count === 0 ? base : `${base}-${count}`);
  }
  return { rawHeadings, slugs };
}

function getTrackedFiles() {
  try {
    const out = execFileSync("git", ["ls-files", "-z"], {
      cwd: ROOT,
      encoding: "utf8",
    });
    return out.split("\0").filter(Boolean);
  } catch {
    return null;
  }
}

// ============================================================
// 1. 仓库发布边界
// ============================================================
function checkRepoBoundaries() {
  assert(
    !fs.existsSync(path.join(ROOT, ".pi")),
    "boundary",
    "仓库根目录不应存在 .pi/ 目录（应放在 home/.pi/）"
  );
  assert(
    !fs.existsSync(path.join(ROOT, ".gemini")),
    "boundary",
    "仓库根目录不应存在 .gemini/ 目录（应放在 home/.gemini/）"
  );
  assert(
    !fs.existsSync(path.join(ROOT, "home/.gemini/config/plugins")),
    "boundary",
    "第三方插件本体不应放入 home/.gemini/config/plugins/"
  );
  assert(
    !fs.existsSync(path.join(ROOT, "home/.gemini/config/skills")),
    "boundary",
    "第三方 skills 不应放入 home/.gemini/config/skills/"
  );

  const tracked = getTrackedFiles();
  if (!tracked) {
    warn("boundary", "无法执行 git ls-files，跳过已追踪文件检查");
    return;
  }

  for (const file of tracked) {
    if (path.basename(file) === "models.json") {
      fail("boundary", `models.json 不应入库（当前被追踪：${file}）`);
    }
    if (file === "LOCAL.md" || file === "AGENTS.md") {
      fail("boundary", `本机私有维护文档 ${file} 不应被 git 追踪`);
    }
    if (
      file.startsWith("home/.gemini/config/plugins/") ||
      file.startsWith("home/.gemini/config/skills/")
    ) {
      fail("boundary", `第三方运行目录内容不应入库：${file}`);
    }
  }
  pass();
}

// ============================================================
// 2. JSON 语法与对外样例配置约束
// ============================================================
function checkJsonConfigs() {
  const jsonFiles = walkFiles(path.join(ROOT, "home"), (f) =>
    f.endsWith(".json")
  );
  const parsed = new Map();

  for (const abs of jsonFiles) {
    const rel = path.relative(ROOT, abs);
    try {
      parsed.set(rel, JSON.parse(fs.readFileSync(abs, "utf8")));
      pass();
    } catch (err) {
      fail("json", `${rel} JSON 语法错误：${err.message}`);
    }
  }

  // settings.json
  const settings = parsed.get("home/.pi/agent/settings.json");
  if (settings) {
    const om = settings["observational-memory"] ?? {};
    const omModel = om.model ?? {};
    assert(
      omModel.provider === "deepseek" &&
        omModel.id === "deepseek-flash" &&
        omModel.thinking === "low",
      "config",
      `settings.json observational-memory.model 应为 deepseek/deepseek-flash (thinking: low)，当前为 ${JSON.stringify(omModel)}`
    );
    assert(
      om.showWorkerNotifications === false,
      "config",
      "settings.json observational-memory.showWorkerNotifications 应为 false"
    );

    const recipient = settings["pi-channels"]?.routes?.ops?.recipient;
    assert(
      recipient === "oc_REPLACE_WITH_YOUR_OWN_CHAT_ID",
      "config",
      `settings.json pi-channels.routes.ops.recipient 应为占位符 oc_REPLACE_WITH_YOUR_OWN_CHAT_ID，当前为 ${JSON.stringify(recipient)}`
    );

    const machineOnlyKeys = [
      "defaultProvider",
      "defaultModel",
      "enabledModels",
      "modelThinkingLevels",
    ];
    for (const key of machineOnlyKeys) {
      assert(
        !(key in settings),
        "config",
        `settings.json 不应包含本机差异字段 "${key}"`
      );
    }
  }

  // web-search.json
  const webSearch = parsed.get("home/.pi/agent/web-search.json");
  if (webSearch) {
    assert(
      webSearch.summaryModel === "deepseek/deepseek-flash:low",
      "config",
      `web-search.json summaryModel 应为 "deepseek/deepseek-flash:low"，当前为 ${JSON.stringify(webSearch.summaryModel)}`
    );
    assert(
      webSearch.exaApiKey === "$EXA_API_KEY",
      "config",
      `web-search.json exaApiKey 应为环境变量引用 "$EXA_API_KEY"，当前为 ${JSON.stringify(webSearch.exaApiKey)}`
    );
  }

  // agy config.json
  const agyConfig = parsed.get("home/.gemini/config/config.json");
  if (agyConfig) {
    assert(
      agyConfig.plugins?.["agy-fast"]?.enabled === true,
      "config",
      "home/.gemini/config/config.json 应启用 agy-fast"
    );
    assert(
      agyConfig.plugins?.swarm?.enabled === false,
      "config",
      "home/.gemini/config/config.json 应禁用 swarm"
    );
  }

  return parsed;
}

// ============================================================
// 3. 子代理 frontmatter 与 AGENTS.md 章节联动
// ============================================================
function checkSubagentsAndHeadingLinks() {
  const explorePath = "home/.pi/agent/agents/Explore.md";
  const gpPath = "home/.pi/agent/agents/general-purpose.md";
  const planPath = "home/.pi/agent/agents/Plan.md";
  const piAgentsPath = "home/.pi/agent/AGENTS.md";

  const parseCsv = (s) =>
    (s ?? "")
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

  // Explore.md
  const explore = parseFrontmatter(readText(explorePath));
  assert(Boolean(explore.data), "subagent", `${explorePath} 缺少 frontmatter`);
  if (explore.data) {
    const ex = parseCsv(explore.data.exclude_extensions);
    assert(
      ex.includes("pi-observational-memory") &&
        ex.includes("pi-web-access-lean"),
      "subagent",
      `${explorePath} exclude_extensions 必须包含 pi-observational-memory 和 pi-web-access-lean`
    );
    assert(
      explore.data.model === "deepseek/deepseek-flash" &&
        explore.data.thinking === "low",
      "subagent",
      `${explorePath} model/thinking 应为 deepseek/deepseek-flash / low`
    );
  }

  // general-purpose.md
  const gp = parseFrontmatter(readText(gpPath));
  assert(Boolean(gp.data), "subagent", `${gpPath} 缺少 frontmatter`);
  if (gp.data) {
    const ex = parseCsv(gp.data.exclude_extensions);
    assert(
      ex.includes("pi-observational-memory"),
      "subagent",
      `${gpPath} exclude_extensions 必须包含 pi-observational-memory`
    );
    assert(
      gp.data.model === "deepseek/deepseek-flash" && gp.data.thinking === "low",
      "subagent",
      `${gpPath} model/thinking 应为 deepseek/deepseek-flash / low`
    );
  }

  // Plan.md
  const plan = parseFrontmatter(readText(planPath));
  assert(
    plan.data?.enabled === "false",
    "subagent",
    `${planPath} 应设置 enabled: false`
  );

  // AGENTS.md 标题与条目联动检查
  const piAgentsText = readText(piAgentsPath);
  const { rawHeadings } = extractHeadings(piAgentsText);
  const headingSet = new Set(rawHeadings.map((h) => h.raw));

  const referencedHeadings = [...gp.body.matchAll(/`(##+\s+[^`]+)`/g)].map(
    (m) => m[1].trim()
  );
  assert(
    referencedHeadings.length > 0,
    "heading-link",
    `${gpPath} 未检测到对 AGENTS.md 章节标题的反引号引用`
  );
  for (const h of referencedHeadings) {
    assert(
      headingSet.has(h),
      "heading-link",
      `${gpPath} 引用的章节标题 "${h}" 在 ${piAgentsPath} 中不存在`
    );
  }

  const referencedBullets = [...gp.body.matchAll(/「([^」]+)」/g)].map(
    (m) => m[1]
  );
  for (const bullet of referencedBullets) {
    assert(
      piAgentsText.includes(`**${bullet}**`),
      "heading-link",
      `${gpPath} 引用的条目「${bullet}」在 ${piAgentsPath} 中未找到对应的 **${bullet}** 粗体项`
    );
  }
}

// ============================================================
// 4. 文档计数一致性与站内链接/锚点检查
// ============================================================
function checkDocsCountsAndLinks(parsedJson) {
  // 4.1 packages 数量与 docs/pi.md 扩展包清单表一致性
  const settings = parsedJson.get("home/.pi/agent/settings.json");
  if (settings && Array.isArray(settings.packages)) {
    const pkgCount = settings.packages.length;
    for (const doc of ["README.md", "README.en.md", "docs/pi.md"]) {
      const text = readText(doc);
      const matches = [
        ...text.matchAll(
          /(?:列出的|字段（|清单（|all\s+|only\s+the\s+|Main config:\s*)(\d+)\s*(?:个扩展包|个包|个）|packages)/gi
        ),
      ];
      assert(
        matches.length > 0,
        "doc-count",
        `${doc} 中未匹配到扩展包数量声明（校验正则可能需要更新）`
      );
      for (const m of matches) {
        assert(
          Number(m[1]) === pkgCount,
          "doc-count",
          `${doc} 声称扩展包数量为 ${m[1]}，但 settings.json 实际为 ${pkgCount}（片段："${m[0]}"）`
        );
      }
    }

    // 校验 docs/pi.md 扩展包清单表格与 settings.json packages 集合完全一致
    const piDocText = readText("docs/pi.md");
    const pkgSectionMatch = piDocText.match(
      /##\s+扩展包清单[^\n]*\r?\n([\s\S]*?)(?=\r?\n##\s+|$)/
    );
    assert(
      Boolean(pkgSectionMatch),
      "doc-packages",
      "docs/pi.md 缺少「## 扩展包清单」章节"
    );
    if (pkgSectionMatch) {
      const docPackages = [
        ...pkgSectionMatch[1].matchAll(/^\|\s*`((?:npm|git):[^`]+)`\s*\|/gm),
      ].map((m) => m[1]);
      const settingsSet = new Set(settings.packages);
      const docSet = new Set(docPackages);

      assert(
        docPackages.length === docSet.size,
        "doc-packages",
        "docs/pi.md 扩展包清单中存在重复项"
      );
      const missingInDoc = settings.packages.filter((p) => !docSet.has(p));
      const extraInDoc = docPackages.filter((p) => !settingsSet.has(p));
      assert(
        missingInDoc.length === 0,
        "doc-packages",
        `docs/pi.md 扩展包清单遗漏了 settings.json 中的包：${missingInDoc.join(", ")}`
      );
      assert(
        extraInDoc.length === 0,
        "doc-packages",
        `docs/pi.md 扩展包清单包含 settings.json 中不存在的包：${extraInDoc.join(", ")}`
      );
    }
  }

  // 4.2 agy lean.md 工具数量
  const leanText = readText("home/.gemini/config/agents/lean.md");
  const leanFm = parseFrontmatter(leanText);
  const toolsMatch = leanFm.data?.tools?.match(/^\[(.*)\]$/);
  if (toolsMatch) {
    const toolCount = toolsMatch[1]
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean).length;
    for (const doc of ["docs/agy.md", "README.en.md"]) {
      const text = readText(doc);
      const matches = [
        ...text.matchAll(/(?:共\s*|与\s*|to\s+)(\d+)\s*(?:个基础工具|个工具|basics)/gi),
      ];
      for (const m of matches) {
        assert(
          Number(m[1]) === toolCount,
          "doc-count",
          `${doc} 声称 lean.md 工具数为 ${m[1]}，实际为 ${toolCount}（片段："${m[0]}"）`
        );
      }
    }
  }

  // 4.3 站内相对链接与锚点
  const mdFiles = [
    "README.md",
    "README.en.md",
    ...walkFiles(path.join(ROOT, "docs"), (f) => f.endsWith(".md")).map((f) =>
      path.relative(ROOT, f)
    ),
  ];

  const headingCache = new Map();
  const getSlugs = (relPath) => {
    if (!headingCache.has(relPath)) {
      headingCache.set(relPath, extractHeadings(readText(relPath)).slugs);
    }
    return headingCache.get(relPath);
  };

  for (const rel of mdFiles) {
    const clean = stripFencedCodeBlocks(readText(rel));
    // 跳过行内代码
    const withoutInlineCode = clean.replace(/`[^`]*`/g, "");
    const linkRe = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;

    for (const m of withoutInlineCode.matchAll(linkRe)) {
      const target = m[1];
      if (
        target.startsWith("http://") ||
        target.startsWith("https://") ||
        target.startsWith("mailto:")
      ) {
        continue;
      }

      const [rawFilePart, rawAnchor] = target.split("#");
      const targetAbs = rawFilePart
        ? path.resolve(path.dirname(path.join(ROOT, rel)), rawFilePart)
        : path.join(ROOT, rel);
      const targetRel = path.relative(ROOT, targetAbs);

      if (!fs.existsSync(targetAbs)) {
        fail("link", `${rel} 中的链接目标不存在：${target}（解析为 ${targetRel}）`);
        continue;
      }
      pass();

      if (rawAnchor && targetAbs.endsWith(".md")) {
        const anchor = decodeURIComponent(rawAnchor);
        const slugs = getSlugs(targetRel);
        assert(
          slugs.has(anchor),
          "anchor",
          `${rel} 中的锚点无效：${target}（${targetRel} 中不存在 #${anchor}）`
        );
      }
    }
  }
}

// ============================================================
// 5. 防泄漏扫描（密钥、真实 ID、及可选 LOCAL.md 私有标识）
// ============================================================
function extractLocalSensitiveTerms() {
  const localPath = path.join(ROOT, "LOCAL.md");
  if (!fs.existsSync(localPath)) return [];
  const text = fs.readFileSync(localPath, "utf8");
  const terms = new Set();

  // 从 LOCAL.md「模型与分流」章节提取反引号中的 provider/model（自动适配未来新增的私有 provider）
  const modelSectionMatch = text.match(/##\s+模型与分流[\s\S]*?(?=\n##\s+|$)/);
  if (modelSectionMatch) {
    for (const m of modelSectionMatch[0].matchAll(
      /`([a-zA-Z0-9_-]+\/[a-zA-Z0-9._-]+)(?::[a-z]+)?`/g
    )) {
      const candidate = m[1];
      if (
        candidate === "deepseek/deepseek-flash" ||
        candidate.startsWith("agents/") ||
        /\.(?:md|json|ts|js|mjs|svg)$/i.test(candidate)
      ) {
        continue;
      }
      terms.add(candidate);
    }
  }

  // 提取具体 Tailscale 主机名（排除占位符 <host>.ts.net）
  for (const m of text.matchAll(/\b([a-zA-Z0-9-]+\.[a-zA-Z0-9-]+\.ts\.net)\b/g)) {
    terms.add(m[1]);
  }
  return [...terms];
}

function checkLeaks() {
  const publicDocs = [
    "README.md",
    "README.en.md",
    ...walkFiles(path.join(ROOT, "docs"), (f) => f.endsWith(".md")).map((f) =>
      path.relative(ROOT, f)
    ),
  ];
  const homeFiles = walkFiles(path.join(ROOT, "home")).map((f) =>
    path.relative(ROOT, f)
  );
  const allPublicFiles = [...publicDocs, ...homeFiles];

  // 通用敏感模式（适用于全部入库文本文件，包括 home/.gemini/GEMINI.md）
  const universalSecretPatterns = [
    {
      name: "明文 API Key (sk-...)",
      re: /\bsk-[A-Za-z0-9_-]{20,}\b/g,
    },
    {
      name: "真实飞书 Chat ID",
      re: /\boc_[a-f0-9]{16,}\b/g,
    },
    {
      name: "真实 Tailscale 域名",
      re: /\b[a-zA-Z0-9-]+\.tail[a-f0-9]+\.ts\.net\b/g,
    },
  ];

  for (const rel of allPublicFiles) {
    const content = readText(rel);
    for (const pat of universalSecretPatterns) {
      const hits = [...content.matchAll(pat.re)].map((m) => m[0]);
      assert(
        hits.length === 0,
        "leak",
        `${rel} 命中 ${pat.name}：${hits.join(", ")}`
      );
    }
  }

  // 本机私有模型/主机名扫描（仅在 LOCAL.md 存在时追加，且豁免声明为实时规则的 GEMINI.md）
  const localTerms = extractLocalSensitiveTerms();
  if (localTerms.length > 0) {
    const filesForLocalScan = allPublicFiles.filter(
      (f) => f !== "home/.gemini/GEMINI.md"
    );
    for (const rel of filesForLocalScan) {
      const content = readText(rel);
      for (const term of localTerms) {
        if (content.includes(term)) {
          fail(
            "leak",
            `${rel} 包含来自 LOCAL.md 的本机私有标识 "${term}"（对外文档/样例应使用通用示例 deepseek/deepseek-flash）`
          );
        } else {
          pass();
        }
      }
    }
  }
}

// ============================================================
// 主入口
// ============================================================
checkRepoBoundaries();
const parsedJson = checkJsonConfigs();
checkSubagentsAndHeadingLinks();
checkDocsCountsAndLinks(parsedJson);
checkLeaks();

if (warnings.length > 0) {
  console.log("Warnings:");
  for (const w of warnings) console.log(`  ! ${w}`);
}

if (errors.length > 0) {
  console.error(`\nFAIL: ${errors.length} issue(s) found (${checkCount} checks run):\n`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}

console.log(`OK: all ${checkCount} checks passed.`);
