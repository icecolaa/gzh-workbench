#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import {
  CallToolRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
} from '@modelcontextprotocol/sdk/types.js';

const execFileAsync = promisify(execFile);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..');
const WORKSPACE_DIR = process.env.GZH_WORKBENCH_DIR || 'e:\\1-github-project\\公众号工作台';
const APP_URI = 'ui://gzh-workbench/app.html';
const APP_HTML_PATH = process.env.GZH_WORKBENCH_APP_HTML || path.join(PLUGIN_ROOT, 'dist', 'app.html');

const GZH_STAGES = [
  {
    id: 'hot', name: '1 发现热点', mode: '脚本',
    note: 'hot-topics / aihot 实时 24h AI 首发与多平台热榜',
    members: ['hot-topics', 'aihot', 'trending-hub', 'trending-hub-top10', 'weibo-hot-search', 'douyin-hot-trend', 'toutiao-search', 'global-ai-news-brief'],
  },
  {
    id: 'collect', name: '2 采集与补素材', mode: '脚本',
    note: 'collect-source-material fetch <url> 与多源社区搜索',
    members: ['collect-source-material', 'hv-analysis', 'wechat-search', 'cn-last30days', 'deepseek-websearch', 'doubao-websearch', 'kimi-websearch'],
  },
  {
    id: 'topics', name: '3 选材与选题', mode: 'Agent + 技能',
    note: '爆款选题筛选、对标 10w+ 与小红书低粉爆款',
    members: ['select-entertaining-materials', 'bigpeng-hot-gzh', 'aws-wechat-article-topics', 'wechat-10w-hot', 'wechat-original-hot', 'wechat-fastest-growing', 'douyin-daily-hot', 'xiaohongshu-dailytop', 'xiaohongshu-lowtop'],
  },
  {
    id: 'angle', name: '4 定角度', mode: 'Agent + 技能',
    note: '切入角度开发与对标账号生态拆解',
    members: ['develop-entertainment-article-angles', 'wechat-similar-account', 'wechat-top-account', 'wechat-account-analyzer'],
  },
  {
    id: 'write', name: '5 写正文', mode: 'Agent + 技能',
    note: '按赛道与语法路由：aws / 卡兹克 / 娱乐叙事 / 多平台改写',
    members: ['aws-wechat-article-writing', 'write-entertainment-wechat-articles', 'khazix-writer', 'wechat-write', 'wechat-rewrite', 'multi-copywrite-alchemy', 'visual-ops-writer', 'multi-rewrite'],
  },
  {
    id: 'polish', name: '6 打磨去AI味', mode: 'Agent + 技能',
    note: 'lieflat-less-ai-tone + humanizer-zh 逐条消 AI 腔与 L1 复核',
    members: ['lieflat-less-ai-tone', 'humanizer-zh'],
  },
  {
    id: 'review', name: '7 审稿与合规', mode: 'Agent + 技能 + 脚本',
    note: 'aws-wechat-article-review + 违禁词扫描 + check-readability.py',
    members: ['aws-wechat-article-review', 'wechat-prohibited-word', 'multi-wordcheck'],
  },
  {
    id: 'images', name: '8 配图与封面', mode: 'Agent + 脚本',
    note: '2.35:1 公众号封面 + cover-anchor-system 诊断与 3:4 强钩子封面',
    members: ['aws-wechat-article-images', 'cover-anchor-system', 'wechat-cover', 'aws-wechat-sticker'],
  },
  {
    id: 'format', name: '9 排版', mode: '脚本',
    note: 'format.py 微信内联 HTML 排版 + learn-theme.py 提取对标皮肤',
    members: ['aws-wechat-article-formatting'],
  },
  {
    id: 'publish', name: '10 发布与更新', mode: '脚本',
    note: 'publish.py full / finalize.py（支持 --update-draft 原地更新草稿）',
    members: ['aws-wechat-article-publish'],
  },
  {
    id: 'analytics', name: '11 后台数据复盘', mode: '脚本 + Agent',
    note: '拉取完读率/看一看推荐占比/eCPM，沉淀 account_empirical_profile.json 反哺选题',
    members: ['wechat-content-analysis'],
  },
  {
    id: 'main', name: '总控与资产', mode: 'Agent + 技能',
    note: '一条龙总控入口、业务资料库与写作 DNA 蒸馏',
    members: ['aws-wechat-article-main', 'aws-wechat-article-assets', 'writing-dna-skill', 'handdraw-style-prompter'],
  },
];

const TITLES = {
  'hot-topics': '热榜抓取',
  'collect-source-material': '素材采集',
  'aihot': 'AI 24h 首发资讯',
  'bigpeng-hot-gzh': '爆款选题标题',
  'khazix-writer': '卡兹克长文',
  'humanizer-zh': '去 AI 味润色',
  'lieflat-less-ai-tone': '白名单去 AI 味',
  'hv-analysis': '横纵深度分析',
  'select-entertaining-materials': '娱乐选材',
  'develop-entertainment-article-angles': '娱乐定角度',
  'write-entertainment-wechat-articles': '娱乐成稿',
  'aws-wechat-article-main': '一条龙总控',
  'aws-wechat-article-assets': '素材与预设包',
  'aws-wechat-article-topics': '公众号选题卡',
  'aws-wechat-article-writing': '公众号写稿',
  'aws-wechat-article-review': '公众号审稿',
  'aws-wechat-article-images': '长文配图与封面',
  'aws-wechat-article-formatting': '公众号内联排版',
  'aws-wechat-article-publish': '草稿箱直连发布',
  'aws-wechat-sticker': '小绿书贴图消息',
  'cover-anchor-system': '视觉锚点封面与诊断',
  'wechat-content-analysis': '后台完读与推荐复盘',
  'wechat-cover': '爆款封面分析',
  'handdraw-style-prompter': '手绘风格提示词',
  'writing-dna-skill': '写作 DNA 蒸馏',
};

const SKILL_PROMPTS = {
  'cover-anchor-system': '请使用 cover-anchor-system 技能，为我当前文章设计一个高点击视觉锚点封面方案（给出模板类型、锚点位置、HEX配色和成品提示词），或对我提供的旧封面做 5 维诊断打分。',
  'wechat-content-analysis': '请使用 wechat-content-analysis 技能，运行 pull_and_analyze_mp.py --limit 30 拉取最近 30 篇公众号后台发表数据，输出完读率、推荐流占比、爆发倍率与下期选题建议。',
  'aihot': '请使用 aihot 技能查询过去 24 小时 AI 圈最新重点资讯与当前热门 Top 10，并结合我的「AI 与科技」定位推荐 3 个今天最值得写的选题。',
  'aws-wechat-article-main': '请使用 aws-wechat-article-main 技能，带我走一遍公众号一条龙创作流程（选题 → 写稿 → 审稿 → 排版 → 配图 → 草稿箱）。',
};

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!m) return { name: '', desc: '' };
  const fm = m[1];
  const nm = fm.match(/^name:\s*(.+)$/m);
  let desc = '';
  const dm = fm.match(/^description:\s*(.*)$/m);
  if (dm) {
    const raw = dm[1].trim();
    if (/^[>|][-+]?$/.test(raw)) {
      const bm = fm.match(/^description:\s*[>|][-+]?\s*\r?\n((?:[ \t]+.*(?:\r?\n|$))+)/m);
      if (bm) desc = bm[1].split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(' ');
    } else {
      desc = raw.replace(/^["']|["']$/g, '');
    }
  }
  return {
    name: nm ? nm[1].trim().replace(/^["']|["']$/g, '') : '',
    desc: desc.replace(/\s+/g, ' ').trim(),
  };
}

function shortTitle(name, desc) {
  if (TITLES[name]) return TITLES[name];
  for (const sep of ['｜', '：', '，', '、', '—', '|', ':', ',', '。', '；', ';']) {
    if (desc.includes(sep)) {
      const head = desc.split(sep)[0].trim();
      if (head.length >= 2 && head.length <= 14) return head;
    }
  }
  const clean = (desc || name).trim();
  return clean.length <= 14 ? clean : `${clean.slice(0, 14)}…`;
}

function scanSkills() {
  const dshHome = process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
  const roots = [
    { dir: path.join(WORKSPACE_DIR, 'skills'), source: 'workspace' },
    { dir: path.join(dshHome, 'skills'), source: 'dsh' },
  ];
  const map = new Map();

  const registerDir = (dirPath, fallbackName, source, parent = '') => {
    const skillMd = path.join(dirPath, 'SKILL.md');
    if (!fs.existsSync(skillMd)) return;
    let raw = '';
    try {
      raw = fs.readFileSync(skillMd, 'utf8');
    } catch {
      return;
    }
    const fm = parseFrontmatter(raw);
    const name = fm.name || fallbackName;
    if (map.has(name)) return;
    map.set(name, {
      name,
      title: shortTitle(name, fm.desc),
      desc: fm.desc.slice(0, 260),
      hasScripts: fs.existsSync(path.join(dirPath, 'scripts')),
      source,
      parent,
      path: skillMd,
      prompt: SKILL_PROMPTS[name] || `请使用技能 ${name}（参考 ${skillMd}）帮我处理当前公众号任务：`,
    });
  };

  for (const { dir, source } of roots) {
    if (!fs.existsSync(dir)) continue;
    let entries = [];
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      continue;
    }
    for (const ent of entries) {
      const full = path.join(dir, ent.name);
      registerDir(full, ent.name, source);
      const subDir = path.join(full, 'skills');
      if (fs.existsSync(subDir)) {
        try {
          for (const sub of fs.readdirSync(subDir, { withFileTypes: true })) {
            if (sub.isDirectory()) registerDir(path.join(subDir, sub.name), sub.name, source, ent.name);
          }
        } catch {
          // ignore
        }
      }
    }
  }
  return map;
}

function readJsonSafe(filePath, fallback = null) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function isPathInside(targetPath, rootDir) {
  const root = path.resolve(rootDir);
  const target = path.resolve(targetPath);
  const rel = path.relative(
    process.platform === 'win32' ? root.toLowerCase() : root,
    process.platform === 'win32' ? target.toLowerCase() : target,
  );
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

function resolveDraftDir(draftPath) {
  const rel = String(draftPath || '').replace(/^[/\\]+/, '');
  if (!rel) return null;
  const full = path.resolve(WORKSPACE_DIR, rel);
  if (!isPathInside(full, WORKSPACE_DIR) || !fs.existsSync(full)) return null;
  return full;
}

function readAccountConfig() {
  const cfgPath = path.join(WORKSPACE_DIR, '.aws-article', 'config.yaml');
  if (!fs.existsSync(cfgPath)) return {};
  try {
    const txt = fs.readFileSync(cfgPath, 'utf8');
    const get = (k) => {
      const m = txt.match(new RegExp(`^${k}:\\s*(.+)$`, 'm'));
      return m ? m[1].trim().replace(/^["']|["']$/g, '') : '';
    };
    return {
      accountName: get('wechat_1_name') || get('default_author') || '公众号工作台',
      category: get('article_category') || '',
      targetReader: get('target_reader') || '',
      publishMethod: get('publish_method') || 'draft',
    };
  } catch {
    return {};
  }
}

function buildWorkbenchState() {
  const skillMap = scanSkills();
  const used = new Set();
  const stages = GZH_STAGES.map((st) => {
    const skills = [];
    for (const m of st.members) {
      const item = skillMap.get(m);
      if (item) {
        skills.push(item);
        used.add(m);
      }
    }
    return { id: st.id, name: st.name, mode: st.mode, note: st.note, skills };
  });

  const extraSkills = [...skillMap.values()].filter((s) => !used.has(s.name));

  // Today hotlist (latest day only to keep payload small and snappy)
  const mat = readJsonSafe(path.join(WORKSPACE_DIR, 'lib', 'materials.snapshot.json'), null);
  let hotlist = { date: '', platforms: [], itemsByPlatform: {} };
  if (mat && mat.byDate) {
    const dates = Object.keys(mat.byDate).sort();
    const latestDate = mat.today && mat.byDate[mat.today] ? mat.today : dates[dates.length - 1] || '';
    const rawItems = mat.byDate[latestDate];
    const itemsByPlatform = {};
    if (Array.isArray(rawItems)) {
      for (const it of rawItems) {
        const p = it.platform || it.source || '综合';
        if (!itemsByPlatform[p]) itemsByPlatform[p] = [];
        if (itemsByPlatform[p].length < 30) {
          itemsByPlatform[p].push({
            rank: it.rank || itemsByPlatform[p].length + 1,
            title: it.title || '',
            url: it.url || '',
            hot: it.hot || it.heat || '',
            summary: it.summary || '',
            sourceName: it.sourceName || '',
          });
        }
      }
    } else if (rawItems && typeof rawItems === 'object') {
      for (const [p, arr] of Object.entries(rawItems)) {
        if (!Array.isArray(arr) || !arr.length) continue;
        itemsByPlatform[p] = arr.slice(0, 30).map((it, idx) => ({
          rank: it.rank || idx + 1,
          title: it.title || '',
          url: it.url || '',
          hot: it.hot || it.heat || '',
          summary: it.summary || '',
          sourceName: it.sourceName || '',
        }));
      }
    }
    const platOrder = ['AI·热点', 'AI·资讯', '知乎', '今日头条', '百度', '抖音', '微博'];
    const sortedPlats = Object.keys(itemsByPlatform).sort((a, b) => {
      const ia = platOrder.indexOf(a);
      const ib = platOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
    hotlist = {
      date: latestDate,
      platforms: sortedPlats,
      itemsByPlatform,
    };
  }

  const dbSnap = readJsonSafe(path.join(WORKSPACE_DIR, 'lib', 'db.snapshot.json'), {});
  const empirical = readJsonSafe(path.join(WORKSPACE_DIR, 'workbench', 'account_empirical_profile.json'), null)
    || readJsonSafe(path.join(WORKSPACE_DIR, 'skills', 'wechat-content-analysis', 'references', 'account_empirical_profile.json'), null);

  return {
    workspaceDir: WORKSPACE_DIR,
    account: readAccountConfig(),
    summary: {
      totalSkills: skillMap.size,
      pipelineSkills: used.size,
      stageCount: stages.length,
      topicsCount: (dbSnap.topics || []).length,
      draftsCount: (dbSnap.drafts || []).length,
      publishesCount: (dbSnap.publishes || []).length,
      hotlistDate: hotlist.date,
    },
    stages,
    extraSkills,
    hotlist,
    topics: (dbSnap.topics || []).slice(0, 60),
    drafts: (dbSnap.drafts || []).slice(0, 60),
    publishes: (dbSnap.publishes || []).slice(0, 60),
    empirical,
  };
}

async function runPython(args, timeoutMs = 45000) {
  try {
    const { stdout, stderr } = await execFileAsync('python', ['-X', 'utf8', ...args], {
      cwd: WORKSPACE_DIR,
      timeout: timeoutMs,
      maxBuffer: 2 * 1024 * 1024,
      windowsHide: true,
    });
    return { ok: true, output: (stdout || '') + (stderr ? `\n${stderr}` : '') };
  } catch (err) {
    return {
      ok: false,
      output: ((err.stdout || '') + '\n' + (err.stderr || err.message || '')).trim(),
    };
  }
}

const server = new Server(
  { name: 'gzh-workbench', version: '0.2.0' },
  { capabilities: { tools: {}, resources: {} } }
);

server.setRequestHandler(ListResourcesRequestSchema, async () => ({
  resources: [
    {
      uri: APP_URI,
      name: '公众号工作台与技能包',
      description: '交互式公众号创作工作台（技能包、每日热榜、选题库、创作库与后台复盘）',
      mimeType: 'text/html;profile=mcp-app',
      _meta: {
        ui: {
          prefersBorder: false,
        },
      },
    },
  ],
}));

server.setRequestHandler(ReadResourceRequestSchema, async (req) => {
  if (req.params.uri !== APP_URI) {
    throw new Error(`Unknown resource: ${req.params.uri}`);
  }
  const html = fs.readFileSync(APP_HTML_PATH, 'utf8');
  return {
    contents: [
      {
        uri: APP_URI,
        mimeType: 'text/html;profile=mcp-app',
        text: html,
      },
    ],
  };
});

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'open_workbench',
      title: '公众号工作台',
      description: '打开公众号工作台与技能包交互面板（支持查看 12 阶段技能包、今日热榜、选题库、创作库预览/体检/定稿与后台数据复盘）。',
      inputSchema: {
        type: 'object',
        properties: {
          tab: {
            type: 'string',
            enum: ['skills', 'hotlist', 'topics', 'drafts', 'publishes'],
            description: '默认打开的标签页，默认为 skills（技能包）。',
          },
          query: {
            type: 'string',
            description: '可选：技能包或热榜初始搜索关键词。',
          },
        },
      },
      _meta: {
        ui: {
          resourceUri: APP_URI,
        },
        'com.google.antigravity/ui': {
          entrypoints: [
            { type: 'global', title: '公众号工作台' },
            { type: 'aux_pane', title: '公众号工作台' },
          ],
        },
      },
    },
    {
      name: 'app_get_state',
      title: '获取工作台完整状态',
      description: 'App 内部读取最新技能包、今日热榜、选题库、创作库、发布与复盘数据。',
      inputSchema: {
        type: 'object',
        properties: {},
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
    {
      name: 'app_run_action',
      title: '执行工作台本地动作',
      description: 'App 内部执行查看技能文档、草稿预览/打开目录/体检/定稿推送、刷新热榜、刷新数据库快照或拉取后台复盘数据。',
      inputSchema: {
        type: 'object',
        properties: {
          action: {
            type: 'string',
            enum: [
              'read_skill',
              'preview_draft',
              'open_draft_dir',
              'check_draft',
              'publish_draft',
              'pull_analytics',
              'refresh_hotlist',
              'refresh_db',
            ],
          },
          skillPath: { type: 'string' },
          draftPath: { type: 'string' },
          limit: { type: 'number' },
          updateDraft: { type: 'string' },
        },
        required: ['action'],
      },
      _meta: {
        ui: {
          visibility: ['app'],
        },
      },
    },
  ],
}));

server.setRequestHandler(CallToolRequestSchema, async (req) => {
  const { name, arguments: args = {} } = req.params;

  if (name === 'open_workbench') {
    const tab = args.tab || 'skills';
    const query = args.query || '';
    const state = buildWorkbenchState();
    const summaryText = `已打开公众号工作台（默认标签：${tab}）。当前共 ${state.summary.totalSkills} 个技能（流水线 ${state.summary.pipelineSkills} 个 / ${state.summary.stageCount} 阶段）、选题 ${state.summary.topicsCount} 条、草稿 ${state.summary.draftsCount} 篇、热榜日期 ${state.summary.hotlistDate || '未抓取'}。`;
    return {
      content: [{ type: 'text', text: summaryText }],
      structuredContent: {
        initialTab: tab,
        initialQuery: query,
        account: state.account,
        summary: state.summary,
      },
    };
  }

  if (name === 'app_get_state') {
    const state = buildWorkbenchState();
    return {
      content: [{ type: 'text', text: `Loaded ${state.summary.totalSkills} skills` }],
      structuredContent: state,
    };
  }

  if (name === 'app_run_action') {
    const action = args.action;
    if (action === 'read_skill') {
      const sp = path.resolve(String(args.skillPath || ''));
      const allowedRoots = [
        path.resolve(WORKSPACE_DIR, 'skills'),
        path.resolve(process.env.DSH_HOME || path.join(os.homedir(), '.dsh'), 'skills'),
      ];
      const allowed = allowedRoots.some((r) => isPathInside(sp, r));
      if (!allowed || !fs.existsSync(sp)) {
        return {
          content: [{ type: 'text', text: '无权读取或文件不存在' }],
          structuredContent: { ok: false, error: 'Skill file not found or out of scope' },
        };
      }
      const raw = fs.readFileSync(sp, 'utf8');
      return {
        content: [{ type: 'text', text: 'OK' }],
        structuredContent: { ok: true, path: sp, text: raw.slice(0, 12000), truncated: raw.length > 12000 },
      };
    }

    if (action === 'preview_draft') {
      const rel = String(args.draftPath || '').replace(/^[/\\]+/, '');
      const full = resolveDraftDir(rel);
      if (!full) {
        return {
          content: [{ type: 'text', text: '草稿目录不存在' }],
          structuredContent: { ok: false, error: `找不到目录: ${rel}` },
        };
      }
      const mdCandidates = ['article.md', 'draft.md', 'draft-stripped.md'];
      let mdFile = '';
      let mdText = '';
      for (const c of mdCandidates) {
        const p = path.join(full, c);
        if (fs.existsSync(p)) {
          mdFile = c;
          mdText = fs.readFileSync(p, 'utf8');
          break;
        }
      }
      let coverDataUrl = '';
      let coverName = '';
      const coverNames = ['cover.png', 'cover.jpg', 'cover.jpeg', 'cover.webp'];
      const coverCandidates = coverNames.map((c) => ({ p: path.join(full, c), name: c }));
      const imgsDirForCover = path.join(full, 'imgs');
      if (fs.existsSync(imgsDirForCover)) {
        for (const c of coverNames) {
          coverCandidates.push({ p: path.join(imgsDirForCover, c), name: `imgs/${c}` });
        }
        try {
          for (const f of fs.readdirSync(imgsDirForCover).sort()) {
            if (/-cover\.(png|jpe?g|webp)$/i.test(f)) {
              coverCandidates.push({ p: path.join(imgsDirForCover, f), name: `imgs/${f}` });
            }
          }
        } catch {
          // ignore
        }
      }
      for (const { p: cp, name: cname } of coverCandidates) {
        if (fs.existsSync(cp)) {
          const stat = fs.statSync(cp);
          if (stat.size > 0 && stat.size <= 3 * 1024 * 1024) {
            const ext = path.extname(cp).slice(1).toLowerCase();
            const mime = ext === 'jpg' ? 'image/jpeg' : `image/${ext}`;
            coverDataUrl = `data:${mime};base64,${fs.readFileSync(cp).toString('base64')}`;
            coverName = cname;
          }
          break;
        }
      }
      let files = [];
      let imgsCount = 0;
      try {
        files = fs.readdirSync(full).slice(0, 24);
        const imgsDir = path.join(full, 'imgs');
        if (fs.existsSync(imgsDir)) {
          imgsCount = fs.readdirSync(imgsDir).filter((f) => /\.(png|jpe?g|webp|gif)$/i.test(f)).length;
        }
      } catch {
        // ignore
      }
      return {
        content: [{ type: 'text', text: 'OK' }],
        structuredContent: {
          ok: true,
          path: full,
          mdFile,
          text: mdText ? mdText.slice(0, 16000) : '（当前草稿目录未找到 article.md / draft.md）',
          truncated: mdText.length > 16000,
          coverDataUrl,
          coverName,
          files,
          imgsCount,
        },
      };
    }

    if (action === 'open_draft_dir') {
      const rel = String(args.draftPath || '').replace(/^[/\\]+/, '');
      const full = resolveDraftDir(rel);
      if (!full) {
        return {
          content: [{ type: 'text', text: '草稿目录不存在' }],
          structuredContent: { ok: false, error: `找不到目录: ${rel}` },
        };
      }
      try {
        if (process.platform === 'win32') {
          await execFileAsync('explorer.exe', [full], { windowsHide: true }).catch(() => {});
        } else if (process.platform === 'darwin') {
          await execFileAsync('open', [full]);
        } else {
          await execFileAsync('xdg-open', [full]);
        }
        return {
          content: [{ type: 'text', text: 'Opened' }],
          structuredContent: { ok: true, path: full },
        };
      } catch (err) {
        return {
          content: [{ type: 'text', text: '打开目录失败' }],
          structuredContent: { ok: false, error: String(err?.message || err) },
        };
      }
    }

    if (action === 'check_draft') {
      const rel = String(args.draftPath || '').replace(/^[/\\]+/, '');
      const full = resolveDraftDir(rel);
      if (!full) {
        return {
          content: [{ type: 'text', text: '草稿目录不存在' }],
          structuredContent: { ok: false, output: `找不到目录: ${rel}` },
        };
      }
      const r1 = await runPython(['tools/check-readability.py', full]);
      const r2 = await runPython(['tools/check-cover-safe.py', full]);
      const combined = `${r1.output.trim()}\n\n${r2.output.trim()}`.trim();
      const ok = Boolean(r1.ok && r2.ok);
      return {
        content: [{ type: 'text', text: ok ? 'Checked' : 'Check failed' }],
        structuredContent: { ok, output: combined },
      };
    }

    if (action === 'publish_draft') {
      const rel = String(args.draftPath || '').replace(/^[/\\]+/, '');
      const full = resolveDraftDir(rel);
      if (!full) {
        return {
          content: [{ type: 'text', text: '草稿目录不存在' }],
          structuredContent: { ok: false, output: `找不到目录: ${rel}` },
        };
      }
      const pyArgs = ['tools/finalize.py', full, '--publish'];
      const updateId = String(args.updateDraft || '').trim();
      if (updateId) pyArgs.push('--update-draft', updateId);
      const r = await runPython(pyArgs, 150000);
      await runPython(['tools/workbench-db.py', 'export'], 20000);
      return {
        content: [{ type: 'text', text: r.ok ? 'Published' : 'Publish failed' }],
        structuredContent: r,
      };
    }

    if (action === 'pull_analytics') {
      const lim = Math.max(5, Math.min(100, Number(args.limit) || 30));
      const r = await runPython(
        ['skills/wechat-content-analysis/scripts/pull_and_analyze_mp.py', '--limit', String(lim)],
        120000,
      );
      return {
        content: [{ type: 'text', text: r.ok ? 'Analytics updated' : 'Analytics failed' }],
        structuredContent: r,
      };
    }

    if (action === 'refresh_hotlist') {
      const r = await runPython(['tools/gen-materials.py'], 60000);
      return {
        content: [{ type: 'text', text: r.ok ? 'Refreshed' : 'Failed' }],
        structuredContent: r,
      };
    }

    if (action === 'refresh_db') {
      const r = await runPython(['tools/workbench-db.py', 'export'], 20000);
      return {
        content: [{ type: 'text', text: r.ok ? 'Refreshed' : 'Failed' }],
        structuredContent: r,
      };
    }

    return {
      content: [{ type: 'text', text: 'Unknown action' }],
      structuredContent: { ok: false, error: `Unknown action: ${action}` },
    };
  }

  throw new Error(`Unknown tool: ${name}`);
});

const transport = new StdioServerTransport();
await server.connect(transport);
