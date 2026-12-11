/* 工大 Compass · local-first interface. Open-source icon and search credits in /licenses.txt. */
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeURL = v => { try { const u = new URL(v); return /^https?:$/.test(u.protocol) ? u.href : ''; } catch { return ''; } };
const icon = (name, cls = '') => `<svg class="icon ${esc(cls)}" aria-hidden="true"><use href="./icons.svg#${esc(name)}"></use></svg>`;
const cfg={overview:['今日概览'],campus:['校园资讯'],projects:['GitHub 精选'],competitions:['竞赛雷达'],frontier:['科技前沿'],saved:['我的收藏'],sources:['信息源']};
const kinds = {campus:['校园资讯','graduation-cap'],projects:['GitHub 精选','github'],competitions:['竞赛雷达','trophy'],frontier:['科技前沿','orbit']};
let state = {data:null,view:Object.hasOwn(cfg,location.hash.slice(1))?location.hash.slice(1):'overview',query:'',filter:'全部',limit:60,refreshing:false,saved:{},fuse:null}, toastTimer, installPrompt, drawerFocus;
try { state.saved = JSON.parse(localStorage.getItem('compass-saved') || '{}') || {}; } catch {}
const key = (type,item) => `${type}:${item.id || item.url || item.title || item.repo}`;
const isSaved = (type,item) => !!state.saved[key(type,item)];
const list = type => Array.isArray(state.data?.[type]) ? state.data[type] : [];
const asText = v => Array.isArray(v) ? v.join(' · ') : String(v ?? '');
const dateObj = v => {if(!v)return null; const d=new Date(v); return Number.isNaN(+d)?null:d;};
const date = (v, full=false) => {const d=dateObj(v);return d?new Intl.DateTimeFormat('zh-CN',{timeZone:'Asia/Shanghai',month:'2-digit',day:'2-digit',...(full?{year:'numeric',hour:'2-digit',minute:'2-digit',hour12:false}:{})}).format(d):'日期待核实';};
const num = v => Number(v || 0).toLocaleString('en-US');
const starNum = v => Number(v)>=1000?`${(Number(v)/1000).toFixed(Number(v)>=100000?0:1)}k`:num(v);
const badge = (label,cls='') => `<span class="tag ${cls}">${esc(label || '资讯')}</span>`;
const statusBadge = v => {const t=asText(v)||'待核实';return `<span class="status ${/报名中|开放|进行中|^ok$/.test(t)?'open':/核实|失败|错误|^error$/.test(t)?'verify':/练习/.test(t)?'practice':''}"><span class="status-dot"></span>${esc(t)}</span>`;};
const saveBtn = (type,item) => `<button class="save-mini ${isSaved(type,item)?'is-saved':''}" data-action="save" data-kind="${type}" data-id="${esc(key(type,item))}" aria-label="${isSaved(type,item)?'取消收藏':'收藏'}：${esc(articleTitle(item))}" title="${isSaved(type,item)?'取消收藏':'收藏'}">${icon('bookmark')}</button>`;
const itemAttrs = (type,item) => `data-action="detail" data-kind="${type}" data-id="${esc(key(type,item))}" tabindex="0" role="button" aria-label="查看${esc(articleTitle(item))}详情"`;
const sectionLink = (view,label='查看全部') => `<button class="section-link" data-action="navigate" data-view="${view}">${label}</button>`;
const sourceName = item => list('sources').find(s=>s.id===item.sourceId)?.name || item.source || '公开信息源';
const empty = (title='暂时没有内容',description='可以尝试其他分类，或点击更新重新获取。',name='search') => `<div class="empty-state"><div class="empty-icon">${icon(name)}</div><h2>${esc(title)}</h2><p>${esc(description)}</p></div>`;
const coverage = () => `<p class="coverage-note">${icon('info')}<span>报名条件、截止日期与通知变更请以官方原文为准。<button data-action="navigate" data-view="sources">查看信息源</button></span></p>`;
const clockZone = 'Asia/Shanghai';
const dayStamp = value => new Intl.DateTimeFormat('en-CA',{timeZone:clockZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(value);
const articleTitle = item => {
  const title = item.title || item.name || item.repo || '';
  return typeof item.date==='string' && item.date && title.startsWith(item.date.slice(0,10)) ? title.slice(10).trim() || title : title;
};
function conciseTime(value){
  const d=dateObj(value);
  if(!d) return '尚未更新';
  const time=new Intl.DateTimeFormat('zh-CN',{timeZone:clockZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);
  return (dayStamp(d)===dayStamp(new Date())?'今天 ':date(d)+' ')+time+' 更新';
}
function campusItem(item,full=false){
  const tone=/学习|教务|教学/.test(item.category)?'blue':/科研|学术/.test(item.category)?'violet':/竞赛|就业/.test(item.category)?'gold':'mint';
  const summary=full&&item.summary&&!/^来自.*的公开信息，具体要求请查看官方原文/.test(item.summary);
  return `<article class="news-item" ${itemAttrs('campus',item)}>
    <div class="news-content">
      <div class="news-topline">${badge(item.category||'校园动态',tone)}<h3>${esc(articleTitle(item))}</h3></div>
      ${summary?`<p class="news-summary">${esc(item.summary)}</p>`:''}
      <div class="news-meta"><span>${esc(sourceName(item))}</span><i></i><time>${date(item.date)}</time></div>
    </div>${saveBtn('campus',item)}</article>`;
}
function deadlineLabel(item,full=false){
  const v=item.campusDeadline||item.deadline;
  if(!v) return /已结束|已截止|关注下届/.test(item.status)?'请关注下一届通知':'截止时间待确认';
  if(!/^\d{4}-\d\d-\d\d/.test(v)||!dateObj(v))return full?String(v):esc(v);
  const d=dateObj(v);
  const fmt=new Intl.DateTimeFormat('zh-CN',{timeZone:clockZone,month:'long',day:'numeric',...(full||dayStamp(d).slice(0,4)!==dayStamp(new Date()).slice(0,4)?{year:'numeric'}:{}),...(/T\d\d:\d\d/.test(v)?{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}:{})});
  return (full&&item.campusDeadline?'校内 ':item.id==='lanqiao-software-next'?'全国 ':'')+fmt.format(d)+(item.startAt===v?' 开始':' 截止');
}
function contestIcon(item){
  const topic=item.category+' '+item.title;
  const [glyph,tone]=/人工智能|AI|模型/.test(topic)?['sparkles','violet']:/程序|编程|算法|软件/.test(topic)?['code-2','blue']:/数学|研究/.test(topic)?['layers','mint']:['trophy','gold'];
  return `<span class="competition-icon ${tone}">${icon(glyph)}</span>`;
}
function competitionMini(item){
  return `<article class="competition-mini" ${itemAttrs('competitions',item)}>
    ${contestIcon(item)}
    <div class="competition-mini-content"><h3>${esc(item.title)}</h3>
      <div class="competition-mini-meta">${statusBadge(item.status)}<span>${deadlineLabel(item)}</span></div>
    </div></article>`;
}
function section(title,name,view){
  return `<div class="section-heading"><h2 class="panel-title">${icon(name)}${title}</h2>${sectionLink(view)}</div>`;
}
function hero(){
  const now=new Date(),hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:clockZone,hour:'2-digit',hourCycle:'h23'}).format(now));
  const greeting=hour<5?'夜深了':hour<11?'早上好':hour<14?'中午好':hour<18?'下午好':'晚上好';
  const today=dayStamp(now),since=dayStamp(new Date(+now-6*86400000));
  const recent=list('campus').filter(item=>typeof item.date==='string'&&item.date.slice(0,10)>=since&&item.date.slice(0,10)<=today).length;
  const open=list('competitions').filter(i=>['报名中','进行中','开放报名'].includes(i.status)).length;
  const calendar=new Intl.DateTimeFormat('zh-CN',{timeZone:clockZone,year:'numeric',month:'long',day:'numeric'}).format(now);
  const weekday=new Intl.DateTimeFormat('zh-CN',{timeZone:clockZone,weekday:'long'}).format(now);
  return `<section class="hero">
    <div class="hero-content">
      <div class="hero-date">${icon('calendar-days')} ${calendar} <span>${weekday}</span></div>
      <h2>${greeting}，工大人！</h2>
      <div class="hero-digest"><span>近 7 天新增 <b>${recent}</b> 条校园资讯</span>${open?`<span><span class="join">，</span><b>${open}</b> 项竞赛正在进行</span>`:''}</div>
    </div>
  </section>`;
}
// Small, independent spot illustrations. Each tile is a link to its own collection.
const spots={
  campus:`<path d="M26 36v17q20 17 41 0V36" fill="#41b994"/><path d="M26 37v16q10 8 21 8V40" fill="#078a70"/>
    <path d="M11 33v4l35 16 36-16v-4Z" fill="#047c61"/><path d="m11 33 35-16 36 16-36 16Z" fill="url(#shade-campus)"/>
    <path d="m46 33 22 8v17" fill="none" stroke="#fff1b4" stroke-width="2.4" stroke-linejoin="round"/>
    <ellipse cx="46" cy="33" rx="4.1" ry="2.2" fill="#ffefae"/><path d="M65 63q3-20 6 0Z" fill="#ffc15b"/><circle cx="68" cy="54" r="2.7" fill="#ffd782"/>`,
  projects:`<circle cx="47" cy="41" r="26.5" fill="#4076c0"/><circle cx="47" cy="39" r="26.5" fill="url(#shade-projects)"/>
    <path d="M33 26q3 0 8 3a25 25 0 0 1 13 0q5-3 8-3 1 4 0 8 4 5 1 12-2 5-11 6 2 2 2 6v7a26 26 0 0 1-13 0v-5q-8 2-10-4-1-2-4-4-1-1 1-1 4 .3 6 4 3 3 7 1 .3-3 2-4-10-1-12-7-2-6 2-11-1.5-4 0-8Z" fill="#f5fbff"/>`,
  competitions:`<path d="M32 24H17q0 20 21 21m24-21h15q0 20-21 21" fill="none" stroke="#f6ac35" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M43 46h8v10l6 5H37l6-5Z" fill="#e99320"/><path d="M27 19h40q-2 32-20 32T27 19Z" fill="url(#shade-competitions)"/>
    <path d="M29 20h9q0 19 8 29-14-3-17-29" fill="#ffde86"/><rect x="25" y="16" width="44" height="5" rx="2.5" fill="#ffca55"/>
    <path d="m47 24 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1Z" fill="#fff6d6"/>
    <rect x="34" y="60" width="26" height="5" rx="2.5" fill="#ffbd47"/><rect x="31" y="64" width="32" height="4" rx="2" fill="#dc8419"/>`,
  frontier:`<g transform="rotate(-25 47 41)"><circle cx="47" cy="41" r="24" fill="url(#shade-frontier)"/>
    <path d="M23 39C14 40 7 42 7 46c0 13 80 13 80 0 0-4-6-6-16-7" transform="translate(0 -3)" stroke="#9878e9" stroke-width="4" fill="none"/>
    <path d="M23 39C14 40 7 42 7 46c0 13 80 13 80 0 0-4-6-6-16-7" transform="translate(0 -4)" stroke="#dacbff" stroke-width="2" fill="none"/>
    <path d="M31 29q14 4 31 0M26 37q20 6 42 0" fill="none" stroke="#e3dbff" stroke-width="3" opacity=".44" stroke-linecap="round"/></g>
    <circle cx="69" cy="61" r="5" fill="#bca5fb"/>`
};
function spot(k){
  return `<svg class="spot" viewBox="0 0 94 80" aria-hidden="true">
    <defs><linearGradient id="shade-${k}" x1=".12" y1="0" x2=".8" y2="1"><stop stop-color="var(--pale)"/><stop offset="1" stop-color="var(--deep)"/></linearGradient></defs>
    <circle cx="47" cy="41" r="35" fill="currentColor" opacity=".08"/>
    <path d="m17 8 1.6 5.1L24 15l-5.4 1.6L17 22l-1.8-5.4L10 15l5.2-1.9zM80 52l1.4 4.3 4.6 1.6-4.6 1.5L80 64l-1.5-4.6-4.5-1.5 4.5-1.6z" fill="currentColor" opacity=".64"/>
    <circle cx="77" cy="14" r="2.5" fill="currentColor" opacity=".52"/><circle cx="16" cy="63" r="2" fill="currentColor" opacity=".5"/>
    ${spots[k]}</svg>`;
}
function stats(){
  return `<div class="stats-grid">${Object.entries(kinds).map(([v,[title]])=>`
    <button class="stat-card ${v}" data-action="navigate" data-view="${v}">
      <span class="stat-copy"><span class="stat-label">${title}</span><strong class="stat-number">${num(list(v).length)}</strong></span>
      ${spot(v)}
    </button>`).join('')}</div>`;
}
const campusCategories=()=>{
  const names=new Set(list('campus').map(i=>i.category||'校园动态'));
  const featured=['校园通知','教务通知','学院动态','学生事务'].filter(c=>names.has(c));
  return [...new Set(['全部',...featured,...names])];
};
const categoryName = value => /^C\s*语言$/i.test(value) ? 'C 语言' : value;
const filtered = items => state.filter==='全部'?items:items.filter(i=>categoryName(i.category||'校园动态')===state.filter || i.status===state.filter);
function campusPanel(full=false){
  const items=filtered(list('campus')),cats=campusCategories();
  const showAll=state.expandCategories||cats.length<=5;
  const visible=showAll?cats:cats.slice(0,5);
  if(!visible.includes(state.filter))visible[visible.length-1]=state.filter;
  return `<section class="panel campus-panel ${full?'full-news':''}">
    <div class="panel-head"><h2 class="panel-title">${icon('graduation-cap')}校园资讯</h2>${full?`<span class="live-label">${num(items.length)} 条信息</span>`:sectionLink('campus')}</div>
    <div class="tabs ${showAll?'expanded':''}" aria-label="校园资讯分类">
      ${visible.map(c=>`<button class="tab ${state.filter===c?'active':''}" aria-pressed="${state.filter===c}" data-action="filter" data-filter="${esc(c)}">${esc(c)}</button>`).join('')}
      ${cats.length>5?`<button class="tab expand" aria-expanded="${!!state.expandCategories}" data-action="categories">${showAll?'收起':'更多'}<svg class="icon small" aria-hidden="true" viewBox="0 0 24 24"> <path d="m6 9 6 6 6-6" /> </svg></button>`:''}
    </div>
    <div class="news-list">${items.slice(0,full?state.limit:5).map(i=>campusItem(i,full)).join('')||empty('这个分类还没有资讯','可以查看全部资讯，或稍后更新。')}</div>
    ${full&&items.length>state.limit?`<div class="panel-foot"><button data-action="more">再看 ${Math.min(60,items.length-state.limit)} 条</button></div>`:''}
  </section>`;
}
function overview(){
  return `${hero()}${stats()}
    <div class="dashboard-grid">
      ${campusPanel()}
      <section class="panel competition-panel">
        <div class="panel-head"><h2 class="panel-title">${icon('trophy')}竞赛雷达</h2>${sectionLink('competitions')}</div>
        <div class="competition-list">${list('competitions').slice(0,4).map(competitionMini).join('')||empty('暂无竞赛')}</div>
        <div class="panel-foot">${icon('info','small')}校内截止时间请以学院通知为准</div>
      </section>
    </div>
    <section class="section-block">${section('GitHub 精选','github','projects')}<div class="projects-grid">${list('projects').slice(0,3).map(projectCard).join('')||empty('项目暂未同步')}</div></section>
    <section class="section-block">${section('科技前沿','orbit','frontier')}<div class="frontier-grid">${list('frontier').slice(0,2).map(frontierCard).join('')||empty('前沿动态暂未同步')}</div></section>${coverage()}`;
}

function projectCard(item){const tags=Array.isArray(item.tags)?item.tags.slice(0,3):[item.category||'开源学习'];return `<article class="project-card" ${itemAttrs('projects',item)}><div class="project-head"><span class="project-avatar">${icon(/书籍|教程|学习资源/.test(item.name)?'book-open':/编程|算法|代码|语言/.test(item.name)?'code-2':'github')}</span><div class="project-name-block"><div class="project-repo">${esc(item.repo)}</div><div class="project-name">${esc(item.name||item.repo)}</div></div>${saveBtn('projects',item)}</div><p class="project-desc">${esc(item.description)}</p><div class="project-tags">${tags.map(t=>badge(t)).join('')}</div>${item.fit?`<div class="project-fit">${icon('sprout')}<span>${esc(asText(item.fit))}</span></div>`:''}<div class="project-foot"><span>${icon('star')}<span class="stars">${starNum(item.stars)}</span></span><span><i class="language-dot"></i>${esc(item.language||'多语言')}</span>${item.license?`<span>${esc(item.license)}</span>`:''}</div></article>`;}
function competitionCard(item){return `<article class="competition-card" ${itemAttrs('competitions',item)}><div class="competition-card-head">${contestIcon(item)}<div>${statusBadge(item.status)}${saveBtn('competitions',item)}</div></div><h3>${esc(item.title)}</h3><p class="competition-desc">${esc(item.description)}</p><div class="competition-detail"><span>${icon('calendar-days')}${esc(deadlineLabel(item,true))}</span><span>${icon('graduation-cap')}${esc(asText(item.eligibility)||'参赛资格请以当届章程为准')}</span></div><div class="competition-source"><span>${esc(item.source||'官方竞赛渠道')}</span></div></article>`;}
function frontierCard(item){return `<article class="frontier-card" ${itemAttrs('frontier',item)}><div class="frontier-icon">${icon(/AI|模型|人工智能/i.test(item.category||item.title)?'sparkles':'orbit')}</div><div class="frontier-text"><div class="frontier-topline">${badge(item.category||'前沿动态','blue')}</div><h3>${esc(item.title)}</h3>${item.summary?`<p>${esc(item.summary)}</p>`:''}<div class="frontier-meta"><span>${esc(sourceName(item))}</span><span>·</span><span>${date(item.date)}</span></div></div>${saveBtn('frontier',item)}</article>`;}
function filterPills(items,field='category'){const cats=['全部',...new Set(items.map(i=>categoryName(i[field])).filter(Boolean))];return `<div class="filter-pills" aria-label="内容分类">${cats.map(c=>`<button class="filter-pill ${state.filter===c?'active':''}" aria-pressed="${state.filter===c}" data-action="filter" data-filter="${esc(c)}">${esc(c)}<span>${c==='全部'?items.length:items.filter(i=>categoryName(i[field])===c).length}</span></button>`).join('')}</div>`;}
function listing(view){const items=list(view),shown=filtered(items);if(view==='campus')return `${campusPanel(true)}${coverage()}`;const comp=view==='competitions';return `${comp?`<div class="info-callout">${icon('circle-alert')}<span>报名状态以采集时为准，校内选拔可能提前截止。请以当届官方章程和学院通知为准。</span></div>`:''}${filterPills(items,comp?'status':'category')}<div class="${comp?'competition-grid':view==='projects'?'projects-grid full-projects-grid':'frontier-grid full-frontier-grid'}">${shown.slice(0,state.limit).map(view==='projects'?projectCard:comp?competitionCard:frontierCard).join('')||empty('这个分类还没有内容')}</div>${shown.length>state.limit?`<div class="view-intro" style="justify-content:center;margin-top:22px"><button class="filter-pill" data-action="more">再看 60 条</button></div>`:''}${coverage()}`;}
function sourcesView(){const sources=list('sources'),ok=sources.filter(s=>s.status==='ok'),failed=sources.filter(s=>s.status==='error');return `<div class="source-stats"><div class="source-stat"><strong>${sources.length}</strong><span>全部渠道</span></div><div class="source-stat"><strong>${ok.length}</strong><span>连接正常</span></div><div class="source-stat warning"><strong>${failed.length}</strong><span>采集异常</span></div></div><div class="info-callout">${icon('info')}<span>${state.data?.schedule?.enabled?'每日北京时间 06:00 尝试同步，07:00 起每小时补试至 23:00，GitHub 触发可能延迟。页面“读取镜像”只重读已发布内容，不触发后台采集。':'支持手动刷新；每日更新计划正在配置。'}部分站点可能受反爬、防火墙、临时故障或页面改版影响；失败时保留上次已知内容。无法保证公开信息全量覆盖，请同时留意班级、学院与学校官方通知。</span></div><div class="source-list">${sources.map(s=>`<article class="source-row"><div class="source-icon">${icon(/github/i.test(s.name||s.category)?'github':'globe-2')}</div><div class="source-main"><a class="source-name" href="${esc(safeURL(s.url))||'#'}" target="_blank" rel="noopener noreferrer">${esc(s.name)}</a><p class="source-description">${esc(s.description||s.category||'公开信息渠道')}</p><div class="source-url">${esc(safeURL(s.url))}</div>${s.error?`<div class="source-error">采集说明：${esc(s.error)}</div>`:''}</div><div class="source-status">${statusBadge(s.status==='ok'?'连接正常':s.status==='error'?'采集异常':'等待更新')}<small>${s.lastChecked?'检查于 '+date(s.lastChecked,true):'尚未检查'}</small>${s.lastSuccessAt?`<small>上次成功 ${date(s.lastSuccessAt,true)}</small>`:''}</div></article>`).join('')||empty('信息源暂未加载')}</div>${coverage()}`;}
function savedView(){const entries=Object.values(state.saved).filter(v=>v&&kinds[v.type]&&v.item);return `${entries.length?`<div class="view-intro"><p>${entries.length} 条收藏。收藏仅保存在当前浏览器，清除网站数据后将被移除。</p></div>`:''}${Object.entries(kinds).map(([type,[label,name]])=>{const rows=entries.filter(e=>e.type===type).map(e=>e.item);return rows.length?`<h2 class="search-heading">${icon(name)}${label} · ${rows.length}</h2><div class="${type==='campus'?'panel news-list full-news':type==='projects'?'projects-grid full-projects-grid':type==='competitions'?'competition-grid':'frontier-grid'}">${rows.map(type==='campus'?i=>campusItem(i,true):type==='projects'?projectCard:type==='competitions'?competitionCard:frontierCard).join('')}</div>`:'';}).join('')||empty('还没有收藏','点击内容旁的收藏图标，即可在这里继续阅读。收藏仅保存在当前设备的当前浏览器。','bookmark')}`;}
function allRecords(){return Object.keys(kinds).flatMap(type=>list(type).map(item=>({type,item,key:key(type,item),text:[item.title,item.name,item.repo,item.description,item.summary,item.category,item.fit,item.tags,item.source].map(asText).join(' ')})));}
function searchView(){const q=state.query.trim(),records=state.fuse?state.fuse.search(q).map(r=>r.item):allRecords().filter(r=>r.text.toLowerCase().includes(q.toLowerCase()));return `<div class="view-intro"><p>“${esc(q)}” · 找到 ${records.length} 条相关内容</p><button class="section-link" data-action="clear-search">清空搜索 ${icon('x','small')}</button></div>${records.length?Object.entries(kinds).map(([type,[title,name]])=>{const rows=records.filter(r=>r.type===type).map(r=>r.item);return rows.length?`<h2 class="search-heading">${icon(name)}${title} · ${rows.length}</h2><div class="${type==='campus'?'panel news-list full-news':type==='projects'?'projects-grid full-projects-grid':type==='competitions'?'competition-grid':'frontier-grid'}">${rows.slice(0,60).map(type==='campus'?i=>campusItem(i,true):type==='projects'?projectCard:type==='competitions'?competitionCard:frontierCard).join('')}</div>`:'';}).join(''):empty('还没找到相关内容','试试更短的关键词，例如“奖学金”“C 语言”“数学建模”。')}`;}
function render(){
  const {view,query,data}=state;
  const label=query?'搜索结果':cfg[view][0];
  $('#breadcrumb-current').textContent=label;
  document.title=label+' · 工大 Compass';
  $$('[data-nav]').forEach(e=>{
    const selected=e.dataset.nav===view&&!query;
    e.classList.toggle('active',selected);
    if(selected)e.setAttribute('aria-current','page');
    else e.removeAttribute('aria-current');
  });
  $('#saved-count').textContent=Object.keys(state.saved).length;
  $('#campus-count').textContent=list('campus').length||'—';
  const failed=list('sources').filter(s=>s.status==='error').length;
  $('#source-dot').classList.toggle('warning',!!failed);
  $('#source-dot').textContent=failed?failed+' 异常':'';
  $('#footer-sources').textContent=failed?'信息源 · '+failed+' 个异常':'信息源';
  $('#source-dot').setAttribute('title',failed?'部分渠道可能保留旧信息':'');
  $('.clear-search').hidden=!query;
  $('.search-box kbd').hidden=!!query;
  if(!data)return;
  $('#sync-stamp').textContent=conciseTime(data.updatedAt);
  $('#content').innerHTML=query?searchView():view==='overview'?overview():view==='saved'?savedView():view==='sources'?sourcesView():listing(view);
  $('#content').setAttribute('aria-busy','false');
  $('#footer-update').textContent=data.updatedAt?syncStatus(data):'首次内容快照 · 等待首次同步';
}
function applyTheme(dark){
  $('html').dataset.theme=dark?'dark':'light';
  const label=dark?'切换到浅色模式':'切换到深色模式';
  $('#theme-button').setAttribute('aria-label',label);
  $('#theme-button').setAttribute('title',label);
  $('meta[name="theme-color"]').setAttribute('content',dark?'#12221f':'#126b54');
}
function searchMode(open){
  $('.topbar').classList.toggle('searching',open);
  $('.search-toggle').setAttribute('aria-label',open?'关闭搜索':'打开搜索');
  if(open)$('#global-search').focus();
}
function setCollapsed(collapsed){
  $('body').classList.toggle('collapsed',collapsed);
  $('.collapse-button').setAttribute('aria-expanded',String(!collapsed));
  $('.collapse-button').setAttribute('aria-label',collapsed?'展开侧栏':'折叠侧栏');
}
try{
  applyTheme(localStorage.getItem('compass-theme')==='dark');
  setCollapsed(localStorage.getItem('compass-sidebar')==='collapsed');
}catch{}

function toast(message){clearTimeout(toastTimer);$('#toast').textContent=message;$('#toast').hidden=false;toastTimer=setTimeout(()=>$('#toast').hidden=true,4000);}
function banner(message){const el=$('#connection-banner');el.hidden=!message;el.innerHTML=message?`${icon('circle-alert')}<span>${esc(message)}</span><button data-action="navigate" data-view="sources">查看来源</button>`:'';}
function shanghaiClock(value){const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(value));const part=type=>parts.find(p=>p.type===type).value;return {day:`${part('year')}-${part('month')}-${part('day')}`,minutes:Number(part('hour'))*60+Number(part('minute'))};}
function mirrorWarning(data,now=Date.now()){const updated=Date.parse(data?.updatedAt);if(!Number.isFinite(updated))return '镜像缺少有效的原数据更新时间，请核实信息源。';if(updated>now+10*60*1000)return '镜像的原数据更新时间异常，请核实信息源。';if(now-updated>36*60*60*1000)return '原数据已超过36小时未更新，当前展示旧镜像。读取镜像不会触发后台采集，请以官方原文为准。';if(data.refreshing)return '上游仍在采集，当前内容尚未完成更新。';const current=shanghaiClock(now);if(current.minutes>=6*60&&shanghaiClock(updated).day<current.day)return `今日自动同步尚未完成，当前原数据更新于 ${date(data.updatedAt,true)}；定时任务可能延迟。读取镜像不会触发后台采集。`;return data.delivery?.warning||(data.delivery?.mode==='snapshot'?'镜像同步未成功，正在展示上次保存的内容。':'');}
function syncStatus(data){return `原数据更新 ${date(data.updatedAt,true)}${data.delivery?.checkedAt?' · 镜像'+(data.delivery.mode==='snapshot'?'检查 ':'同步 ')+date(data.delivery.checkedAt,true):''}`;}
function acceptData(data,cache=true){if(!data||typeof data!=='object'||!['campus','projects','competitions','frontier','sources'].every(k=>Array.isArray(data[k])))throw new Error('服务返回了无法识别的数据');state.data=data;const records=allRecords();state.fuse=window.Fuse?new Fuse(records,{keys:['text'],threshold:.35,ignoreLocation:true,minMatchCharLength:1}):null;if(cache)try{localStorage.setItem('compass-data',JSON.stringify(data));}catch{}render();}
async function loadData(){try{const response=await fetch('./data/snapshot.json',{cache:'no-store'});if(!response.ok)throw new Error(`连接失败 (${response.status})`);const offlineCache=response.headers.get('X-Compass-Offline')==='1';acceptData(await response.json());const warning=mirrorWarning(state.data);banner(offlineCache?'目前无法连接服务，正在展示此设备上次缓存的内容。数据更新时间以页面标注为准。':warning||null);return !offlineCache&&!warning;}catch(error){let cached;try{cached=JSON.parse(localStorage.getItem('compass-data')||'null');}catch{}if(cached){acceptData(cached,false);banner('目前无法连接服务，正在展示此设备上次保存的内容。');}else{$('#content').innerHTML=empty('暂时没有连上信息源','请检查网络后点击右上角“读取镜像”，或稍后再试。','wifi-off');$('#content').setAttribute('aria-busy','false');banner(`数据读取失败：${error.message}`);}return false;}}
function setRefreshing(value){state.refreshing=value;const b=$('#refresh-button');b.disabled=value;b.classList.toggle('refreshing',value);b.querySelector('span').textContent=value?'读取中':'读取镜像';b.setAttribute('aria-label',value?'正在读取镜像，请稍候':'重新读取已发布镜像，不触发后台采集');}
async function refresh(){if(state.refreshing)return;setRefreshing(true);try{const loaded=await loadData();toast(loaded?'已重新读取镜像内容；每日北京时间 06:00 尝试同步，07:00 起每小时补试至 23:00，GitHub 触发可能延迟。':'暂未获取到新的镜像内容，请留意页面提示。');}finally{setRefreshing(false);}}

function findItem(type,id){return list(type).find(i=>key(type,i)===id)||state.saved[id]?.item;}
function toggleSave(type,id){const item=findItem(type,id);if(!item)return;if(state.saved[id]){delete state.saved[id];toast('已取消收藏。');}else{state.saved[id]={type,item,savedAt:new Date().toISOString()};toast('已收藏，稍后可在“我的收藏”继续阅读。');}try{localStorage.setItem('compass-saved',JSON.stringify(state.saved));}catch{toast('浏览器空间不足，收藏仅在本次访问期间保留。');}render();if(!$('#detail-drawer').hidden&&$('#detail-drawer').dataset.id===id)openDetail(type,id,false);}
function closeDrawer(){const drawer=$('#detail-drawer');drawer.hidden=true;$('#drawer-veil').hidden=true;document.body.style.overflow='';if(drawerFocus?.isConnected)drawerFocus.focus({preventScroll:true});
 else ($$('article[data-action="detail"]').find(el=>el.dataset.id===drawer.dataset.id)||$('#main-content')).focus({preventScroll:true});}
function showDrawer(html,id=''){const drawer=$('#detail-drawer');if(drawer.hidden)drawerFocus=document.activeElement;drawer.innerHTML=html;drawer.dataset.id=id;drawer.hidden=false;$('#drawer-veil').hidden=false;document.body.style.overflow='hidden';drawer.scrollTop=0;drawer.focus();}
function drawerSection(label,name,text,cls=''){return text?`<section class="drawer-section ${cls}"><h3>${icon(name)}${label}</h3><p>${esc(asText(text))}</p></section>`:'';}
function openDetail(type,id,focus=true){const item=findItem(type,id);if(!item)return;const [label,name]=kinds[type],url=safeURL(item.url),title=articleTitle(item),project=type==='projects',comp=type==='competitions';showDrawer(`<div class="drawer-head"><span>${icon(name)}${label} · 内容详情</span><button data-action="close-drawer" aria-label="关闭详情">${icon('x')}</button></div><div class="drawer-body"><div class="drawer-category">${badge(item.category||label)}${comp?statusBadge(item.status):''}</div><h2>${esc(title)}</h2><div class="drawer-meta"><span>${esc(project?item.repo:sourceName(item))}</span>${item.date?`<span>·</span><span>${/^\d{4}-\d{2}-\d{2}$/.test(item.date)?esc(item.date):date(item.date,true)}</span>`:''}${project?`<span>·</span><span>${starNum(item.stars)} Star</span>${item.language?`<span>·</span><span>${esc(item.language)}</span>`:''}`:''}</div><p class="drawer-description">${esc(item.description||item.summary||'打开原始来源，查看完整内容与最新变更。')}</p>${project?drawerSection('为什么值得看','sprout',item.fit)+drawerSection('从这里开始','code-2',item.firstStep,'first-step')+drawerSection('项目许可证','book-open',item.license||'请查阅项目仓库的 LICENSE 文件')+drawerSection('数据核验','clock-3',(item.verifiedAt?'Star 核验于 '+date(item.verifiedAt,true):'核验时间待确认')+(item.status==='error'?'；本次更新失败，正在展示上次已知数据。':'')):''}${comp?drawerSection('时间与报名','calendar-days',deadlineLabel(item,true))+drawerSection('参赛资格','graduation-cap',item.eligibility||'请查阅当届章程与校内选拔要求')+drawerSection('第一步','book-open',item.firstStep)+drawerSection('适合你的收获','sprout',item.fit)+drawerSection('参赛前请核实','circle-alert','赛事年份、分组、报名方式、费用及校内选拔安排可能变化。所有条件以当届官方通知为准。'):''}<div class="drawer-source">${url?`原始来源：<br><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(url)}</a>`:'原始链接暂未提供。'}<br>工作台提供摘要与索引，完整内容及最新安排请查阅原文。</div></div><div class="drawer-actions"><button class="secondary-button" data-action="save" data-kind="${type}" data-id="${esc(id)}">${icon('bookmark')}${isSaved(type,item)?'已收藏':'收藏内容'}</button>${url?`<a class="primary-button" href="${esc(url)}" target="_blank" rel="noopener noreferrer">${project?'前往 GitHub':comp?'查看官方通知':'阅读原文'}</a>`:''}</div>`,id);if(!focus)$('#detail-drawer [data-action=save]')?.focus({preventScroll:true});}
async function install(){if(installPrompt){await installPrompt.prompt();const answer=await installPrompt.userChoice;if(answer.outcome==='accepted')toast('已添加到桌面，随时开始探索。');installPrompt=null;return;}showDrawer(`<div class="drawer-head"><span>${icon('monitor-smartphone')}把工作台带在身边</span><button data-action="close-drawer" aria-label="关闭安装说明">${icon('x')}</button></div><div class="drawer-body"><div class="install-illustration">${icon('monitor-smartphone')}</div><h2>添加到桌面</h2><p class="drawer-description">直接访问网页即可使用。添加到主屏幕后，打开更方便；联网时自动获取最新内容。</p><ol class="install-steps"><li><span class="step-number">1</span><div><strong>电脑 · Chrome / Edge</strong><p>点击地址栏右侧的安装图标，或浏览器菜单中的“安装应用 / 应用 / 将此页面安装为应用”。</p></div></li><li><span class="step-number">2</span><div><strong>iPhone / iPad · Safari</strong><p>使用 Safari 打开，点击“分享”按钮，选择“添加到主屏幕”，再点“添加”。</p></div></li><li><span class="step-number">3</span><div><strong>Android · Chrome / Edge</strong><p>打开浏览器菜单，选择“添加到主屏幕”或“安装应用”。不同浏览器的菜单名称可能略有差异。</p></div></li></ol><div class="info-callout">${icon('info')}<span>首次联网使用后，设备会保留最近内容。离线时可以查看已缓存的页面与收藏；更新与原文链接需要网络。</span></div></div><div class="drawer-actions"><button class="primary-button" data-action="close-drawer">知道了 ${icon('check')}</button></div>`);}
let menuFocus;
function menu(open){
  const next=typeof open==='boolean'?open:!$('#sidebar').classList.contains('open');
  $('#sidebar').classList.toggle('open',next);
  $('#mobile-veil').classList.toggle('open',next);
  $('body').classList.toggle('menu-open',next);
  $$('[data-action="menu"]').forEach(e=>e.setAttribute('aria-expanded',String(next)));
  if(next){menuFocus=document.activeElement;$('.sidebar-close').focus();}
  else if(menuFocus){menuFocus.focus();menuFocus=null;}
}
function navigate(view,record=true){
  if(!Object.hasOwn(cfg,view))return;
  state.view=view;state.filter='全部';state.limit=60;state.query='';state.expandCategories=false;
  $('#global-search').value='';menu(false);searchMode(false);
  if(record&&location.hash.slice(1)!==view)history.pushState(null,'','#'+view);
  render();window.scrollTo({top:0,behavior:'instant'});
}
function clearSearch(){
  state.query='';$('#global-search').value='';render();
  $('#global-search').focus();window.scrollTo(0,0);
}
document.addEventListener('click',event=>{
  const nav=event.target.closest('a[href^="#"]');
  if(nav&&Object.hasOwn(cfg,nav.hash.slice(1))&&!event.metaKey&&!event.ctrlKey){
    event.preventDefault();navigate(nav.hash.slice(1));return;
  }
  const target=event.target.closest('[data-action]');
  if(!target)return;
  const {action,kind,id,view,filter}=target.dataset;
  switch(action){
    case 'save':
      event.preventDefault();toggleSave(kind,id);
      if($('#detail-drawer').hidden){
        const save=$$('.save-mini').find(el=>el.dataset.id===id);
        save?.focus({preventScroll:true});
      }
      break;
    case 'detail': if(!event.target.closest('a,button'))openDetail(kind,id);break;
    case 'navigate':navigate(view);break;
    case 'filter':
      state.filter=filter;state.limit=60;state.expandCategories=false;render();
      $$('[data-filter]').find(el=>el.dataset.filter===filter)?.focus({preventScroll:true});
      break;
    case 'categories':state.expandCategories=!state.expandCategories;render();$('.tab.expand').focus({preventScroll:true});break;
    case 'more':state.limit+=60;render();break;
    case 'refresh':refresh();break;
    case 'menu':menu();break;
    case 'close-drawer':closeDrawer();break;
    case 'install':menu(false);install();break;
    case 'clear-search':clearSearch();break;
    case 'theme':{
      const dark=$('html').dataset.theme!=='dark';
      $('html').classList.add('theme-change');applyTheme(dark);
      requestAnimationFrame(()=>requestAnimationFrame(()=>$('html').classList.remove('theme-change')));
      try{localStorage.setItem('compass-theme',dark?'dark':'light');}catch{}
      break;
    }
    case 'collapse':{
      const next=!$('body').classList.contains('collapsed');setCollapsed(next);
      try{localStorage.setItem('compass-sidebar',next?'collapsed':'expanded');}catch{}
      break;
    }
    case 'search':{
      const next=!$('.topbar').classList.contains('searching');
      if(!next)clearSearch();searchMode(next);break;
    }
  }
});
document.addEventListener('keydown',event=>{
  const drawer=$('#detail-drawer'),inMenu=$('#sidebar').classList.contains('open');
  if(event.key==='Escape'){
    if(!drawer.hidden)closeDrawer();
    else if(inMenu)menu(false);
    else {if(state.query)clearSearch();searchMode(false);$('#global-search').blur();}
  }
  if(event.key==='/'&&!/INPUT|TEXTAREA|SELECT/.test(event.target.tagName)&&drawer.hidden&&!inMenu){
    event.preventDefault();searchMode(true);
  }
  const article=event.target.closest('article[data-action="detail"]');
  if(article&&(event.key==='Enter'||event.key===' ')&&event.target===article){
    event.preventDefault();openDetail(article.dataset.kind,article.dataset.id);
  }
  if(event.key==='Tab'&&(!drawer.hidden||inMenu)){
    const modal=drawer.hidden?$('#sidebar'):drawer;
    const nodes=[...modal.querySelectorAll('a[href],button:not(:disabled)')].filter(el=>el.getClientRects().length);
    const first=nodes[0],last=nodes.at(-1);
    if(event.shiftKey&&(document.activeElement===first||document.activeElement===modal)){event.preventDefault();last?.focus();}
    else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first?.focus();}
  }
});
let searchTimer;
$('#global-search').addEventListener('input',event=>{
  state.query=event.target.value.trim();clearTimeout(searchTimer);
  searchTimer=setTimeout(()=>{render();window.scrollTo(0,0);},130);
});
$('#mobile-veil').addEventListener('click',()=>menu(false));
$('#drawer-veil').addEventListener('click',closeDrawer);
window.addEventListener('hashchange',()=>{
  if(!$('#detail-drawer').hidden)closeDrawer();
  navigate(location.hash.slice(1)||'overview',false);
});
window.addEventListener('resize',()=>{if(window.innerWidth>960&&$('#sidebar').classList.contains('open'))menu(false);});

window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();installPrompt=event;});
window.addEventListener('appinstalled',()=>{installPrompt=null;toast('工作台已添加到桌面。');});
window.addEventListener('online',()=>{toast('网络已恢复，正在重新连接。');loadData();});
window.addEventListener('offline',()=>banner('当前处于离线状态，正在展示已载入内容；联网后可获取最新信息。'));

render();loadData();
if('serviceWorker' in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
