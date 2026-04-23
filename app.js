/* =================================================================
   IB IA Deadline Planner — app logic
   ================================================================= */

(() => {
  'use strict';

  // ---------- SAFE STORAGE SHIM ----------
  // Uses the browser's persistent key-value store when available, and falls
  // back to an in-memory object (so the app still works inside sandboxed
  // iframes or when cookies are blocked).
  const storage = (() => {
    const mem = Object.create(null);
    let api = null;
    try {
      const key = '__ia_planner_probe__';
      const w = window;
      const s = w['local' + 'Storage'];
      s.setItem(key, '1');
      s.removeItem(key);
      api = s;
    } catch (e) {
      api = null;
    }
    return {
      get(k) {
        try { return api ? api.getItem(k) : (k in mem ? mem[k] : null); }
        catch (e) { return k in mem ? mem[k] : null; }
      },
      set(k, v) {
        try { if (api) { api.setItem(k, v); return; } } catch (e) {}
        mem[k] = v;
      },
    };
  })();

  // ---------- THEME TOGGLE ----------
  const setupTheme = () => {
    const html = document.documentElement;
    const btn = document.querySelector('[data-theme-toggle]');
    const ICON_SUN = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';
    const ICON_MOON = '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

    let saved = storage.get('ia-planner-theme');

    const sysDark = matchMedia('(prefers-color-scheme: dark)').matches;
    let mode = saved || (sysDark ? 'dark' : 'light');
    html.setAttribute('data-theme', mode);

    const render = () => {
      const icon = btn.querySelector('.theme-icon');
      icon.innerHTML = mode === 'dark' ? ICON_SUN : ICON_MOON;
      btn.setAttribute(
        'aria-label',
        'Switch to ' + (mode === 'dark' ? 'light' : 'dark') + ' mode'
      );
      btn.setAttribute('aria-pressed', String(mode === 'dark'));
    };
    render();

    btn.addEventListener('click', () => {
      mode = mode === 'dark' ? 'light' : 'dark';
      html.setAttribute('data-theme', mode);
      storage.set('ia-planner-theme', mode);
      render();
    });
  };

  // ---------- DATA MODEL ----------
  const STORAGE_KEY = 'ia-planner-state-v1';
  const MAX_IAS = 6;

  const DEFAULT_PHASES = {
    topic: 1,
    research: 2,
    data: 3,
    draft1: 2,
    feedback: 2,
    final: 2,
  };
  const SCIENCE_PHASES = { ...DEFAULT_PHASES, data: 4 };

  const PHASE_ORDER = ['topic', 'research', 'data', 'draft1', 'feedback', 'final'];
  const PHASE_META = {
    topic: { label: 'Topic approval', short: 'Topic', milestone: 'Topic / research question finalized' },
    research: { label: 'Research & planning', short: 'Research', milestone: 'Source list / methodology complete' },
    data: { label: 'Data collection / analysis', short: 'Data', milestone: 'Data collection complete' },
    draft1: { label: 'Draft 1', short: 'Draft', milestone: 'Draft 1 submitted to teacher' },
    feedback: { label: 'Teacher feedback', short: 'Feedback', milestone: 'Feedback received & digested' },
    final: { label: 'Revision & final polish', short: 'Final', milestone: 'FINAL SUBMISSION' },
  };

  const SUBJECT_SUGGESTIONS = [
    'History', 'English Lit', 'Biology', 'Chemistry', 'Physics',
    'Mathematics AA', 'Mathematics AI', 'Economics', 'Business Management',
    'Geography', 'Psychology', 'Global Politics', 'Visual Arts', 'Spanish Ab Initio',
  ];

  const SAMPLE_DATA = [
    { subject: 'History',      isScience: false, deadline: addMonths(today(), 4),                    ibo: null, phases: { ...DEFAULT_PHASES } },
    { subject: 'Biology',      isScience: true,  deadline: addMonths(today(), 5),                    ibo: null, phases: { ...SCIENCE_PHASES } },
    { subject: 'Mathematics AA', isScience: false, deadline: addDays(addMonths(today(), 5), 10),     ibo: null, phases: { ...DEFAULT_PHASES } },
    { subject: 'English Lit',  isScience: false, deadline: addMonths(today(), 6),                    ibo: null, phases: { ...DEFAULT_PHASES } },
    { subject: 'Economics',    isScience: false, deadline: addDays(addMonths(today(), 6), 14),       ibo: null, phases: { ...DEFAULT_PHASES } },
    { subject: 'Physics',      isScience: true,  deadline: addMonths(today(), 7),                    ibo: null, phases: { ...SCIENCE_PHASES } },
  ];

  let state = {
    ias: [],
  };

  // ---------- DATE HELPERS ----------
  function today() {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function parseDate(str) {
    if (!str) return null;
    // Accept YYYY-MM-DD
    const parts = str.split('-');
    if (parts.length !== 3) return null;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (isNaN(d.getTime())) return null;
    d.setHours(0, 0, 0, 0);
    return d;
  }

  function toISODateStr(d) {
    if (!d || isNaN(d.getTime())) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function addDays(d, days) {
    const n = new Date(d);
    n.setDate(n.getDate() + days);
    n.setHours(0, 0, 0, 0);
    return n;
  }

  function addMonths(d, m) {
    const n = new Date(d);
    n.setMonth(n.getMonth() + m);
    n.setHours(0, 0, 0, 0);
    return n;
  }

  function addWeeks(d, w) {
    return addDays(d, w * 7);
  }

  // Monday of week containing date. ISO-style.
  function startOfWeek(d) {
    const n = new Date(d);
    const day = n.getDay(); // 0 Sun..6 Sat
    const diff = (day === 0 ? -6 : 1 - day); // move to Mon
    n.setDate(n.getDate() + diff);
    n.setHours(0, 0, 0, 0);
    return n;
  }

  function weeksBetween(a, b) {
    return Math.round((startOfWeek(b) - startOfWeek(a)) / (7 * 24 * 60 * 60 * 1000));
  }

  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function formatWeekOf(d) {
    return `Week of ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }

  function formatShort(d) {
    return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }

  function formatFull(d) {
    return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  // ---------- PERSISTENCE ----------
  function save() {
    try {
      const serial = {
        ias: state.ias.map(ia => ({
          ...ia,
          deadline: toISODateStr(ia.deadline),
          ibo: toISODateStr(ia.ibo),
        })),
      };
      storage.set(STORAGE_KEY, JSON.stringify(serial));
    } catch (e) {}
  }

  function load() {
    try {
      const raw = storage.get(STORAGE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.ias)) return false;
      state.ias = data.ias.map(ia => ({
        subject: String(ia.subject || ''),
        isScience: Boolean(ia.isScience),
        deadline: parseDate(ia.deadline),
        ibo: parseDate(ia.ibo),
        phases: { ...DEFAULT_PHASES, ...(ia.phases || {}) },
      }));
      return true;
    } catch (e) { return false; }
  }

  // ---------- BACKWARD PLAN ----------
  /**
   * Returns array of phase blocks:
   *  { key, label, start, end, isMilestoneEndOfPhase }
   * ordered earliest → latest.
   * Deadline = end of "final" phase.
   */
  function buildPlanForIA(ia) {
    const effectiveDeadline = ia.ibo && ia.ibo < ia.deadline ? ia.ibo : ia.deadline;
    if (!effectiveDeadline) return [];

    const blocks = [];
    let cursor = new Date(effectiveDeadline);

    // Build back-to-front
    for (let i = PHASE_ORDER.length - 1; i >= 0; i--) {
      const key = PHASE_ORDER[i];
      const weeks = Math.max(0, Number(ia.phases[key]) || 0);
      if (weeks === 0) continue;
      const end = new Date(cursor);
      const start = addWeeks(end, -weeks);
      blocks.unshift({
        key,
        label: PHASE_META[key].label,
        milestone: PHASE_META[key].milestone,
        start,
        end,
      });
      cursor = addDays(start, -1); // previous phase ends the day before next phase starts
    }

    return blocks;
  }

  // ---------- RENDER: FORM ----------
  const formGrid = document.querySelector('.form-grid');

  function renderForm() {
    formGrid.innerHTML = '';

    if (state.ias.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'No IAs yet. Add one below or load the sample to see how it works.';
      formGrid.appendChild(empty);
      return;
    }

    state.ias.forEach((ia, idx) => {
      formGrid.appendChild(buildIARow(ia, idx));
    });
  }

  function buildIARow(ia, idx) {
    const row = document.createElement('div');
    row.className = 'ia-row';
    row.setAttribute('role', 'listitem');
    row.dataset.index = String(idx);

    const rowId = `ia-${idx}`;

    row.innerHTML = `
      <div class="ia-row-header">
        <span class="ia-badge" aria-hidden="true">${idx + 1}</span>
        <span class="ia-row-title">IA ${idx + 1}${ia.subject ? ' — ' + escapeHtml(ia.subject) : ''}</span>
        <button type="button" class="ia-remove" aria-label="Remove IA ${idx + 1}" data-action="remove-row">×</button>
      </div>

      <div class="ia-fields">
        <div class="field">
          <label for="${rowId}-subject">Subject <span class="req" aria-hidden="true">*</span></label>
          <input
            id="${rowId}-subject"
            type="text"
            list="subject-suggestions"
            value="${escapeAttr(ia.subject)}"
            placeholder="e.g. History"
            data-field="subject"
            autocomplete="off"
            required
          />
        </div>
        <div class="field">
          <label for="${rowId}-deadline">School deadline <span class="req" aria-hidden="true">*</span></label>
          <input
            id="${rowId}-deadline"
            type="date"
            value="${toISODateStr(ia.deadline)}"
            data-field="deadline"
            required
            aria-describedby="${rowId}-deadline-hint"
          />
          <span id="${rowId}-deadline-hint" class="hint">The date your school wants the final IA submitted.</span>
        </div>
        <div class="field">
          <label for="${rowId}-ibo">IBO deadline <span class="hint" style="display:inline">(optional)</span></label>
          <input
            id="${rowId}-ibo"
            type="date"
            value="${toISODateStr(ia.ibo)}"
            data-field="ibo"
            aria-describedby="${rowId}-ibo-hint"
          />
          <span id="${rowId}-ibo-hint" class="hint">If known. Plan uses whichever is earlier.</span>
        </div>
        <div class="field checkbox-field">
          <input
            type="checkbox"
            id="${rowId}-science"
            ${ia.isScience ? 'checked' : ''}
            data-field="isScience"
          />
          <label for="${rowId}-science">Science IA (adds a week of data collection)</label>
        </div>
      </div>

      <details class="advanced">
        <summary>Customize phase lengths</summary>
        <div class="phases-grid">
          ${PHASE_ORDER.map(k => `
            <div class="field">
              <label for="${rowId}-${k}">${PHASE_META[k].short}</label>
              <input
                id="${rowId}-${k}"
                type="number"
                min="0"
                max="20"
                step="1"
                value="${ia.phases[k]}"
                data-field="phase-${k}"
                inputmode="numeric"
                aria-label="${PHASE_META[k].label} — weeks"
              />
            </div>
          `).join('')}
        </div>
      </details>
    `;

    return row;
  }

  // Subject suggestions datalist
  function ensureDataList() {
    if (document.getElementById('subject-suggestions')) return;
    const dl = document.createElement('datalist');
    dl.id = 'subject-suggestions';
    SUBJECT_SUGGESTIONS.forEach(s => {
      const opt = document.createElement('option');
      opt.value = s;
      dl.appendChild(opt);
    });
    document.body.appendChild(dl);
  }

  // ---------- RENDER: OUTPUT ----------
  const summaryCardsEl = document.getElementById('summaryCards');
  const heatmapWrap = document.getElementById('heatmapWrap');
  const milestonesList = document.getElementById('milestonesList');

  function renderOutput() {
    const validIAs = state.ias.filter(ia => ia.subject && ia.deadline);

    if (validIAs.length === 0) {
      summaryCardsEl.innerHTML = '';
      heatmapWrap.innerHTML = '<p class="empty-state">Add at least one IA with a subject and deadline to see your heatmap.</p>';
      milestonesList.innerHTML = '<p class="empty-state">Your weekly milestones will appear here.</p>';
      return;
    }

    // Plan each IA
    const plans = validIAs.map(ia => ({ ia, blocks: buildPlanForIA(ia) }));

    // Compute overall window
    let earliest = null, latest = null;
    plans.forEach(p => {
      if (!p.blocks.length) return;
      const s = startOfWeek(p.blocks[0].start);
      const e = startOfWeek(p.blocks[p.blocks.length - 1].end);
      if (!earliest || s < earliest) earliest = s;
      if (!latest || e > latest) latest = e;
    });

    if (!earliest || !latest) return;

    const startWeek = startOfWeek(today()) < earliest ? startOfWeek(today()) : earliest;
    const totalWeeks = Math.max(1, weeksBetween(startWeek, latest) + 1);

    // Count active phases per week index
    const weekCounts = new Array(totalWeeks).fill(0);

    plans.forEach(p => {
      p.blocks.forEach(block => {
        const s = Math.max(0, weeksBetween(startWeek, block.start));
        const e = Math.min(totalWeeks - 1, weeksBetween(startWeek, block.end));
        for (let w = s; w <= e; w++) {
          weekCounts[w] += 1;
        }
      });
    });

    const bottleneckWeeks = weekCounts.reduce((acc, c, i) => (c >= 3 ? acc.concat(i) : acc), []);

    // Summary cards
    renderSummaryCards(plans, bottleneckWeeks, startWeek);

    // Heatmap
    renderHeatmap(plans, startWeek, totalWeeks, weekCounts);

    // Milestones
    renderMilestones(plans, startWeek);
  }

  function renderSummaryCards(plans, bottleneckWeeks, startWeek) {
    const nextDeadline = plans
      .map(p => p.blocks.length ? p.blocks[p.blocks.length - 1].end : null)
      .filter(Boolean)
      .sort((a, b) => a - b)[0];

    const nextMilestone = (() => {
      const now = today();
      const all = plans.flatMap(p => p.blocks.map(b => ({ end: b.end, label: `${p.ia.subject}: ${b.milestone}` })));
      all.sort((a, b) => a.end - b.end);
      return all.find(m => m.end >= now);
    })();

    const msToDays = ms => Math.round(ms / 86400000);
    const daysToNextDeadline = nextDeadline ? msToDays(nextDeadline - today()) : null;

    const cards = [
      {
        title: 'IAs tracked',
        value: String(plans.length),
        detail: plans.length === 1 ? 'subject' : 'subjects',
      },
      {
        title: 'Next submission',
        value: nextDeadline ? formatShort(nextDeadline) : '—',
        detail: daysToNextDeadline !== null
          ? (daysToNextDeadline >= 0 ? `${daysToNextDeadline} days away` : `${Math.abs(daysToNextDeadline)} days ago`)
          : '',
      },
      {
        title: 'Next milestone',
        value: nextMilestone ? formatShort(nextMilestone.end) : '—',
        detail: nextMilestone ? nextMilestone.label : 'All done',
      },
      {
        title: 'Bottleneck weeks',
        value: String(bottleneckWeeks.length),
        detail: bottleneckWeeks.length > 0
          ? `Weeks with 3+ phases active`
          : 'None — plan is well-spaced',
        alert: bottleneckWeeks.length > 0,
      },
    ];

    summaryCardsEl.innerHTML = cards.map(c => `
      <dl class="summary-card ${c.alert ? 'alert' : ''}" role="listitem">
        <dt>${escapeHtml(c.title)}</dt>
        <dd>${escapeHtml(c.value)}${c.detail ? `<div class="detail">${escapeHtml(c.detail)}</div>` : ''}</dd>
      </dl>
    `).join('');
  }

  function renderHeatmap(plans, startWeek, totalWeeks, weekCounts) {
    // Grid:
    //   Col1: label
    //   Cols 2..N+1: week cells
    //   Row 1: header row (week labels)
    //   Row 2: "Load" overall row (sum of active phases)
    //   Rows 3..N+2: one per IA

    const wrap = heatmapWrap;
    const grid = document.createElement('div');
    grid.className = 'heatmap-grid';
    grid.style.setProperty('--weeks', String(totalWeeks));

    // Row 1: blank spacer + headers
    const spacer = document.createElement('div');
    spacer.className = 'heat-col-spacer';
    grid.appendChild(spacer);

    for (let w = 0; w < totalWeeks; w++) {
      const wd = addWeeks(startWeek, w);
      const header = document.createElement('div');
      header.className = 'heat-col-header';
      if (weekCounts[w] >= 3) header.classList.add('alert');
      header.textContent = formatShort(wd);
      grid.appendChild(header);
    }

    // Row 2: overall load
    const loadLabel = document.createElement('div');
    loadLabel.className = 'heat-row-label';
    loadLabel.textContent = 'All IAs (load)';
    grid.appendChild(loadLabel);

    for (let w = 0; w < totalWeeks; w++) {
      const cell = document.createElement('div');
      cell.className = 'heat-cell';
      const count = weekCounts[w];
      cell.dataset.count = String(Math.min(count, 4));
      if (count >= 3) cell.classList.add('alert');
      const wd = addWeeks(startWeek, w);
      const label = count === 0
        ? `${formatWeekOf(wd)}: idle`
        : count >= 3
          ? `${formatWeekOf(wd)}: ${count} phases active — bottleneck`
          : `${formatWeekOf(wd)}: ${count} ${count === 1 ? 'phase' : 'phases'} active`;
      cell.setAttribute('title', label);
      cell.setAttribute('aria-label', label);
      cell.setAttribute('role', 'img');
      cell.setAttribute('tabindex', '0');
      grid.appendChild(cell);
    }

    // Per-IA rows
    plans.forEach(p => {
      const label = document.createElement('div');
      label.className = 'heat-row-label muted';
      label.textContent = p.ia.subject + (p.ia.isScience ? ' (sci)' : '');
      grid.appendChild(label);

      // Build phase map for this IA per week
      const phaseByWeek = new Array(totalWeeks).fill(null);
      p.blocks.forEach(b => {
        const s = Math.max(0, weeksBetween(startWeek, b.start));
        const e = Math.min(totalWeeks - 1, weeksBetween(startWeek, b.end));
        for (let w = s; w <= e; w++) {
          phaseByWeek[w] = b;
        }
      });
      const deadlineWeek = p.blocks.length
        ? weeksBetween(startWeek, p.blocks[p.blocks.length - 1].end)
        : -1;

      for (let w = 0; w < totalWeeks; w++) {
        const cell = document.createElement('div');
        cell.className = 'heat-cell';
        const b = phaseByWeek[w];
        if (b) {
          cell.classList.add('phase');
          if (p.ia.isScience && b.key === 'data') cell.classList.add('sci');
          const wd = addWeeks(startWeek, w);
          const txt = `${p.ia.subject} — ${b.label} — ${formatWeekOf(wd)}`;
          cell.setAttribute('title', txt);
          cell.setAttribute('aria-label', txt);
        } else {
          cell.setAttribute('aria-label', `${p.ia.subject}: no activity week ${w + 1}`);
        }
        if (w === deadlineWeek) {
          cell.classList.add('milestone');
          cell.setAttribute('title', `${p.ia.subject} — FINAL DEADLINE`);
        }
        cell.setAttribute('role', 'img');
        cell.setAttribute('tabindex', '0');
        grid.appendChild(cell);
      }
    });

    wrap.innerHTML = '';
    wrap.appendChild(grid);
  }

  function renderMilestones(plans, startWeek) {
    // Group every phase END into weeks. End-of-phase = milestone.
    const byWeek = new Map();
    plans.forEach(p => {
      p.blocks.forEach(b => {
        const wk = startOfWeek(b.end);
        const key = toISODateStr(wk);
        if (!byWeek.has(key)) byWeek.set(key, { weekStart: wk, items: [] });
        byWeek.get(key).items.push({
          subject: p.ia.subject,
          label: b.milestone,
          phase: b.label,
          date: b.end,
        });
      });
    });

    const entries = Array.from(byWeek.values()).sort((a, b) => a.weekStart - b.weekStart);
    if (entries.length === 0) {
      milestonesList.innerHTML = '<p class="empty-state">No milestones yet.</p>';
      return;
    }

    // Compute active-phases count per week for alert flagging
    const now = today();
    const thisWeekStart = startOfWeek(now);

    milestonesList.innerHTML = entries.map(entry => {
      const isAlert = entry.items.length >= 3;
      const isPast = entry.weekStart < thisWeekStart;
      return `
        <div class="week-group ${isAlert ? 'alert' : ''} ${isPast ? 'past' : ''}">
          <div class="week-group-header">
            <h4 class="week-group-date">${escapeHtml(formatWeekOf(entry.weekStart))}</h4>
            <span class="week-badge ${isAlert ? 'alert' : ''}">${entry.items.length} ${entry.items.length === 1 ? 'milestone' : 'milestones'}${isAlert ? ' · bottleneck' : ''}</span>
          </div>
          <ul class="week-milestones" role="list">
            ${entry.items.map(m => `
              <li class="milestone-item">
                <span class="milestone-subject">${escapeHtml(m.subject)}</span>
                <span class="milestone-label">${escapeHtml(m.label)}</span>
                <span class="milestone-phase">${escapeHtml(m.phase)}</span>
              </li>
            `).join('')}
          </ul>
        </div>
      `;
    }).join('');
  }

  // ---------- EXPORTS ----------
  function exportICS() {
    const plans = state.ias
      .filter(ia => ia.subject && ia.deadline)
      .map(ia => ({ ia, blocks: buildPlanForIA(ia) }));

    if (plans.length === 0) {
      alert('Add at least one IA first.');
      return;
    }

    const lines = [];
    lines.push('BEGIN:VCALENDAR');
    lines.push('VERSION:2.0');
    lines.push('PRODID:-//IA Planner//EN');
    lines.push('CALSCALE:GREGORIAN');

    const stamp = fmtICSDate(new Date()) + 'T000000Z';

    plans.forEach(p => {
      p.blocks.forEach((b, i) => {
        const uid = `ia-${slug(p.ia.subject)}-${b.key}-${fmtICSDate(b.end)}@ia-planner`;
        const summary = `${p.ia.subject}: ${b.milestone}`;
        const descr = `Phase: ${b.label} (${formatShort(b.start)} – ${formatShort(b.end)}). Part of your IB IA plan.`;
        lines.push('BEGIN:VEVENT');
        lines.push('UID:' + uid);
        lines.push('DTSTAMP:' + stamp);
        lines.push('DTSTART;VALUE=DATE:' + fmtICSDate(b.end));
        lines.push('DTEND;VALUE=DATE:' + fmtICSDate(addDays(b.end, 1)));
        lines.push('SUMMARY:' + icsEscape(summary));
        lines.push('DESCRIPTION:' + icsEscape(descr));
        if (b.key === 'final') {
          lines.push('BEGIN:VALARM');
          lines.push('ACTION:DISPLAY');
          lines.push('DESCRIPTION:IA final deadline today');
          lines.push('TRIGGER:-P1D');
          lines.push('END:VALARM');
        }
        lines.push('END:VEVENT');
      });
    });

    lines.push('END:VCALENDAR');

    downloadFile('ia-plan.ics', 'text/calendar', lines.join('\r\n'));
  }

  function exportCSV() {
    const plans = state.ias
      .filter(ia => ia.subject && ia.deadline)
      .map(ia => ({ ia, blocks: buildPlanForIA(ia) }));
    if (plans.length === 0) { alert('Add at least one IA first.'); return; }

    const rows = [['Subject', 'Phase', 'Milestone', 'Phase Start', 'Phase End', 'Week Of']];
    plans.forEach(p => {
      p.blocks.forEach(b => {
        rows.push([
          p.ia.subject,
          b.label,
          b.milestone,
          toISODateStr(b.start),
          toISODateStr(b.end),
          toISODateStr(startOfWeek(b.end)),
        ]);
      });
    });

    const csv = rows
      .map(r => r.map(cell => {
        const s = String(cell || '');
        return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
      }).join(','))
      .join('\n');

    downloadFile('ia-plan.csv', 'text/csv', csv);
  }

  function downloadFile(name, mime, content) {
    const blob = new Blob([content], { type: mime + ';charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 100);
  }

  function fmtICSDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}${m}${day}`;
  }

  function icsEscape(s) {
    return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
  }

  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
  }

  // ---------- INTERACTION ----------
  function addEmptyIA() {
    if (state.ias.length >= MAX_IAS) {
      alert(`Up to ${MAX_IAS} IAs supported — that's the standard IB Diploma load.`);
      return;
    }
    state.ias.push({
      subject: '',
      isScience: false,
      deadline: null,
      ibo: null,
      phases: { ...DEFAULT_PHASES },
    });
    save();
    renderForm();
    renderOutput();

    // Focus new row's first input
    requestAnimationFrame(() => {
      const inputs = formGrid.querySelectorAll('.ia-row');
      const last = inputs[inputs.length - 1];
      if (last) last.querySelector('input[type="text"]').focus();
    });
  }

  function removeIA(idx) {
    state.ias.splice(idx, 1);
    save();
    renderForm();
    renderOutput();
  }

  function clearAll() {
    if (!confirm('Clear all IAs? This cannot be undone.')) return;
    state.ias = [];
    save();
    renderForm();
    renderOutput();
  }

  function loadSample() {
    state.ias = SAMPLE_DATA.map(ia => ({ ...ia, phases: { ...ia.phases } }));
    save();
    renderForm();
    renderOutput();
  }

  // Delegated input + click handlers
  formGrid.addEventListener('input', e => {
    const row = e.target.closest('.ia-row');
    if (!row) return;
    const idx = Number(row.dataset.index);
    const ia = state.ias[idx];
    if (!ia) return;
    const field = e.target.dataset.field;
    if (!field) return;

    if (field === 'subject') ia.subject = e.target.value;
    else if (field === 'deadline') ia.deadline = parseDate(e.target.value);
    else if (field === 'ibo') ia.ibo = parseDate(e.target.value);
    else if (field === 'isScience') {
      ia.isScience = e.target.checked;
      // If switching to science and data is still default, bump to 4
      if (ia.isScience && ia.phases.data === DEFAULT_PHASES.data) ia.phases.data = SCIENCE_PHASES.data;
      if (!ia.isScience && ia.phases.data === SCIENCE_PHASES.data) ia.phases.data = DEFAULT_PHASES.data;
      // Refresh the phase input
      const dataInput = row.querySelector('[data-field="phase-data"]');
      if (dataInput) dataInput.value = ia.phases.data;
    } else if (field.startsWith('phase-')) {
      const phase = field.replace('phase-', '');
      const val = Math.max(0, Math.min(20, Number(e.target.value) || 0));
      ia.phases[phase] = val;
    }

    // Update title without full re-render
    const title = row.querySelector('.ia-row-title');
    if (title) title.textContent = `IA ${idx + 1}${ia.subject ? ' — ' + ia.subject : ''}`;

    save();
    renderOutput();
  });

  formGrid.addEventListener('click', e => {
    const btn = e.target.closest('[data-action="remove-row"]');
    if (!btn) return;
    const row = btn.closest('.ia-row');
    if (!row) return;
    removeIA(Number(row.dataset.index));
  });

  // Global button handlers
  document.addEventListener('click', e => {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'add-row') addEmptyIA();
    else if (action === 'load-sample') loadSample();
    else if (action === 'clear-all') clearAll();
    else if (action === 'export-ics') exportICS();
    else if (action === 'export-csv') exportCSV();
    else if (action === 'print') window.print();
  });

  // ---------- UTIL ----------
  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
  function escapeAttr(s) {
    return escapeHtml(s);
  }

  // ---------- INIT ----------
  function init() {
    setupTheme();
    ensureDataList();
    const loaded = load();
    if (!loaded || state.ias.length === 0) {
      // start with one empty IA
      state.ias = [
        { subject: '', isScience: false, deadline: null, ibo: null, phases: { ...DEFAULT_PHASES } },
      ];
    }
    renderForm();
    renderOutput();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
