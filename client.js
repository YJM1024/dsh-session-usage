/** dsh-session-usage — Client half. Registers the "会话用量" panel and its page. */
window.__ModuleLoader__.load({
  id: 'dsh-session-usage',
  factory(require) {
    const React = require('react');
    const { useState, useEffect, useMemo } = React;
    const h = React.createElement;

    const NS = 'dsh-session-usage';
    const PANEL_ID = 'session-usage';
    const ROUTE = '/api/dsh-session-usage/query';

    const ZH = {
      'panel.title': '会话用量',
      'page.title': '会话用量',
      'page.subtitle': '按日期范围查看每个会话消耗的 Token 与费用',
      'preset.today': '今天',
      'preset.yesterday': '昨天',
      'preset.7d': '近 7 天',
      'preset.30d': '近 30 天',
      'preset.custom': '自定义',
      'range.single': '单日',
      'merge': '合并子 Agent',
      'export': '导出 CSV',
      'refresh': '刷新',
      'kpi.tokens': '计费 Token',
      'kpi.tokensSub': '所选范围内全部会话',
      'kpi.cost': '预估费用',
      'kpi.costSub': '按 models.dev 价目估算',
      'kpi.sessions': '会话',
      'kpi.sessionsSub': '其中 {n} 个含子会话',
      'kpi.requests': '请求数',
      'kpi.requestsSub': '按请求发起时间归因',
      'chart.title': '用量趋势',
      'chart.hourly': '单日范围按小时',
      'chart.daily': '按天',
      'chart.tokens': 'Token',
      'chart.cost': '费用',
      'chart.by': '按{g}统计',
      'chart.none': '勾选 Token 或费用查看趋势',
      'gran.minute': '分钟',
      'gran.hour': '小时',
      'gran.day': '天',
      'gran.week': '周',
      'list.title': '会话',
      'list.search': '搜索标题或工作区',
      'sort.tokens': '按 Token',
      'sort.cost': '按费用',
      'sort.recent': '最近活动',
      'col.session': '会话',
      'col.tokens': '计费 Token',
      'col.cost': '费用',
      'col.requests': '请求数',
      'col.share': '占所选范围',
      'list.subCount': '{n} 个子会话',
      'list.footer': '显示 {shown} / 共 {total} 个会话',
      'loading': '正在读取会话日志…',
      'error': '读取失败：{msg}',
      'retry': '重试',
      'empty': '所选范围内没有会话用量',
      'apply': '应用',
      'cancel': '取消',
      'pick.from': '开始日期',
      'pick.to': '结束日期',
      'note': '口径：按请求发起时间归因 · 计费 Token = 未缓存输入 + 缓存读取 + 缓存写入 + 输出 · 子 Agent 默认并入所属根会话 · 费用为估算值',
      'price.missing': '价目未加载，费用暂不显示',
      'price.unpriced': '以下模型未在价目表中：{list}',
    };
    const EN = {
      'panel.title': 'Session usage',
      'page.title': 'Session usage',
      'page.subtitle': 'Tokens and estimated cost per session over a date range',
      'preset.today': 'Today',
      'preset.yesterday': 'Yesterday',
      'preset.7d': 'Last 7 days',
      'preset.30d': 'Last 30 days',
      'preset.custom': 'Custom',
      'range.single': 'single day',
      'merge': 'Merge sub-agents',
      'export': 'Export CSV',
      'refresh': 'Refresh',
      'kpi.tokens': 'Billed tokens',
      'kpi.tokensSub': 'all sessions in range',
      'kpi.cost': 'Est. cost',
      'kpi.costSub': 'models.dev price list',
      'kpi.sessions': 'Sessions',
      'kpi.sessionsSub': '{n} with sub-agents',
      'kpi.requests': 'Requests',
      'kpi.requestsSub': 'attributed by request start',
      'chart.title': 'Usage trend',
      'chart.hourly': 'hourly for a single day',
      'chart.daily': 'by day',
      'chart.tokens': 'Tokens',
      'chart.cost': 'Cost',
      'chart.by': 'by {g}',
      'chart.none': 'Select Token or Cost to see the trend',
      'gran.minute': 'Minute',
      'gran.hour': 'Hour',
      'gran.day': 'Day',
      'gran.week': 'Week',
      'list.title': 'Sessions',
      'list.search': 'Search title or workspace',
      'sort.tokens': 'Tokens',
      'sort.cost': 'Cost',
      'sort.recent': 'Recent',
      'col.session': 'Session',
      'col.tokens': 'Billed tokens',
      'col.cost': 'Cost',
      'col.requests': 'Requests',
      'col.share': 'Share',
      'list.subCount': '{n} sub-sessions',
      'list.footer': 'Showing {shown} of {total} sessions',
      'loading': 'Reading session logs…',
      'error': 'Failed to load: {msg}',
      'retry': 'Retry',
      'empty': 'No session usage in the selected range',
      'apply': 'Apply',
      'cancel': 'Cancel',
      'pick.from': 'Start date',
      'pick.to': 'End date',
      'note': 'Scope: attributed by request start time · billed tokens = uncached input + cache read + cache write + output · sub-agents merged into their root session by default · cost is an estimate',
      'price.missing': 'Price list unavailable; cost is hidden',
      'price.unpriced': 'Models missing from the price list: {list}',
    };

    const CSS = `
.su-root{height:100%;overflow:auto;box-sizing:border-box;padding:24px 32px 40px;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);font-size:13px}
.su-inner{max-width:1120px;margin:0 auto}
.su-head{display:flex;align-items:flex-start;gap:12px;margin-bottom:16px}
.su-title{font-size:22px;font-weight:650;letter-spacing:-.2px;margin:0}
.su-sub{color:var(--dsw-alias-label-secondary);font-size:13px;margin-top:5px}
.su-head-actions{margin-left:auto;display:flex;gap:8px;padding-top:4px}
.su-btn{height:32px;padding:0 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12.5px;display:inline-flex;align-items:center;gap:6px;cursor:pointer;font-family:inherit;white-space:nowrap;flex:0 0 auto}
.su-btn:hover{border-color:var(--dsw-alias-border-l2)}
.su-btn[disabled]{opacity:.5;cursor:default}
.su-btn.icon{width:32px;padding:0;justify-content:center}
.su-btn svg{width:14px;height:14px}
.su-filterwrap{position:relative}
.su-filter{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:12px 14px;display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.su-seg{display:inline-flex;background:var(--dsw-alias-bg-layer-2);border-radius:9px;padding:2px}
.su-seg button{height:28px;padding:0 11px;border:0;background:transparent;border-radius:7px;font-size:12.5px;color:var(--dsw-alias-label-secondary);cursor:pointer;font-family:inherit;white-space:nowrap;flex:0 0 auto}
.su-seg button.on{background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-weight:600}
.su-range{display:inline-flex;align-items:center;gap:7px;height:32px;padding:0 10px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);font-size:12.5px;cursor:pointer;color:inherit;font-family:inherit;white-space:nowrap;flex:0 0 auto}
.su-range svg{width:14px;height:14px;flex:0 0 14px}
.su-range > span{white-space:nowrap}
.su-range:hover{border-color:var(--dsw-alias-border-l2)}
.su-chip{font-size:11px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 12%,transparent);border-radius:99px;padding:2px 7px;white-space:nowrap;flex:0 0 auto}
.su-switch{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:var(--dsw-alias-label-secondary);cursor:pointer;user-select:none}
.su-switch input{position:absolute;opacity:0;pointer-events:none}
.su-track{width:30px;height:17px;border-radius:99px;background:var(--dsw-alias-border-l2);position:relative;display:inline-block;flex:0 0 30px}
.su-track.on{background:var(--dsw-alias-brand-primary)}
.su-knob{position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff}
.su-track.on .su-knob{left:15px}
.su-spacer{margin-left:auto}
.su-kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:12px}
.su-kpi,.su-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px}
.su-kpi{padding:13px 15px 12px}
.su-kpi-label{color:var(--dsw-alias-label-secondary);font-size:12px}
.su-kpi-value{font-size:25px;font-weight:650;letter-spacing:-.6px;margin-top:6px;line-height:1.15;font-variant-numeric:tabular-nums}
.su-kpi-sub{color:var(--dsw-alias-label-secondary);opacity:.72;font-size:11.5px;margin-top:6px}
.su-card{margin-top:12px;overflow:hidden}
.su-cardhead{display:flex;align-items:center;gap:8px;padding:14px 16px 8px}
.su-cardtitle{font-size:13.5px;font-weight:600}
.su-cardnote{font-size:11.5px;color:var(--dsw-alias-label-secondary);opacity:.8}
.su-chart{padding:0 16px 12px}
.su-chartwrap{position:relative;padding-top:6px}
.su-bars{display:flex;align-items:flex-end;height:132px;gap:2px}
.su-barcol{flex:1;height:100%;display:flex;align-items:flex-end;justify-content:center;min-width:0}
.su-bar{width:68%;max-width:16px;border-radius:4px 4px 2px 2px;background:color-mix(in srgb,var(--dsw-alias-brand-primary) 35%,var(--dsw-alias-bg-layer-1));min-height:1px}
.su-bar.on{background:var(--dsw-alias-brand-primary)}
.su-axis{display:flex;margin-top:6px}
.su-axistick{flex:1;text-align:center;font-size:10.5px;color:var(--dsw-alias-label-secondary);opacity:.8;white-space:nowrap;overflow:hidden}
.su-tip{position:absolute;transform:translateX(-50%);background:var(--dsw-alias-bg-overlay);color:var(--dsw-alias-label-primary);border:1px solid var(--dsw-alias-border-l1);border-radius:8px;padding:7px 10px;font-size:11.5px;line-height:1.55;white-space:nowrap;pointer-events:none;z-index:3;box-shadow:0 6px 18px rgba(0,0,0,.14)}
.su-tip-time{opacity:.75}
.su-empty{padding:26px 16px;text-align:center;color:var(--dsw-alias-label-secondary)}
.su-badge{font-size:11.5px;color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-bg-layer-2);border-radius:99px;padding:2px 8px}
.su-search{height:30px;width:210px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-size:12.5px;font-family:inherit;outline:none}
.su-search:focus{border-color:var(--dsw-alias-brand-primary)}
.su-thead,.su-row,.su-subrow{display:grid;grid-template-columns:24px minmax(0,1fr) 128px 92px 74px 118px;align-items:center;padding:0 16px}
.su-thead{padding-top:8px;padding-bottom:8px;font-size:11.5px;color:var(--dsw-alias-label-secondary);border-top:1px solid var(--dsw-alias-border-l1);border-bottom:1px solid var(--dsw-alias-border-l1);background:color-mix(in srgb,var(--dsw-alias-label-secondary) 4%,transparent)}
.su-row{height:60px;border-bottom:1px solid var(--dsw-alias-border-l1);cursor:pointer}
.su-row:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 3%,transparent)}
.su-chev{display:flex;align-items:center;justify-content:center;color:var(--dsw-alias-label-secondary)}
.su-chev svg{width:14px;height:14px}
.su-sessiontitle{font-size:13.5px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.su-meta{display:flex;align-items:center;gap:7px;margin-top:4px;font-size:11.5px;color:var(--dsw-alias-label-secondary);opacity:.85}
.su-subbadge{font-size:11px;color:var(--dsw-alias-brand-primary);background:color-mix(in srgb,var(--dsw-alias-brand-primary) 10%,transparent);border-radius:99px;padding:1px 7px}
.su-r{text-align:right}
.su-num{text-align:right;font-size:13px;font-weight:600;font-variant-numeric:tabular-nums}
.su-num2{text-align:right;font-size:13px;color:var(--dsw-alias-label-secondary);font-variant-numeric:tabular-nums}
.su-share{display:flex;align-items:center;gap:7px}
.su-sharetrack{flex:1;height:5px;border-radius:99px;background:var(--dsw-alias-bg-layer-2);overflow:hidden}
.su-sharefill{height:100%;border-radius:99px;background:var(--dsw-alias-brand-primary)}
.su-sharenum{font-size:11.5px;color:var(--dsw-alias-label-secondary);width:40px;text-align:right;font-variant-numeric:tabular-nums}
.su-subrow{height:44px;background:color-mix(in srgb,var(--dsw-alias-label-secondary) 4%,transparent);border-bottom:1px solid var(--dsw-alias-border-l1);font-size:12.5px}
.su-subtitle{display:flex;align-items:center;gap:9px;padding-left:10px;overflow:hidden}
.su-subline{width:1px;height:14px;background:var(--dsw-alias-border-l2);flex:0 0 1px}
.su-subt{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.su-listfoot{display:flex;align-items:center;padding:10px 16px;color:var(--dsw-alias-label-secondary);opacity:.85;font-size:12px}
.su-footnote{color:var(--dsw-alias-label-secondary);opacity:.8;font-size:11.5px;margin-top:12px;line-height:1.7}
.su-warn{color:var(--dsw-alias-state-warn-primary);font-size:11.5px;margin-top:8px}
.su-loading{padding:40px 16px;text-align:center;color:var(--dsw-alias-label-secondary)}
.su-pickpanel{position:absolute;z-index:4;top:100%;left:0;margin-top:6px;background:var(--dsw-alias-bg-overlay);border:1px solid var(--dsw-alias-border-l1);border-radius:10px;padding:12px;display:flex;align-items:flex-end;gap:10px;box-shadow:0 8px 24px rgba(0,0,0,.12)}
.su-pickpanel label{display:flex;flex-direction:column;gap:4px;font-size:11.5px;color:var(--dsw-alias-label-secondary)}
.su-pickpanel input{height:30px;border:1px solid var(--dsw-alias-border-l1);border-radius:7px;background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);font-family:inherit;font-size:12.5px;padding:0 8px}
@media (max-width:900px){.su-thead,.su-row,.su-subrow{grid-template-columns:24px minmax(0,1fr) 110px 84px 0 0}.su-thead>div:nth-child(5),.su-thead>div:nth-child(6),.su-row>div:nth-child(5),.su-row>div:nth-child(6),.su-subrow>div:nth-child(5),.su-subrow>div:nth-child(6){display:none}}
.su-root{background:linear-gradient(180deg,color-mix(in srgb,#4D6BFE 5%,var(--dsw-alias-bg-base)) 0,var(--dsw-alias-bg-base) 280px)}
.su-hero{display:flex;align-items:center;gap:14px;padding:16px 18px;margin-bottom:14px;border-radius:16px;border:1px solid color-mix(in srgb,#4D6BFE 22%,var(--dsw-alias-border-l1));background:linear-gradient(120deg,color-mix(in srgb,#4D6BFE 13%,var(--dsw-alias-bg-layer-1)),color-mix(in srgb,#8B5CF6 9%,var(--dsw-alias-bg-layer-1)) 52%,var(--dsw-alias-bg-layer-1))}
.su-hero-icon{width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,#4D6BFE,#8B5CF6);color:#fff;display:flex;align-items:center;justify-content:center;flex:0 0 40px;box-shadow:0 4px 14px color-mix(in srgb,#4D6BFE 40%,transparent)}
.su-hero-text{min-width:0}
.su-hero .su-head-actions{margin-left:auto}
.su-btn.primary{background:linear-gradient(135deg,#4D6BFE,#6366F1);color:#fff;border-color:transparent}
.su-btn.primary:hover{filter:brightness(1.06);border-color:transparent}
.su-seg button.on{background:linear-gradient(180deg,color-mix(in srgb,var(--dsw-alias-brand-primary) 16%,var(--dsw-alias-bg-layer-1)),color-mix(in srgb,var(--dsw-alias-brand-primary) 9%,var(--dsw-alias-bg-layer-1)));color:var(--dsw-alias-brand-primary)}
.su-range svg{color:var(--dsw-alias-brand-primary)}
.su-kpi{--acc:#4D6BFE;position:relative;background:linear-gradient(160deg,color-mix(in srgb,var(--acc) 12%,var(--dsw-alias-bg-layer-1)),var(--dsw-alias-bg-layer-1) 64%);border-color:color-mix(in srgb,var(--acc) 24%,var(--dsw-alias-border-l1))}
.su-k1{--acc:#4D6BFE}.su-k2{--acc:#F59E0B}.su-k3{--acc:#8B5CF6}.su-k4{--acc:#10B981}
.su-kpi-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.su-kpi-icon{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--acc);background:color-mix(in srgb,var(--acc) 15%,transparent);flex:0 0 26px}
.su-kpi-icon svg{width:15px;height:15px}
.su-card{position:relative}
.su-card:before{content:"";position:absolute;left:0;right:0;top:0;height:3px;background:linear-gradient(90deg,#4D6BFE,#8B5CF6,#EC4899);opacity:.6}
.su-cardicon{width:24px;height:24px;border-radius:7px;display:flex;align-items:center;justify-content:center;flex:0 0 24px}
.su-cardicon svg{width:14px;height:14px}
.su-cardicon.blue{background:color-mix(in srgb,#4D6BFE 15%,transparent);color:#4D6BFE}
.su-cardicon.violet{background:color-mix(in srgb,#8B5CF6 15%,transparent);color:#8B5CF6}
.su-bars .su-bar{background:linear-gradient(180deg,#7C93FF,#4D6BFE)}
.su-bars.cost .su-bar{background:linear-gradient(180deg,#FBBF24,#F59E0B)}
.su-barcol:hover{background:color-mix(in srgb,var(--dsw-alias-brand-primary) 6%,transparent);border-radius:6px}
.su-avatar{width:28px;height:28px;border-radius:9px;flex:0 0 28px;display:flex;align-items:center;justify-content:center;color:#fff;font-size:12px;font-weight:700;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}
.su-sinfo{display:flex;align-items:center;gap:10px;min-width:0}
.su-sname{min-width:0;flex:1}
.su-ws{font-size:11px;padding:1px 7px;border-radius:99px;color:var(--acc,var(--dsw-alias-label-secondary));background:color-mix(in srgb,var(--acc,#8B5CF6) 12%,transparent);white-space:nowrap}
.su-subbadge{color:#8B5CF6;background:color-mix(in srgb,#8B5CF6 13%,transparent)}
.su-thead{background:linear-gradient(180deg,color-mix(in srgb,#4D6BFE 5%,transparent),transparent)}
.su-root{background-color:var(--dsw-alias-bg-base);background-image:radial-gradient(1000px 340px at 8% -80px,color-mix(in srgb,#22D3EE 14%,transparent),transparent 70%),radial-gradient(820px 300px at 96% -70px,color-mix(in srgb,#A855F7 12%,transparent),transparent 70%),linear-gradient(color-mix(in srgb,#4D6BFE 5%,transparent) 1px,transparent 1px),linear-gradient(90deg,color-mix(in srgb,#4D6BFE 5%,transparent) 1px,transparent 1px);background-size:auto,auto,30px 30px,30px 30px}
.su-hero{position:relative;overflow:hidden;background:radial-gradient(320px 180px at 100% 0%,color-mix(in srgb,#22D3EE 18%,transparent),transparent 70%),radial-gradient(260px 160px at 0% 100%,color-mix(in srgb,#A855F7 16%,transparent),transparent 70%),linear-gradient(120deg,color-mix(in srgb,#4D6BFE 14%,var(--dsw-alias-bg-layer-1)),color-mix(in srgb,#22D3EE 8%,var(--dsw-alias-bg-layer-1)) 52%,var(--dsw-alias-bg-layer-1));border-color:color-mix(in srgb,#38BDF8 30%,var(--dsw-alias-border-l1));box-shadow:0 10px 30px -18px color-mix(in srgb,#4D6BFE 60%,transparent)}
.su-hero>*{position:relative;z-index:1}
.su-hero:after{content:"";position:absolute;inset:0;background-image:radial-gradient(color-mix(in srgb,#4D6BFE 22%,transparent) 1px,transparent 1px);background-size:16px 16px;opacity:.22;pointer-events:none;mask-image:linear-gradient(90deg,transparent,#000 62%)}
.su-hero .su-title{background:linear-gradient(90deg,#0EA5E9,#4D6BFE 45%,#8B5CF6);-webkit-background-clip:text;background-clip:text;color:transparent}
.su-hero-icon{background:linear-gradient(135deg,#06B6D4,#4D6BFE 50%,#8B5CF6);box-shadow:0 6px 20px color-mix(in srgb,#4D6BFE 45%,transparent)}
.su-btn.primary{background:linear-gradient(135deg,#0EA5E9,#4D6BFE 55%,#8B5CF6);box-shadow:0 4px 14px -6px color-mix(in srgb,#4D6BFE 65%,transparent)}
.su-filter{background:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 86%,transparent);backdrop-filter:blur(10px);border-color:color-mix(in srgb,#4D6BFE 16%,var(--dsw-alias-border-l1));box-shadow:0 6px 20px -16px color-mix(in srgb,#4D6BFE 50%,transparent)}
.su-k1{--acc:#06B6D4}.su-k2{--acc:#F59E0B}.su-k3{--acc:#EC4899}.su-k4{--acc:#10B981}
.su-kpi{background:linear-gradient(160deg,color-mix(in srgb,var(--acc) 15%,var(--dsw-alias-bg-layer-1)),color-mix(in srgb,var(--dsw-alias-bg-layer-1) 88%,transparent) 64%);border-color:color-mix(in srgb,var(--acc) 30%,var(--dsw-alias-border-l1));box-shadow:0 10px 24px -20px color-mix(in srgb,var(--acc) 80%,transparent)}
.su-kpi:after{content:"";position:absolute;left:14px;right:14px;top:0;height:2px;border-radius:0 0 2px 2px;background:linear-gradient(90deg,var(--acc),transparent);opacity:.9}
.su-kpi-icon{background:linear-gradient(135deg,color-mix(in srgb,var(--acc) 26%,transparent),color-mix(in srgb,var(--acc) 8%,transparent));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--acc) 32%,transparent)}
.su-card{background-color:color-mix(in srgb,var(--dsw-alias-bg-layer-1) 88%,transparent);backdrop-filter:blur(12px);border-color:color-mix(in srgb,#4D6BFE 14%,var(--dsw-alias-border-l1));box-shadow:0 10px 28px -22px color-mix(in srgb,#4D6BFE 55%,transparent)}
.su-card:before{background:linear-gradient(90deg,#06B6D4,#4D6BFE 35%,#8B5CF6 65%,#EC4899)}
.su-cardicon.blue{background:linear-gradient(135deg,#06B6D4,#4D6BFE);color:#fff;box-shadow:0 4px 12px -6px #4D6BFE}
.su-cardicon.violet{background:linear-gradient(135deg,#8B5CF6,#EC4899);color:#fff;box-shadow:0 4px 12px -6px #8B5CF6}
.su-badge{background:linear-gradient(90deg,color-mix(in srgb,#06B6D4 16%,transparent),color-mix(in srgb,#8B5CF6 16%,transparent));color:var(--dsw-alias-label-primary)}
.su-search{border-color:color-mix(in srgb,#4D6BFE 20%,var(--dsw-alias-border-l1))}
.su-search:focus{border-color:var(--dsw-alias-brand-primary);box-shadow:0 0 0 3px color-mix(in srgb,#38BDF8 22%,transparent)}
.su-thead{background:linear-gradient(90deg,color-mix(in srgb,#06B6D4 7%,transparent),color-mix(in srgb,#8B5CF6 6%,transparent))}
.su-row:hover{background:linear-gradient(90deg,color-mix(in srgb,#38BDF8 7%,transparent),color-mix(in srgb,#8B5CF6 5%,transparent))}
.su-subrow{background:linear-gradient(90deg,color-mix(in srgb,#06B6D4 4%,transparent),color-mix(in srgb,#8B5CF6 4%,transparent))}
.su-avatar{box-shadow:0 4px 10px -6px rgba(77,107,254,.65),inset 0 0 0 1px rgba(255,255,255,.25)}
.su-subbadge{color:#7C3AED;background:linear-gradient(90deg,color-mix(in srgb,#8B5CF6 15%,transparent),color-mix(in srgb,#EC4899 13%,transparent))}
.su-sharefill{background:linear-gradient(90deg,#06B6D4,#4D6BFE 50%,#8B5CF6)}
.su-subline{background:linear-gradient(180deg,#06B6D4,#8B5CF6)}
.su-bars .su-bar{background:linear-gradient(180deg,#67E8F9,#0EA5E9)}
.su-bars .su-barcol:nth-child(4n+1) .su-bar{background:linear-gradient(180deg,#67E8F9,#0EA5E9)}
.su-bars .su-barcol:nth-child(4n+2) .su-bar{background:linear-gradient(180deg,#A5B4FC,#6366F1)}
.su-bars .su-barcol:nth-child(4n+3) .su-bar{background:linear-gradient(180deg,#C4B5FD,#8B5CF6)}
.su-bars .su-barcol:nth-child(4n) .su-bar{background:linear-gradient(180deg,#F9A8D4,#EC4899)}
.su-bars .su-bar.on{background:linear-gradient(180deg,#38BDF8,#4D6BFE 60%,#8B5CF6);box-shadow:0 0 16px color-mix(in srgb,#4D6BFE 60%,transparent)}
.su-bars.cost .su-bar{background:linear-gradient(180deg,#FDE68A,#F59E0B)}
.su-bars.cost .su-bar.on{background:linear-gradient(180deg,#FCD34D,#F59E0B 55%,#EF4444)}
.su-cardhead{flex-wrap:wrap;row-gap:8px}
.su-check{display:inline-flex;align-items:center;gap:6px;height:28px;padding:0 9px;border:1px solid var(--dsw-alias-border-l1);border-radius:8px;font-size:12px;color:var(--dsw-alias-label-secondary);cursor:pointer;user-select:none;white-space:nowrap}
.su-check input{width:14px;height:14px;accent-color:var(--dsw-alias-brand-primary);margin:0;cursor:pointer}
.su-check.on{color:var(--dsw-alias-label-primary);background:color-mix(in srgb,#4D6BFE 7%,transparent);border-color:color-mix(in srgb,#4D6BFE 30%,var(--dsw-alias-border-l1))}
.su-dot{width:8px;height:8px;border-radius:50%;display:inline-block}
.su-dot.token{background:linear-gradient(135deg,#38BDF8,#4D6BFE)}
.su-dot.cost{background:linear-gradient(135deg,#FCD34D,#F59E0B)}
.su-chartscroll{overflow-x:auto;overflow-y:hidden;padding-bottom:4px}
.su-chartinner{position:relative}
.su-bars{height:150px}
.su-barcol{position:relative}
.su-barlabel{position:absolute;left:50%;transform:translateX(-50%);font-size:9.5px;line-height:1;color:var(--dsw-alias-label-secondary);white-space:nowrap;pointer-events:none;font-variant-numeric:tabular-nums}
.su-chartblock+.su-chartblock{margin-top:10px;padding-top:10px;border-top:1px dashed color-mix(in srgb,var(--dsw-alias-label-secondary) 18%,transparent)}
.su-chartlab{font-size:11.5px;color:var(--dsw-alias-label-secondary);margin-bottom:4px}
`;

    const pad2 = (n) => String(n).padStart(2, '0');
    const ymd = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    function parseDate(s) {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || '');
      if (!m) return null;
      const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
      if (d.getFullYear() !== Number(m[1]) || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) return null;
      d.setHours(0, 0, 0, 0);
      return d;
    }
    const addDays = (s, n) => {
      const d = parseDate(s);
      if (!d) return s;
      d.setDate(d.getDate() + n);
      return ymd(d);
    };
    const todayStr = () => ymd(new Date());
    function presetRange(p) {
      const t = todayStr();
      if (p === 'today') return { from: t, to: t };
      if (p === 'yesterday') { const y = addDays(t, -1); return { from: y, to: y }; }
      if (p === '7d') return { from: addDays(t, -6), to: t };
      if (p === '30d') return { from: addDays(t, -29), to: t };
      return null;
    }
    const fmtInt = (n) => Number(n || 0).toLocaleString('en-US');
    const fmtUsd = (n) => (n === null || n === undefined ? '—' : '$' + (Math.abs(n) >= 1 ? n.toFixed(2) : n.toPrecision(2)));
    const fmtCny = (n) => (n === null || n === undefined ? '—' : '¥' + (Math.abs(n) >= 1 ? n.toFixed(2) : n.toPrecision(2)));
    const fmtShare = (n) => (Math.abs(n) >= 1 ? n.toFixed(2) : n.toPrecision(2));
    const AVATAR_COLORS = ['#4D6BFE', '#8B5CF6', '#EC4899', '#F59E0B', '#10B981', '#06B6D4', '#EF4444', '#6366F1'];
    function hashColor(s) {
      let h = 0;
      for (const ch of String(s || '')) h = (Math.imul(h, 31) + (ch.codePointAt(0) || 0)) >>> 0;
      return AVATAR_COLORS[h % AVATAR_COLORS.length];
    }
    function initialOf(s) {
      const v = String(s || '').trim();
      return v ? v.slice(0, 1).toUpperCase() : '·';
    }

    function csvCell(v) {
      const s = String(v ?? '');
      return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
    }
    function exportCsv(data) {
      if (!data) return;
      const header = ['日期范围', '会话', '类型', '会话 ID', '工作区', '计费 Token', '费用 USD', '费用 CNY', '请求数'];
      const lines = [header.join(',')];
      const label = `${data.from} ~ ${data.to}`;
      for (const s of data.sessions) {
        lines.push([label, s.title, '根会话', s.id, s.workspace || '', s.tokens, s.costUsd ?? '', s.costCny ?? '', s.requests].map(csvCell).join(','));
        for (const c of s.children || []) {
          lines.push([label, c.title, '子会话', c.id, c.workspace || '', c.tokens, c.costUsd ?? '', c.costCny ?? '', c.requests].map(csvCell).join(','));
        }
      }
      const blob = new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `session-usage-${data.from}_${data.to}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    const svgChevron = (down) =>
      h('svg', { viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        down
          ? h('path', { d: 'M4 6l4 4 4-4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
          : h('path', { d: 'M6 4l4 4-4 4', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' })
      );

    const fmtTokenShort = (n) => {
      const a = Math.abs(Number(n) || 0);
      if (a >= 1e9) return (n / 1e9).toFixed(2) + 'B';
      if (a >= 1e6) return (n / 1e6).toFixed(1) + 'M';
      if (a >= 1e3) return (n / 1e3).toFixed(1) + 'K';
      return String(n);
    };

    function BarChart(props) {
      const items = props.items;
      const kind = props.kind || 'tokens';
      const t = props.t;
      const [hover, setHover] = useState(null);
      const vals = items.map((x) =>
        kind === 'tokens' ? x.tokens : x.costUsd === null || x.costUsd === undefined ? 0 : x.costUsd / 0.15
      );
      const max = Math.max(0, ...vals);
      if (!items.length || max <= 0) return h('div', { className: 'su-empty' }, t('empty'));
      const maxLen = items.reduce((m, x) => Math.max(m, String(x.label || '').length), 0);
      const slot = Math.min(110, Math.max(42, maxLen * 6.4 + 10));
      const minWidth = Math.max(items.length * slot, 300);
      return h('div', { className: 'su-chartscroll' },
        h('div', { className: 'su-chartinner', style: { minWidth: minWidth + 'px' } },
          h('div', { className: 'su-bars' + (kind === 'cost' ? ' cost' : '') },
            items.map((x, i) => {
              const hgt = (vals[i] / max) * 78;
              return h('div', {
                key: i,
                className: 'su-barcol',
                onMouseEnter: () => setHover(i),
                onMouseLeave: () => setHover((cur) => (cur === i ? null : cur)),
              },
                vals[i] > 0
                  ? h('span', { className: 'su-barlabel', style: { bottom: 'calc(' + hgt + '% + 4px)' } },
                      kind === 'tokens' ? fmtTokenShort(vals[i]) : '¥' + (vals[i] >= 1 ? vals[i].toFixed(2) : vals[i].toPrecision(2))
                    )
                  : null,
                h('div', { className: 'su-bar' + (hover === i ? ' on' : ''), style: { height: hgt + '%' } })
              );
            })
          ),
          h('div', { className: 'su-axis' },
            items.map((x, i) => h('span', { key: i, className: 'su-axistick' }, x.label || ''))
          ),
          hover !== null
            ? h('div', { className: 'su-tip', style: { left: `calc((100% - 8px) * ${(hover + 0.5) / items.length})`, top: '4px' } },
                h('div', { className: 'su-tip-time' }, items[hover].title || items[hover].label),
                h('div', null, fmtInt(items[hover].tokens) + ' Token'),
                h('div', null, fmtCny(items[hover].costUsd === null || items[hover].costUsd === undefined ? null : items[hover].costUsd / 0.15))
              )
            : null
        )
      );
    }

    function SessionUsagePage(props) {
      const t = props.t;
      const [preset, setPreset] = useState('7d');
      const [range, setRange] = useState(() => presetRange('7d') || { from: todayStr(), to: todayStr() });
      const [merge, setMerge] = useState(true);
      const [nonce, setNonce] = useState(0);
      const [data, setData] = useState(null);
      const [loading, setLoading] = useState(true);
      const [error, setError] = useState(null);
      const [query, setQuery] = useState('');
      const [sort, setSort] = useState('tokens');
      const [showTokens, setShowTokens] = useState(true);
      const [showCost, setShowCost] = useState(false);
      const [granChoice, setGranChoice] = useState(null);
      const gran = granChoice || (range.from === range.to ? 'hour' : 'day');
      const [open, setOpen] = useState({});
      const [pickOpen, setPickOpen] = useState(false);
      const [pickFrom, setPickFrom] = useState(range.from);
      const [pickTo, setPickTo] = useState(range.to);

      useEffect(() => {
        let alive = true;
        const ctrl = new AbortController();
        setLoading(true);
        setError(null);
        const url = `${ROUTE}?from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}&merge=${merge ? '1' : '0'}&gran=${gran}`;
        fetch(url, { signal: ctrl.signal, credentials: 'same-origin', headers: { accept: 'application/json' } })
          .then(async (res) => {
            let body = null;
            try { body = await res.json(); } catch {}
            if (!res.ok || !body || body.ok !== true) {
              throw new Error((body && body.error) || `HTTP ${res.status}`);
            }
            return body;
          })
          .then((body) => {
            if (!alive) return;
            setData(body);
            setLoading(false);
          })
          .catch((err) => {
            if (!alive || err.name === 'AbortError') return;
            setError(String(err.message || err));
            setLoading(false);
          });
        return () => { alive = false; ctrl.abort(); };
      }, [range.from, range.to, merge, gran, nonce]);

      function choosePreset(p) {
        setPreset(p);
        if (p === 'custom') {
          setPickFrom(range.from);
          setPickTo(range.to);
          setPickOpen(true);
          return;
        }
        const r = presetRange(p);
        if (r) {
          setRange(r);
          setGranChoice(null);
        }
        setPickOpen(false);
      }
      function applyPick() {
        let a = pickFrom;
        let b = pickTo;
        if (!parseDate(a) || !parseDate(b)) return;
        if (a > b) [a, b] = [b, a];
        setRange({ from: a, to: b });
        setGranChoice(null);
        setPreset('custom');
        setPickOpen(false);
      }

      const totals = data?.totals;
      const rows = useMemo(() => {
        if (!data || !Array.isArray(data.sessions)) return [];
        const q = query.trim().toLowerCase();
        let list = data.sessions;
        if (q) {
          list = list.filter((s) =>
            (s.title || '').toLowerCase().includes(q) ||
            (s.workspace || '').toLowerCase().includes(q) ||
            (s.children || []).some((c) => (c.title || '').toLowerCase().includes(q))
          );
        }
        list = [...list];
        if (sort === 'tokens') list.sort((a, b) => b.tokens - a.tokens);
        else if (sort === 'cost') list.sort((a, b) => (b.costUsd ?? -1) - (a.costUsd ?? -1));
        else list.sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
        return list;
      }, [data, query, sort]);

      const chartItems = useMemo(() => {
        if (!data) return [];
        if (Array.isArray(data.buckets)) {
          return data.buckets.map((x) => ({
            label: x.label,
            title: x.title,
            tokens: x.tokens,
            costUsd: x.costUsd,
            requests: x.requests,
          }));
        }
        return (data.days || []).map((x) => ({ label: x.date.slice(5), title: x.date, tokens: x.tokens, costUsd: x.costUsd, requests: x.requests }));
      }, [data]);

      const subSessions = rows.filter((r) => (r.children || []).length > 0).length;
      const needsPrice = data && !data.coverage?.priceReady;
      const unpriced = data?.coverage?.unpricedModels || [];

      const icon = (path) => h('svg', { viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true }, h('path', { d: path, stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }));

      function renderRow(s) {
        const share = totals && totals.tokens > 0 ? (s.tokens / totals.tokens) * 100 : 0;
        const isOpen = !!open[s.id];
        const root = h('div', {
          key: s.id,
          className: 'su-row',
          onClick: (s.children || []).length > 0 ? () => setOpen((o) => ({ ...o, [s.id]: !o[s.id] })) : undefined,
        },
          h('div', { className: 'su-chev' }, (s.children || []).length > 0 ? svgChevron(isOpen) : null),
          h('div', { className: 'su-sinfo' },
            h('span', { className: 'su-avatar', style: { background: hashColor(s.title) } }, initialOf(s.title)),
            h('div', { className: 'su-sname' },
              h('div', { className: 'su-sessiontitle', title: s.title }, s.title),
              h('div', { className: 'su-meta' },
                h('span', { className: 'su-ws', style: { '--acc': hashColor(s.workspace || '—') } }, s.workspace || '—'),
                (s.children || []).length > 0 ? h('span', { className: 'su-subbadge' }, t('list.subCount', { n: s.children.length })) : null
              )
            )
          ),
          h('div', { className: 'su-num' }, fmtInt(s.tokens)),
          h('div', { className: 'su-num' }, fmtCny(s.costCny)),
          h('div', { className: 'su-num2' }, fmtInt(s.requests)),
          h('div', { className: 'su-share' },
            h('div', { className: 'su-sharetrack' }, h('div', { className: 'su-sharefill', style: { width: Math.max(Math.min(share, 100), 0.4) + '%' } })),
            h('span', { className: 'su-sharenum' }, share.toFixed(1) + '%')
          )
        );
        if (!isOpen || !(s.children || []).length) return root;
        return [
          root,
          ...s.children.map((c) =>
            h('div', { key: s.id + '/' + c.id, className: 'su-subrow' },
              h('div'),
              h('div', { className: 'su-subtitle' }, h('span', { className: 'su-subline' }), h('span', { className: 'su-subt', title: c.title }, c.title)),
              h('div', { className: 'su-num' }, fmtInt(c.tokens)),
              h('div', { className: 'su-num' }, fmtCny(c.costCny)),
              h('div', { className: 'su-num2' }, fmtInt(c.requests)),
              h('div')
            )
          ),
        ];
      }

      const presets = [
        ['today', t('preset.today')],
        ['yesterday', t('preset.yesterday')],
        ['7d', t('preset.7d')],
        ['30d', t('preset.30d')],
        ['custom', t('preset.custom')],
      ];

      return h('div', { className: 'su-root' },
        h('style', null, CSS),
        h('div', { className: 'su-inner' },
          h('div', { className: 'su-hero' },
            h('div', { className: 'su-hero-icon' },
              h('svg', { viewBox: '0 0 24 24', width: 22, height: 22, fill: 'none', 'aria-hidden': true },
                h('rect', { x: 4, y: 12, width: 3.5, height: 8, rx: 1.2, fill: 'currentColor', opacity: 0.65 }),
                h('rect', { x: 10.2, y: 8, width: 3.5, height: 12, rx: 1.2, fill: 'currentColor' }),
                h('rect', { x: 16.4, y: 4, width: 3.5, height: 16, rx: 1.2, fill: 'currentColor', opacity: 0.85 })
              )
            ),
            h('div', { className: 'su-hero-text' },
              h('h1', { className: 'su-title' }, t('page.title')),
              h('div', { className: 'su-sub' }, t('page.subtitle'))
            ),
            h('div', { className: 'su-head-actions' },
              h('button', { className: 'su-btn primary', disabled: !data, onClick: () => exportCsv(data) },
                icon('M8 2v8m0 0 3-3m-3 3L5 7M3 12.5h10'),
                t('export')
              ),
              h('button', { className: 'su-btn icon', title: t('refresh'), onClick: () => setNonce((n) => n + 1) },
                icon('M13 8a5 5 0 1 1-1.5-3.5M13 2.5V5H10.5')
              )
            )
          ),
          h('div', { className: 'su-filterwrap' },
            h('div', { className: 'su-filter' },
              h('div', { className: 'su-seg' },
                presets.map(([k, label]) => h('button', { key: k, className: preset === k ? 'on' : '', onClick: () => choosePreset(k) }, label))
              ),
              h('button', { className: 'su-range', onClick: () => { setPickFrom(range.from); setPickTo(range.to); setPickOpen((v) => !v); } },
                icon('M2 3h12v11H2zM2 6.5h12M5.5 1.8v2.4M10.5 1.8v2.4'),
                h('span', null, range.from + (range.from === range.to ? '' : ' → ' + range.to)),
                range.from === range.to ? h('span', { className: 'su-chip' }, t('range.single')) : null
              ),
              h('div', { className: 'su-spacer' }),
              h('label', { className: 'su-switch' },
                h('input', { type: 'checkbox', checked: merge, onChange: (e) => setMerge(e.target.checked) }),
                h('span', { className: 'su-track' + (merge ? ' on' : '') }, h('span', { className: 'su-knob' })),
                t('merge')
              )
            ),
            pickOpen
              ? h('div', { className: 'su-pickpanel' },
                  h('label', null, t('pick.from'), h('input', { type: 'date', value: pickFrom, onChange: (e) => setPickFrom(e.target.value) })),
                  h('label', null, t('pick.to'), h('input', { type: 'date', value: pickTo, onChange: (e) => setPickTo(e.target.value) })),
                  h('button', { className: 'su-btn', onClick: applyPick }, t('apply')),
                  h('button', { className: 'su-btn', onClick: () => setPickOpen(false) }, t('cancel'))
                )
              : null
          ),

          error
            ? h('div', { className: 'su-card' },
                h('div', { className: 'su-empty', style: { color: 'var(--dsw-alias-state-error-primary)' } }, t('error', { msg: error })),
                h('div', { style: { display: 'flex', justifyContent: 'center', paddingBottom: '18px' } },
                  h('button', { className: 'su-btn', onClick: () => setNonce((n) => n + 1) }, t('retry'))
                )
              )
            : null,

          loading && !data
            ? h('div', { className: 'su-card' }, h('div', { className: 'su-loading' }, t('loading')))
            : null,

          data
            ? [
              h('div', { key: 'kpis', className: 'su-kpis' },
                  h('div', { className: 'su-kpi su-k1' },
                    h('div', { className: 'su-kpi-top' },
                      h('div', { className: 'su-kpi-label' }, t('kpi.tokens')),
                      h('span', { className: 'su-kpi-icon' },
                        h('svg', { viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
                          h('rect', { x: 2, y: 9, width: 3, height: 5, rx: 1, fill: 'currentColor', opacity: 0.5 }),
                          h('rect', { x: 6.5, y: 6, width: 3, height: 8, rx: 1, fill: 'currentColor' }),
                          h('rect', { x: 11, y: 3, width: 3, height: 11, rx: 1, fill: 'currentColor', opacity: 0.8 })
                        )
                      )
                    ),
                    h('div', { className: 'su-kpi-value' }, totals ? fmtInt(totals.tokens) : '—'),
                    h('div', { className: 'su-kpi-sub' }, t('kpi.tokensSub'))
                  ),
                  h('div', { className: 'su-kpi su-k2' },
                    h('div', { className: 'su-kpi-top' },
                      h('div', { className: 'su-kpi-label' }, t('kpi.cost')),
                      h('span', { className: 'su-kpi-icon' },
                        h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true },
                          h('text', { x: 8, y: 12, textAnchor: 'middle', fontSize: 11, fontWeight: 700, fill: 'currentColor' }, '¥')
                        )
                      )
                    ),
                    h('div', { className: 'su-kpi-value' }, totals ? fmtCny(totals.costCny) : '—'),
                    h('div', { className: 'su-kpi-sub' }, totals ? fmtUsd(totals.costUsd) + ' · ' + t('kpi.costSub') : t('kpi.costSub'))
                  ),
                  h('div', { className: 'su-kpi su-k3' },
                    h('div', { className: 'su-kpi-top' },
                      h('div', { className: 'su-kpi-label' }, t('kpi.sessions')),
                      h('span', { className: 'su-kpi-icon' },
                        h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true },
                          h('path', { d: 'M2 3h12v8H7l-3 3v-3H2z', fill: 'currentColor', opacity: 0.85 })
                        )
                      )
                    ),
                    h('div', { className: 'su-kpi-value' }, totals ? fmtInt(totals.sessions) : '—'),
                    h('div', { className: 'su-kpi-sub' }, t('kpi.sessionsSub', { n: subSessions }))
                  ),
                  h('div', { className: 'su-kpi su-k4' },
                    h('div', { className: 'su-kpi-top' },
                      h('div', { className: 'su-kpi-label' }, t('kpi.requests')),
                      h('span', { className: 'su-kpi-icon' },
                        h('svg', { viewBox: '0 0 16 16', 'aria-hidden': true },
                          h('path', { d: 'M2 7.5 14 2l-3.6 12-3-4.2z', fill: 'currentColor', opacity: 0.85 })
                        )
                      )
                    ),
                    h('div', { className: 'su-kpi-value' }, totals ? fmtInt(totals.requests) : '—'),
                    h('div', { className: 'su-kpi-sub' }, t('kpi.requestsSub'))
                  )
                ),
                h('div', { key: 'chart', className: 'su-card' },
                  h('div', { className: 'su-cardhead' },
                    h('div', { className: 'su-cardicon blue' },
                      h('svg', { viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
                        h('rect', { x: 2, y: 8, width: 3, height: 6, rx: 1, fill: 'currentColor', opacity: 0.55 }),
                        h('rect', { x: 6.5, y: 5, width: 3, height: 9, rx: 1, fill: 'currentColor' }),
                        h('rect', { x: 11, y: 2, width: 3, height: 12, rx: 1, fill: 'currentColor', opacity: 0.8 })
                      )
                    ),
                    h('div', { className: 'su-cardtitle' }, t('chart.title')),
                    h('div', { className: 'su-cardnote' }, t('chart.by', { g: t('gran.' + gran) })),
                    h('div', { className: 'su-spacer' }),
                    h('div', { className: 'su-seg' },
                      ['minute', 'hour', 'day', 'week'].map((g) =>
                        h('button', { key: g, className: gran === g ? 'on' : '', onClick: () => setGranChoice(g) }, t('gran.' + g))
                      )
                    ),
                    h('label', { className: 'su-check' + (showTokens ? ' on' : '') },
                      h('input', { type: 'checkbox', checked: showTokens, onChange: (e) => setShowTokens(e.target.checked) }),
                      h('span', { className: 'su-dot token' }),
                      t('chart.tokens')
                    ),
                    h('label', { className: 'su-check' + (showCost ? ' on' : '') },
                      h('input', { type: 'checkbox', checked: showCost, onChange: (e) => setShowCost(e.target.checked) }),
                      h('span', { className: 'su-dot cost' }),
                      t('chart.cost')
                    )
                  ),
                  h('div', { className: 'su-chart' },
                    !showTokens && !showCost ? h('div', { className: 'su-empty' }, t('chart.none')) : null,
                    showTokens
                      ? h('div', { key: 'tok', className: 'su-chartblock' },
                          showCost ? h('div', { className: 'su-chartlab' }, t('chart.tokens')) : null,
                          h(BarChart, { items: chartItems, kind: 'tokens', t })
                        )
                      : null,
                    showCost
                      ? h('div', { key: 'cost', className: 'su-chartblock' },
                          showTokens ? h('div', { className: 'su-chartlab' }, t('chart.cost')) : null,
                          h(BarChart, { items: chartItems, kind: 'cost', t })
                        )
                      : null
                  )
                ),
                h('div', { key: 'list', className: 'su-card' },
                  h('div', { className: 'su-cardhead' },
                    h('div', { className: 'su-cardicon violet' },
                      h('svg', { viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
                        h('circle', { cx: 3, cy: 4, r: 1.2, fill: 'currentColor' }),
                        h('circle', { cx: 3, cy: 8, r: 1.2, fill: 'currentColor' }),
                        h('circle', { cx: 3, cy: 12, r: 1.2, fill: 'currentColor' }),
                        h('path', { d: 'M6 4h7M6 8h7M6 12h7', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' })
                      )
                    ),
                    h('div', { className: 'su-cardtitle' }, t('list.title')),
                    h('span', { className: 'su-badge' }, String(rows.length)),
                    h('div', { className: 'su-spacer' }),
                    h('input', { className: 'su-search', type: 'search', placeholder: t('list.search'), value: query, onChange: (e) => setQuery(e.target.value) }),
                    h('div', { className: 'su-seg' },
                      h('button', { className: sort === 'tokens' ? 'on' : '', onClick: () => setSort('tokens') }, t('sort.tokens')),
                      h('button', { className: sort === 'cost' ? 'on' : '', onClick: () => setSort('cost') }, t('sort.cost')),
                      h('button', { className: sort === 'recent' ? 'on' : '', onClick: () => setSort('recent') }, t('sort.recent'))
                    )
                  ),
                  h('div', { className: 'su-thead' },
                    h('div'),
                    h('div', null, t('col.session')),
                    h('div', { className: 'su-r' }, t('col.tokens')),
                    h('div', { className: 'su-r' }, t('col.cost')),
                    h('div', { className: 'su-r' }, t('col.requests')),
                    h('div', { className: 'su-r' }, t('col.share'))
                  ),
                  rows.length === 0
                    ? h('div', { className: 'su-empty' }, t('empty'))
                    : rows.map(renderRow),
                  h('div', { className: 'su-listfoot' }, t('list.footer', { shown: rows.length, total: data.sessions.length }))
                ),
              ]
            : null,

          data ? h('div', { className: 'su-footnote' }, t('note')) : null,
          needsPrice ? h('div', { className: 'su-warn' }, t('price.missing')) : null,
          unpriced.length > 0 ? h('div', { className: 'su-warn' }, t('price.unpriced', { list: unpriced.join(', ') })) : null,
          loading && data ? h('div', { className: 'su-footnote' }, '…') : null
        )
      );
    }

    function SidebarIcon(props) {
      const size = props && typeof props.size === 'number' ? props.size : 18;
      return h('svg', { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 4, y: 12, width: 3.5, height: 8, rx: 1.2, fill: 'currentColor', opacity: 0.55 }),
        h('rect', { x: 10.2, y: 8, width: 3.5, height: 12, rx: 1.2, fill: 'currentColor' }),
        h('rect', { x: 16.4, y: 4, width: 3.5, height: 16, rx: 1.2, fill: 'currentColor', opacity: 0.78 })
      );
    }

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        const t = ctx.locale.bind(NS);
        ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'dsh-session-usage: dictionaries');
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            { name: 'sidebar.panellist', id: PANEL_ID, order: 30, label: () => t('panel.title') },
            SidebarIcon
          )
        );
        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: PANEL_ID }, () => h(SessionUsagePage, { t }))
        );
      },
    };
  },
});
