import {
  App,
  applyDocumentTheme,
  applyHostStyleVariables,
} from '@modelcontextprotocol/ext-apps';

const app = new App({ name: '公众号工作台', version: '0.2.0' }, {});

const uiState = {
  loading: true,
  busyAction: '',
  busyKey: '',
  tab: 'skills',
  query: '',
  stageFilter: 'all',
  platformFilter: '',
  topicFilter: 'all',
  draftFilter: 'all',
  confirmPublishPath: '',
  data: null,
  caps: {},
  draftReports: {},
  analyticsOutput: '',
  drawer: null,
  toast: '',
};

let toastTimer = null;
let isComposing = false;

function showToast(msg) {
  uiState.toast = msg;
  render();
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    uiState.toast = '';
    render();
  }, 2400);
}

async function copyText(text, okMsg = '已复制') {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
      return;
    }
  } catch {
    // fallback
  }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
    showToast(okMsg);
  } catch {
    showToast('复制失败，请手动复制');
  } finally {
    document.body.removeChild(ta);
  }
}

async function sendToChat(text) {
  if (!uiState.caps?.message) {
    await copyText(text, '全局页面不支持直发，已复制指令');
    return;
  }
  try {
    await app.sendMessage({ role: 'user', content: [{ type: 'text', text }] });
    showToast('已发送到当前对话');
  } catch {
    await copyText(text, '发送失败，已复制指令');
  }
}

async function openExternal(url) {
  if (!url) return;
  if (uiState.caps?.openLinks) {
    try {
      await app.openLink({ url });
      return;
    } catch {
      // fallback
    }
  }
  await copyText(url, '已复制链接');
}

async function loadWorkbenchState(silent = false) {
  if (!silent) {
    uiState.loading = true;
    render();
  }
  try {
    const res = await app.callServerTool({ name: 'app_get_state', arguments: {} });
    if (res?.structuredContent) {
      uiState.data = res.structuredContent;
      const plats = uiState.data.hotlist?.platforms || [];
      if (!uiState.platformFilter || !plats.includes(uiState.platformFilter)) {
        uiState.platformFilter = plats[0] || '';
      }
    }
  } catch (err) {
    showToast(`数据读取失败：${err?.message || err}`);
  } finally {
    uiState.loading = false;
    render();
  }
}

async function runAction(action, extra = {}) {
  uiState.busyAction = action;
  uiState.busyKey = extra.draftPath || extra.skillPath || '';
  render();
  try {
    const res = await app.callServerTool({
      name: 'app_run_action',
      arguments: { action, ...extra },
    });
    const sc = res?.structuredContent || {};
    if (action === 'read_skill') {
      if (sc.ok) {
        uiState.drawer = {
          kind: 'skill',
          title: extra.title || 'SKILL.md',
          slug: extra.slug || '',
          path: sc.path || '',
          prompt: extra.prompt || '',
          text: sc.text + (sc.truncated ? '\n\n...（完整内容请打开原文件）' : ''),
        };
      } else {
        showToast(sc.error || '无法读取文档');
      }
    } else if (action === 'preview_draft') {
      if (sc.ok) {
        uiState.drawer = {
          kind: 'draft',
          title: extra.title || '草稿预览',
          path: sc.path || '',
          mdFile: sc.mdFile || '',
          coverDataUrl: sc.coverDataUrl || '',
          coverName: sc.coverName || '',
          files: sc.files || [],
          imgsCount: sc.imgsCount || 0,
          text: sc.text + (sc.truncated ? '\n\n...（正文较长，已截断前 16000 字符）' : ''),
        };
      } else {
        showToast(sc.error || '无法读取草稿');
      }
    } else if (action === 'open_draft_dir') {
      showToast(sc.ok ? '已在资源管理器打开草稿目录' : (sc.error || '打开目录失败'));
    } else if (action === 'check_draft') {
      uiState.draftReports[extra.draftPath] = sc.output || '（无输出）';
      showToast(sc.ok ? '草稿体检完成' : '草稿体检失败，请查看下方日志');
    } else if (action === 'publish_draft') {
      uiState.confirmPublishPath = '';
      uiState.draftReports[extra.draftPath] = sc.output || (sc.ok ? '✅ 定稿推送完成' : '❌ 定稿推送失败');
      await loadWorkbenchState(true);
      showToast(sc.ok ? '定稿已推送到草稿箱' : '定稿推送失败，请查看下方日志');
    } else if (action === 'pull_analytics') {
      uiState.analyticsOutput = sc.output || (sc.ok ? '✅ 后台复盘数据拉取完成' : '❌ 拉取失败');
      await loadWorkbenchState(true);
      showToast(sc.ok ? '后台实证画像已更新' : '复盘拉取失败，请检查 Chrome 9222 登录态');
    } else if (action === 'refresh_hotlist') {
      await loadWorkbenchState(true);
      showToast(sc.ok ? '已刷新 7 路今日热榜' : '热榜刷新部分完成');
    } else if (action === 'refresh_db') {
      await loadWorkbenchState(true);
      showToast(sc.ok ? '数据已同步最新' : '刷新失败');
    }
  } catch (err) {
    showToast(`执行失败：${err?.message || err}`);
  } finally {
    uiState.busyAction = '';
    uiState.busyKey = '';
    render();
  }
}

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'value') node.value = v;
    else if (k === 'disabled') node.disabled = Boolean(v);
    else node.setAttribute(k, String(v));
  }
  for (const ch of children.flat()) {
    if (ch === null || ch === undefined || ch === false) continue;
    node.appendChild(typeof ch === 'string' || typeof ch === 'number' ? document.createTextNode(String(ch)) : ch);
  }
  return node;
}

const ICONS = {
  logo: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/><path d="M8 7h8"/><path d="M8 11h6"/></svg>',
  skills: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>',
  hotlist: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>',
  topics: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a7 7 0 0 0-4 12.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2z"/><path d="M9 21h6"/></svg>',
  drafts: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
  publishes: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>',
  search: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/></svg>',
  refresh: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>',
  copy: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect width="14" height="14" x="8" y="8" rx="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>',
  send: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m22 2-7 20-4-9-9-4Z"/><path d="M22 2 11 13"/></svg>',
  doc: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/></svg>',
  folder: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  ext: '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" x2="21" y1="14" y2="3"/></svg>',
};

function iconSpan(name) {
  return el('span', { style: 'display:inline-flex;align-items:center;', html: ICONS[name] || '' });
}

const FEATURED_SKILLS = new Set(['cover-anchor-system', 'wechat-content-analysis']);

function splitStageTitle(rawName) {
  const m = rawName.match(/^(\d+)\s+(.+)$/);
  if (m) return { num: m[1].padStart(2, '0'), title: m[2] };
  return { num: '★', title: rawName };
}

function renderMarkdownBlocks(rawText) {
  // Strip YAML frontmatter for cleaner reading
  const cleaned = rawText.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '');
  const lines = cleaned.split(/\r?\n/);
  const nodes = [];
  let inCode = false;
  let codeBuf = [];

  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (inCode) {
        nodes.push(el('pre', { class: 'md-code' }, codeBuf.join('\n')));
        codeBuf = [];
        inCode = false;
      } else {
        inCode = true;
      }
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      continue;
    }
    const t = line.trim();
    if (!t) continue;
    if (t.startsWith('### ')) nodes.push(el('div', { class: 'md-h3' }, t.slice(4)));
    else if (t.startsWith('## ')) nodes.push(el('div', { class: 'md-h2' }, t.slice(3)));
    else if (t.startsWith('# ')) nodes.push(el('div', { class: 'md-h1' }, t.slice(2)));
    else if (/^[-*+]\s+/.test(t) || /^\d+\.\s+/.test(t)) nodes.push(el('div', { class: 'md-li' }, '• ' + t.replace(/^([-*+]|\d+\.)\s+/, '')));
    else nodes.push(el('p', { class: 'md-p' }, t));
  }
  if (codeBuf.length) nodes.push(el('pre', { class: 'md-code' }, codeBuf.join('\n')));
  return nodes;
}

function renderSkillsView(data) {
  const q = uiState.query.trim().toLowerCase();
  const stages = data.stages || [];
  const extra = data.extraSkills || [];
  const canSend = Boolean(uiState.caps?.message);

  const match = (sk) => !q
    || (sk.name || '').toLowerCase().includes(q)
    || (sk.title || '').toLowerCase().includes(q)
    || (sk.desc || '').toLowerCase().includes(q);

  const makeCard = (sk) => {
    const isNew = FEATURED_SKILLS.has(sk.name);
    return el('article', { class: `skill-card ${isNew ? 'featured' : ''}` },
      el('div', { class: 'skill-card-head' },
        el('div', { class: 'skill-title' }, sk.title),
        el('div', { class: 'skill-tags' },
          isNew ? el('span', { class: 'tag new' }, '新接入') : null,
          sk.hasScripts ? el('span', { class: 'tag' }, '脚本') : null,
        ),
      ),
      el('p', { class: 'skill-desc' }, sk.desc || '暂无技能描述'),
      el('div', { class: 'skill-foot' },
        el('span', { class: 'mono-slug', title: sk.name }, sk.name),
        el('div', { class: 'skill-actions' },
          el('button', {
            class: 'btn ghost',
            title: '查看 SKILL.md 文档',
            onClick: () => runAction('read_skill', {
              skillPath: sk.path,
              title: sk.title,
              slug: sk.name,
              prompt: sk.prompt,
            }),
          }, iconSpan('doc'), '文档'),
          canSend
            ? el('button', { class: 'btn soft', onClick: () => sendToChat(sk.prompt) }, iconSpan('send'), '发送')
            : el('button', {
              class: 'btn soft',
              onClick: () => copyText(sk.prompt, `已复制 ${sk.title} 调用指令`),
            }, iconSpan('copy'), '复制指令'),
        ),
      ),
    );
  };

  const mobileStageStrip = el('div', { class: 'mobile-stages' },
    el('button', {
      class: `micro-chip ${uiState.stageFilter === 'all' ? 'active' : ''}`,
      onClick: () => { uiState.stageFilter = 'all'; render(); },
    }, '全部'),
    ...stages.map((st) => {
      const { title } = splitStageTitle(st.name);
      return el('button', {
        class: `micro-chip ${uiState.stageFilter === st.id ? 'active' : ''}`,
        onClick: () => { uiState.stageFilter = st.id; render(); },
      }, title);
    }),
    extra.length ? el('button', {
      class: `micro-chip ${uiState.stageFilter === '_extra' ? 'active' : ''}`,
      onClick: () => { uiState.stageFilter = '_extra'; render(); },
    }, `扩展 (${extra.length})`) : null,
  );

  const sections = [];
  if (uiState.stageFilter === '_extra') {
    const matched = extra.filter(match);
    sections.push(el('section', { class: 'stage-section' },
      el('div', { class: 'stage-head' },
        el('div', { class: 'stage-head-left' },
          el('span', { class: 'stage-num' }, '+'),
          el('h3', { class: 'stage-name' }, '扩展与画廊技能'),
          el('span', { class: 'stage-desc' }, '未挂载主流程的独立扩展包'),
        ),
        el('span', { class: 'tag' }, `${matched.length} 个`),
      ),
      matched.length ? el('div', { class: 'skill-grid' }, matched.map(makeCard))
        : el('div', { class: 'empty-state' }, '没有匹配的扩展技能'),
    ));
  } else {
    for (const st of stages) {
      if (uiState.stageFilter !== 'all' && uiState.stageFilter !== st.id) continue;
      const matched = (st.skills || []).filter(match);
      if (q && !matched.length) continue;
      const { num, title } = splitStageTitle(st.name);
      sections.push(el('section', { class: 'stage-section' },
        el('div', { class: 'stage-head' },
          el('div', { class: 'stage-head-left' },
            el('span', { class: 'stage-num' }, num),
            el('h3', { class: 'stage-name' }, title),
            el('span', { class: 'stage-desc' }, st.note),
          ),
          el('span', { class: 'tag' }, st.mode),
        ),
        matched.length ? el('div', { class: 'skill-grid' }, matched.map(makeCard))
          : el('div', { class: 'empty-state' }, '当前阶段暂无匹配技能'),
      ));
    }
  }

  return el('div', {},
    mobileStageStrip,
    sections.length ? sections : el('div', { class: 'empty-state' }, '未找到匹配的技能，试试换个关键词'),
  );
}

function renderHotlistView(data) {
  const hl = data.hotlist || { date: '', platforms: [], itemsByPlatform: {} };
  const plats = hl.platforms || [];
  const cur = uiState.platformFilter || plats[0] || '';
  const q = uiState.query.trim().toLowerCase();
  const rawItems = (hl.itemsByPlatform && hl.itemsByPlatform[cur]) || [];
  const items = q
    ? rawItems.filter((it) => (it.title || '').toLowerCase().includes(q) || (it.summary || '').toLowerCase().includes(q))
    : rawItems;
  const canSend = Boolean(uiState.caps?.message);

  return el('div', {},
    plats.length ? el('div', { class: 'underline-tabs' }, plats.map((p) => el('button', {
      class: `u-tab ${cur === p ? 'active' : ''}`,
      onClick: () => { uiState.platformFilter = p; render(); },
    }, p, el('span', { class: 'tag', style: 'font-size:10px' }, (hl.itemsByPlatform[p] || []).length)))) : null,
    items.length ? el('div', { class: 'feed-list' }, items.map((it) => {
      const prompt = `基于今日热点「${it.title}」（来源：${cur}${it.sourceName ? ' · ' + it.sourceName : ''}），结合「${data.account?.category || 'AI 与科技'}」定位，给我 3 个公众号高转化切入角度和 ≤26 字候选标题。`;
      const rankCls = it.rank === 1 ? 'top1' : (it.rank <= 3 ? 'top3' : '');
      return el('div', { class: 'feed-row' },
        el('div', { class: `feed-rank ${rankCls}` }, it.rank),
        el('div', { class: 'feed-body' },
          el('div', { class: 'feed-title' }, it.title),
          it.summary ? el('p', { class: 'feed-summary' }, it.summary) : null,
          (it.sourceName || it.hot) ? el('div', { class: 'feed-meta' },
            it.sourceName ? el('span', { class: 'tag accent' }, it.sourceName) : null,
            it.hot ? el('span', {}, `热度 ${it.hot}`) : null,
          ) : null,
        ),
        el('div', { class: 'feed-actions' },
          canSend
            ? el('button', { class: 'btn soft', onClick: () => sendToChat(prompt) }, iconSpan('send'), '出选题')
            : el('button', { class: 'btn soft', onClick: () => copyText(prompt, '已复制选题指令') }, iconSpan('copy'), '选题词'),
          it.url ? el('button', { class: 'btn ghost', title: '打开原文', onClick: () => openExternal(it.url) }, iconSpan('ext')) : null,
        ),
      );
    })) : el('div', { class: 'empty-state' }, q ? '没有匹配的热榜条目' : '暂无热榜数据，点击右上角刷新'),
  );
}

function renderTopicsView(data) {
  const allTopics = data.topics || [];
  const canSend = Boolean(uiState.caps?.message);
  if (!allTopics.length) return el('div', { class: 'empty-state' }, '选题库暂无候选方案');

  const q = uiState.query.trim().toLowerCase();
  const filterValues = [...new Set(allTopics.map((t) => t.track || '未分赛道'))];
  if (uiState.topicFilter !== 'all' && !filterValues.includes(uiState.topicFilter)) {
    uiState.topicFilter = 'all';
  }
  const topics = allTopics.filter((t) => {
    const tr = t.track || '未分赛道';
    if (uiState.topicFilter !== 'all' && tr !== uiState.topicFilter) return false;
    if (!q) return true;
    return (t.title || '').toLowerCase().includes(q)
      || (t.angle || '').toLowerCase().includes(q)
      || tr.toLowerCase().includes(q)
      || (t.status || '').toLowerCase().includes(q);
  });

  const filterBar = filterValues.length > 1
    ? el('div', { class: 'filter-strip' },
      el('button', {
        class: `micro-chip ${uiState.topicFilter === 'all' ? 'active' : ''}`,
        onClick: () => { uiState.topicFilter = 'all'; render(); },
      }, `全部 (${allTopics.length})`),
      ...filterValues.map((v) => el('button', {
        class: `micro-chip ${uiState.topicFilter === v ? 'active' : ''}`,
        onClick: () => { uiState.topicFilter = v; render(); },
      }, v)),
    )
    : null;

  return el('div', {},
    filterBar,
    topics.length ? el('div', { class: 'feed-list' }, topics.map((t) => {
      const prompt = `采用选题 #${t.id}「${t.title}」（赛道：${t.track || '默认'}，切入角度：${t.angle || ''}），帮我出公众号大纲并开写。`;
      return el('div', { class: 'topic-card' },
        el('div', { class: 'feed-body' },
          el('div', { class: 'feed-title' }, t.title),
          t.angle ? el('p', { class: 'feed-summary', style: '-webkit-line-clamp:3;margin-top:6px' }, t.angle) : null,
          el('div', { class: 'feed-meta' },
            el('span', { class: 'tag accent' }, t.track || '未分赛道'),
            el('span', { class: 'tag' }, t.status || 'candidate'),
            t.created_at ? el('span', {}, t.created_at) : null,
          ),
        ),
        el('div', { class: 'feed-actions' },
          canSend
            ? el('button', { class: 'btn soft', onClick: () => sendToChat(prompt) }, iconSpan('send'), '开写')
            : el('button', { class: 'btn soft', onClick: () => copyText(prompt, '已复制开写指令') }, iconSpan('copy'), '复制指令'),
        ),
      );
    })) : el('div', { class: 'empty-state' }, '没有匹配的选题，试试清空筛选或更换关键词'),
  );
}

function renderSemanticReport(output) {
  const lines = String(output || '').split(/\r?\n/).filter((l) => l.trim());
  return el('div', { class: 'report-box' }, lines.map((line) => {
    let cls = 'dim';
    if (line.includes('❌') || /error|traceback|failed/i.test(line)) cls = 'err';
    else if (line.includes('⚠️') || /warn/i.test(line)) cls = 'warn';
    else if (line.includes('✅') || /success|完成|通过/i.test(line)) cls = 'ok';
    return el('div', { class: `rep-line ${cls}` }, line);
  }));
}

function renderDraftsView(data) {
  const allDrafts = data.drafts || [];
  if (!allDrafts.length) return el('div', { class: 'empty-state' }, '创作库暂无草稿');

  const q = uiState.query.trim().toLowerCase();
  const statuses = [...new Set(allDrafts.map((d) => d.status || 'queued'))];
  if (uiState.draftFilter !== 'all' && !statuses.includes(uiState.draftFilter)) {
    uiState.draftFilter = 'all';
  }
  const drafts = allDrafts.filter((d) => {
    const st = d.status || 'queued';
    if (uiState.draftFilter !== 'all' && st !== uiState.draftFilter) return false;
    if (!q) return true;
    return (d.title || '').toLowerCase().includes(q)
      || (d.digest || '').toLowerCase().includes(q)
      || (d.track || '').toLowerCase().includes(q)
      || (d.skill || '').toLowerCase().includes(q)
      || (d.path || '').toLowerCase().includes(q);
  });

  const filterBar = statuses.length > 1
    ? el('div', { class: 'filter-strip' },
      el('button', {
        class: `micro-chip ${uiState.draftFilter === 'all' ? 'active' : ''}`,
        onClick: () => { uiState.draftFilter = 'all'; render(); },
      }, `全部 (${allDrafts.length})`),
      ...statuses.map((s) => el('button', {
        class: `micro-chip ${uiState.draftFilter === s ? 'active' : ''}`,
        onClick: () => { uiState.draftFilter = s; render(); },
      }, s)),
    )
    : null;

  return el('div', {},
    filterBar,
    drafts.length ? el('div', { class: 'feed-list' }, drafts.map((d) => {
      const dPath = d.path || '';
      const report = dPath ? uiState.draftReports[dPath] : '';
      const checking = uiState.busyAction === 'check_draft' && uiState.busyKey === dPath;
      const previewing = uiState.busyAction === 'preview_draft' && uiState.busyKey === dPath;
      const publishing = uiState.busyAction === 'publish_draft' && uiState.busyKey === dPath;
      const confirming = uiState.confirmPublishPath === dPath;
      return el('div', { class: 'draft-card' },
        el('div', { class: 'draft-top' },
          el('div', { class: 'feed-body' },
            el('div', { class: 'feed-title' }, d.title || '(未命名草稿)'),
            d.digest ? el('p', { class: 'feed-summary' }, d.digest) : null,
            el('div', { class: 'feed-meta' },
              el('span', { class: 'tag ok' }, d.status || 'queued'),
              el('span', { class: 'tag accent' }, d.track || '未分赛道'),
              d.skill ? el('span', { class: 'tag' }, d.skill) : null,
              d.word_count ? el('span', {}, `${d.word_count} 字`) : null,
              d.images_count ? el('span', {}, `${d.images_count} 图`) : null,
              d.updated_at ? el('span', {}, d.updated_at) : null,
              dPath ? el('span', { class: 'mono-slug' }, dPath) : null,
            ),
          ),
          el('div', { class: 'feed-actions', style: 'flex-wrap:wrap;justify-content:flex-end' },
            dPath ? el('button', {
              class: 'btn soft',
              disabled: previewing,
              onClick: () => runAction('preview_draft', { draftPath: dPath, title: d.title || '草稿预览' }),
            }, iconSpan('doc'), previewing ? '读取中…' : '预览') : null,
            dPath ? el('button', {
              class: 'btn ghost',
              title: '在资源管理器中打开草稿目录',
              onClick: () => runAction('open_draft_dir', { draftPath: dPath }),
            }, iconSpan('folder'), '目录') : null,
            dPath ? el('button', {
              class: 'btn',
              disabled: checking,
              onClick: () => runAction('check_draft', { draftPath: dPath }),
            }, checking ? '体检中…' : '一键体检') : null,
            dPath ? (confirming
              ? el('button', {
                class: 'btn primary',
                disabled: publishing,
                onClick: () => runAction('publish_draft', { draftPath: dPath }),
              }, publishing ? '推送中…' : '确认定稿推送')
              : el('button', {
                class: 'btn primary',
                disabled: publishing,
                onClick: () => { uiState.confirmPublishPath = dPath; render(); },
              }, publishing ? '推送中…' : '定稿推送')) : null,
            confirming ? el('button', {
              class: 'btn ghost',
              onClick: () => { uiState.confirmPublishPath = ''; render(); },
            }, '取消') : null,
            dPath ? el('button', {
              class: 'btn ghost',
              title: '复制定稿发布命令',
              onClick: () => copyText(`python tools/finalize.py ${dPath} --publish`, '已复制定稿发布命令'),
            }, iconSpan('copy')) : null,
          ),
        ),
        report ? renderSemanticReport(report) : null,
      );
    })) : el('div', { class: 'empty-state' }, '没有匹配的草稿，试试换个关键词'),
  );
}

function renderPublishesView(data) {
  const allPubs = data.publishes || [];
  const draftMap = new Map((data.drafts || []).map((d) => [d.id, d]));
  const q = uiState.query.trim().toLowerCase();
  const pubs = q
    ? allPubs.filter((p) => {
      const mediaId = p.wechat_media_id || p.media_id || '';
      const draftTitle = draftMap.get(p.draft_id)?.title || '';
      return String(p.id || '').includes(q)
        || String(p.draft_id || '').includes(q)
        || draftTitle.toLowerCase().includes(q)
        || (p.note || '').toLowerCase().includes(q)
        || (p.account || '').toLowerCase().includes(q)
        || mediaId.toLowerCase().includes(q);
    })
    : allPubs;
  const emp = data.empirical;
  const pulling = uiState.busyAction === 'pull_analytics';
  const cdpCmd = '& "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe" --remote-debugging-port=9222';
  const pullCmd = 'python skills/wechat-content-analysis/scripts/pull_and_analyze_mp.py --limit 30';

  const empBlock = emp
    ? el('div', {},
      el('div', { class: 'stage-head' },
        el('div', { class: 'stage-head-left' },
          el('h3', { class: 'stage-name' }, '后台实证画像'),
          el('span', { class: 'tag ok' }, `更新于 ${emp.updated_at || '-'}`),
        ),
        el('button', {
          class: 'btn primary',
          disabled: pulling,
          onClick: () => runAction('pull_analytics', { limit: 30 }),
        }, iconSpan('refresh'), pulling ? '拉取中…' : '一键拉取最近 30 篇复盘'),
      ),
      el('div', { class: 'kpi-grid' },
        el('div', { class: 'kpi-card' }, el('div', { class: 'kpi-label' }, '常态阅读基线'), el('div', { class: 'kpi-val' }, emp.empirical_rules?.baseline_reads ?? '-')),
        el('div', { class: 'kpi-card' }, el('div', { class: 'kpi-label' }, '5× 黑马线'), el('div', { class: 'kpi-val' }, emp.empirical_rules?.dark_horse_threshold_5x ?? '-')),
        el('div', { class: 'kpi-card' }, el('div', { class: 'kpi-label' }, '昨日阅读'), el('div', { class: 'kpi-val' }, emp.account_macro?.yesterday_read ?? '-')),
        el('div', { class: 'kpi-card' }, el('div', { class: 'kpi-label' }, '总粉丝数'), el('div', { class: 'kpi-val' }, emp.account_macro?.cumulate_user ?? '-')),
      ),
      uiState.analyticsOutput ? renderSemanticReport(uiState.analyticsOutput) : null,
    )
    : el('div', { class: 'guide-card' },
      el('h3', { class: 'guide-title' }, '开启后台数据复盘闭环'),
      el('div', { class: 'page-sub' }, '拉取最近 30 篇发表数据，自动计算完读率、看一看推荐流占比与爆发倍率，沉淀到 workbench/account_empirical_profile.json 反哺下次选题。'),
      el('ol', { class: 'guide-steps' },
        el('li', {}, '带调试端口启动 Chrome 并登录公众号后台： ', el('span', { class: 'code-inline' }, cdpCmd)),
        el('li', {}, '直接点击下方「一键拉取复盘」或手动运行： ', el('span', { class: 'code-inline' }, pullCmd)),
      ),
      el('div', { style: 'display:flex;gap:8px;margin-top:12px;flex-wrap:wrap' },
        el('button', {
          class: 'btn primary',
          disabled: pulling,
          onClick: () => runAction('pull_analytics', { limit: 30 }),
        }, iconSpan('refresh'), pulling ? '拉取中…' : '一键拉取最近 30 篇复盘'),
        el('button', { class: 'btn', onClick: () => copyText(cdpCmd, '已复制 Chrome 启动命令') }, iconSpan('copy'), '复制 Chrome 命令'),
        el('button', { class: 'btn ghost', onClick: () => copyText(pullCmd, '已复制复盘命令') }, iconSpan('copy'), '复制脚本命令'),
      ),
      uiState.analyticsOutput ? renderSemanticReport(uiState.analyticsOutput) : null,
    );

  const pubList = pubs.length
    ? el('div', { class: 'feed-list' }, pubs.map((p) => {
      const mediaId = p.wechat_media_id || p.media_id || '';
      const draftTitle = draftMap.get(p.draft_id)?.title || '';
      const headText = draftTitle
        ? `发布 #${p.id} · ${draftTitle}`
        : `发布 #${p.id} · 草稿 #${p.draft_id}`;
      return el('div', { class: 'feed-row' },
        el('div', { class: 'feed-body' },
          el('div', { class: 'feed-title' }, headText),
          p.note ? el('p', { class: 'feed-summary' }, p.note) : null,
          el('div', { class: 'feed-meta' },
            el('span', { class: 'tag accent' }, p.account || '默认槽位'),
            el('span', { class: 'tag ok' }, `${p.method || 'draft'} · ${p.status || 'uploaded'}`),
            p.created_at ? el('span', {}, p.created_at) : null,
            mediaId ? el('span', { class: 'mono-slug', title: mediaId }, mediaId) : null,
          ),
        ),
        mediaId ? el('div', { class: 'feed-actions' },
          el('button', {
            class: 'btn soft',
            onClick: () => copyText(`--update-draft ${mediaId}`, '已复制原地更新参数'),
          }, iconSpan('copy'), '原地更新参数'),
        ) : null,
      );
    }))
    : el('div', { class: 'empty-state' }, q ? '没有匹配的发布记录' : '暂无发布记录');

  return el('div', {},
    empBlock,
    el('div', { class: 'stage-head', style: 'margin-top:8px' },
      el('div', { class: 'stage-head-left' },
        el('h3', { class: 'stage-name' }, '发布记录'),
        el('span', { class: 'tag' }, `${pubs.length} 条`),
      ),
    ),
    pubList,
  );
}

const TAB_META = {
  skills: { title: '技能包', sub: '按创作流水线 12 个阶段组织的全部可用技能' },
  hotlist: { title: '每日热榜', sub: '实时聚合 AI·热点 / AI·资讯与全网 5 大平台榜单' },
  topics: { title: '选题库', sub: '待选角度方案与切入思路' },
  drafts: { title: '创作库', sub: '草稿进度与一键质量/封面安全区体检' },
  publishes: { title: '发布与复盘', sub: '草稿箱回执、原地更新参数与后台实证画像' },
};

function render() {
  const activeEl = document.activeElement;
  const keepSearchFocus = activeEl && activeEl.classList && activeEl.classList.contains('search-input');
  const selStart = keepSearchFocus ? activeEl.selectionStart : null;
  const selEnd = keepSearchFocus ? activeEl.selectionEnd : null;

  const root = document.getElementById('root');
  root.innerHTML = '';

  const d = uiState.data;
  const acct = d?.account || {};
  const sum = d?.summary || {};
  const stages = d?.stages || [];
  const extra = d?.extraSkills || [];

  const navItems = [
    { key: 'skills', label: '技能包', count: sum.pipelineSkills },
    { key: 'hotlist', label: '每日热榜', count: d?.hotlist?.platforms?.length ? `${d.hotlist.platforms.length}` : '' },
    { key: 'topics', label: '选题库', count: sum.topicsCount },
    { key: 'drafts', label: '创作库', count: sum.draftsCount },
    { key: 'publishes', label: '发布与复盘', count: sum.publishesCount },
  ];

  // Desktop Left Sidebar
  const sidebar = el('aside', { class: 'sidebar' },
    el('div', { class: 'sb-brand' },
      el('div', { class: 'logo-mark', html: ICONS.logo }),
      el('div', { style: 'min-width:0' },
        el('div', { class: 'brand-name' }, '公众号工作台'),
        el('div', { class: 'brand-meta' }, [acct.accountName, acct.category].filter(Boolean).join(' · ') || '全流程创作面板'),
      ),
    ),
    el('div', { class: 'sb-section-label' }, '工作台'),
    el('nav', { class: 'sb-nav' }, navItems.map((n) => el('button', {
      class: `sb-item ${uiState.tab === n.key ? 'active' : ''}`,
      onClick: () => { uiState.tab = n.key; uiState.query = ''; uiState.confirmPublishPath = ''; render(); },
    },
      el('span', { class: 'sb-item-left' }, iconSpan(n.key), n.label),
      n.count !== undefined && n.count !== '' ? el('span', { class: 'sb-count' }, n.count) : null,
    ))),
    uiState.tab === 'skills' && stages.length ? el('div', { class: 'sb-section-label', style: 'margin-top:6px' }, '流水线阶段') : null,
    uiState.tab === 'skills' && stages.length ? el('div', { class: 'sb-stages' },
      el('button', {
        class: `sb-stage-btn ${uiState.stageFilter === 'all' ? 'active' : ''}`,
        onClick: () => { uiState.stageFilter = 'all'; render(); },
      }, el('span', { class: 'sb-stage-label' }, el('span', { class: 'sb-stage-dot' }), '全部阶段'), el('span', { class: 'sb-count' }, sum.pipelineSkills || 0)),
      ...stages.map((st) => {
        const { num, title } = splitStageTitle(st.name);
        return el('button', {
          class: `sb-stage-btn ${uiState.stageFilter === st.id ? 'active' : ''}`,
          onClick: () => { uiState.stageFilter = st.id; render(); },
        },
          el('span', { class: 'sb-stage-label' }, el('span', { class: 'sb-stage-dot' }), `${num} ${title}`),
          el('span', { class: 'sb-count' }, st.skills?.length || 0),
        );
      }),
      extra.length ? el('button', {
        class: `sb-stage-btn ${uiState.stageFilter === '_extra' ? 'active' : ''}`,
        onClick: () => { uiState.stageFilter = '_extra'; render(); },
      }, el('span', { class: 'sb-stage-label' }, el('span', { class: 'sb-stage-dot' }), '扩展技能库'), el('span', { class: 'sb-count' }, extra.length)) : null,
    ) : el('div', { style: 'flex:1 1 auto' }),
    el('div', { class: 'sb-footer' },
      el('span', { class: 'sb-foot-text' }, sum.hotlistDate ? `热榜 ${sum.hotlistDate}` : '本地工作区已连接'),
      el('button', {
        class: 'btn ghost',
        disabled: uiState.busyAction === 'refresh_db',
        title: '同步工作区最新数据',
        onClick: () => runAction('refresh_db'),
      }, iconSpan('refresh')),
    ),
  );

  // Mobile / Aux Pane Compact Header
  const mobileHeader = el('header', { class: 'mobile-header' },
    el('div', { class: 'mobile-top' },
      el('div', { style: 'display:flex;align-items:center;gap:8px;min-width:0' },
        el('div', { class: 'logo-mark', style: 'width:24px;height:24px;border-radius:7px', html: ICONS.logo }),
        el('div', { class: 'brand-name', style: 'font-size:13.5px' }, '公众号工作台'),
        acct.category ? el('span', { class: 'tag accent' }, acct.category) : null,
      ),
      el('button', {
        class: 'btn ghost',
        disabled: uiState.busyAction === 'refresh_db',
        onClick: () => runAction('refresh_db'),
      }, iconSpan('refresh'), '同步'),
    ),
    el('nav', { class: 'mobile-nav' }, navItems.map((n) => el('button', {
      class: `mobile-tab ${uiState.tab === n.key ? 'active' : ''}`,
      onClick: () => { uiState.tab = n.key; uiState.query = ''; uiState.confirmPublishPath = ''; render(); },
    }, n.label))),
  );

  // Right Main Header
  const meta = TAB_META[uiState.tab] || TAB_META.skills;
  const searchPlaceholders = {
    skills: '搜索技能、用途或关键词…',
    hotlist: '筛选当前榜单标题或摘要…',
    topics: '搜索选题标题、切入角度或赛道…',
    drafts: '搜索草稿标题、摘要、技能或路径…',
    publishes: '搜索发布编号、备注、账号或 media_id…',
  };
  const stageTopbar = el('div', { class: 'stage-topbar' },
    el('div', { class: 'page-title-wrap' },
      el('h1', { class: 'page-title' },
        meta.title,
        uiState.tab === 'hotlist' && d?.hotlist?.date ? el('span', { class: 'tag accent' }, d.hotlist.date) : null,
        uiState.tab === 'skills' && sum.totalSkills ? el('span', { class: 'tag' }, `共 ${sum.totalSkills} 个`) : null,
      ),
      el('p', { class: 'page-sub' }, meta.sub),
    ),
    el('div', { class: 'topbar-right' },
      el('div', { class: 'search-box' },
        iconSpan('search'),
        el('input', {
          class: 'search-input',
          type: 'text',
          placeholder: searchPlaceholders[uiState.tab] || '搜索…',
          value: uiState.query,
          onCompositionStart: () => { isComposing = true; },
          onCompositionEnd: (e) => { isComposing = false; uiState.query = e.target.value; render(); },
          onInput: (e) => { uiState.query = e.target.value; if (!isComposing) render(); },
        }),
        uiState.query ? el('button', { class: 'search-clear', onClick: () => { uiState.query = ''; render(); } }, '×') : null,
      ),
      uiState.tab === 'hotlist' ? el('button', {
        class: 'btn primary',
        disabled: uiState.busyAction === 'refresh_hotlist',
        onClick: () => runAction('refresh_hotlist'),
      }, iconSpan('refresh'), uiState.busyAction === 'refresh_hotlist' ? '抓取中…' : '刷新 7 路热榜') : null,
    ),
  );

  let bodyNode;
  if (uiState.loading && !d) {
    bodyNode = el('div', { class: 'empty-state' }, '正在加载工作台数据…');
  } else if (!d) {
    bodyNode = el('div', { class: 'empty-state' }, '未能读取工作台数据，请点击刷新重试');
  } else if (uiState.tab === 'skills') {
    bodyNode = renderSkillsView(d);
  } else if (uiState.tab === 'hotlist') {
    bodyNode = renderHotlistView(d);
  } else if (uiState.tab === 'topics') {
    bodyNode = renderTopicsView(d);
  } else if (uiState.tab === 'drafts') {
    bodyNode = renderDraftsView(d);
  } else {
    bodyNode = renderPublishesView(d);
  }

  const workspace = el('div', { class: 'workspace' },
    stageTopbar,
    el('main', { class: 'content-scroll' }, bodyNode),
  );

  root.appendChild(el('div', { class: 'shell' }, mobileHeader, sidebar, workspace));

  // Slide-over Skill Doc / Draft Preview Drawer
  if (uiState.drawer) {
    const canSend = Boolean(uiState.caps?.message);
    const dr = uiState.drawer;
    root.appendChild(el('div', {
      class: 'drawer-mask',
      onClick: (e) => { if (e.target.classList.contains('drawer-mask')) { uiState.drawer = null; render(); } },
    },
      el('div', { class: 'drawer' },
        el('div', { class: 'drawer-head' },
          el('div', { style: 'min-width:0' },
            el('div', { class: 'skill-title', style: 'font-size:15px' }, dr.title),
            el('div', { class: 'mono-slug', style: 'margin-top:3px' }, dr.path),
          ),
          el('div', { style: 'display:flex;gap:6px;flex:0 0 auto' },
            dr.kind === 'draft'
              ? el('button', {
                class: 'btn soft',
                onClick: () => copyText(dr.text, '已复制草稿正文'),
              }, iconSpan('copy'), '复制正文')
              : null,
            dr.prompt ? el('button', {
              class: 'btn primary',
              onClick: () => canSend ? sendToChat(dr.prompt) : copyText(dr.prompt, '已复制调用指令'),
            }, canSend ? '发到对话' : '复制指令') : null,
            el('button', { class: 'btn', onClick: () => { uiState.drawer = null; render(); } }, '关闭'),
          ),
        ),
        el('div', { class: 'drawer-body' },
          dr.coverDataUrl ? el('div', { class: 'drawer-cover-wrap' },
            el('img', { class: 'drawer-cover', src: dr.coverDataUrl, alt: dr.coverName || 'cover' }),
            el('div', { class: 'drawer-cover-meta' },
              el('span', { class: 'tag accent' }, dr.coverName || '封面图'),
              dr.mdFile ? el('span', { class: 'tag' }, dr.mdFile) : null,
              dr.imgsCount ? el('span', { class: 'tag ok' }, `配图 ${dr.imgsCount} 张`) : null,
            ),
          ) : null,
          renderMarkdownBlocks(dr.text),
        ),
      ),
    ));
  }

  if (uiState.toast) {
    root.appendChild(el('div', { class: 'toast' }, uiState.toast));
  }

  if (keepSearchFocus) {
    const inp = root.querySelector('.search-input');
    if (inp) {
      inp.focus();
      if (selStart !== null && selEnd !== null) {
        try { inp.setSelectionRange(selStart, selEnd); } catch {}
      }
    }
  }
}

app.ontoolinput = ({ arguments: args }) => {
  if (args?.tab) uiState.tab = args.tab;
  if (typeof args?.query === 'string') uiState.query = args.query;
  render();
};

app.ontoolresult = (result) => {
  const sc = result?.structuredContent;
  if (sc?.initialTab) uiState.tab = sc.initialTab;
  if (typeof sc?.initialQuery === 'string') uiState.query = sc.initialQuery;
  render();
};

app.onhostcontextchanged = (ctx) => {
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
};

async function boot() {
  render();
  await app.connect();
  const ctx = app.getHostContext();
  if (ctx?.theme) {
    applyDocumentTheme(ctx.theme);
    document.documentElement.dataset.theme = ctx.theme;
  }
  if (ctx?.styles?.variables) applyHostStyleVariables(ctx.styles.variables);
  uiState.caps = app.getHostCapabilities() || {};
  await loadWorkbenchState();
}

boot().catch((err) => {
  uiState.loading = false;
  showToast(`初始化失败：${err?.message || err}`);
});
