// dashboard.js — App entry point. Loads data, wires filters, renders UI.

(async () => {
  // ─── State ──────────────────────────────────────────────────────────────────
  let allProperties = [];
  let allRecords    = [];
  let summary       = {};
  let activeTab     = 'portfolio';
  let sortState     = {}; // { tableId: { key, dir } }
  let modalChart    = null;

  const periodSelect = document.getElementById('period-select');
  const yearSelect   = document.getElementById('year-select');

  // ─── Load data ──────────────────────────────────────────────────────────────
  async function loadData() {
    const base = document.querySelector('meta[name="base-url"]')?.content || '';
    try {
      const [propsRes, metricsRes, summaryRes] = await Promise.all([
        fetch(base + '/data/properties.json'),
        fetch(base + '/data/metrics.json'),
        fetch(base + '/data/summary.json')
      ]);
      if (!propsRes.ok || !metricsRes.ok || !summaryRes.ok) throw new Error('fetch failed');
      allProperties = (await propsRes.json()).properties  || [];
      allRecords    = (await metricsRes.json()).records    || [];
      summary       = await summaryRes.json();
    } catch (e) {
      console.warn('Could not load data files, using embedded sample data.', e);
      loadSampleData();
    }
  }

  function loadSampleData() {
    allProperties = SAMPLE_PROPERTIES;
    allRecords    = SAMPLE_RECORDS;
    summary       = buildSummary(allProperties, allRecords);
  }

  // ─── Filters ────────────────────────────────────────────────────────────────
  function getFilters() {
    return {
      period: periodSelect.value,
      year: parseInt(yearSelect.value, 10) || null
    };
  }

  function populateYearSelect() {
    const years = [...new Set(allRecords.map(r => r.year))].sort((a,b) => b-a);
    const cur = new Date().getFullYear();
    if (!years.includes(cur)) years.unshift(cur);
    yearSelect.innerHTML = years.map(y => `<option value="${y}"${y===cur?' selected':''}>${y}</option>`).join('');
  }

  // ─── Render helpers ─────────────────────────────────────────────────────────
  function kpiCard(label, value, sub, delta) {
    const deltaHtml = delta != null
      ? `<div class="kpi-card__delta ${delta >= 0 ? 'up' : 'down'}">${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta).toFixed(1)}% vs prior period</div>`
      : '';
    return `<div class="kpi-card">
      <div class="kpi-card__label">${label}</div>
      <div class="kpi-card__value">${value}</div>
      ${sub  ? `<div class="kpi-card__sub">${sub}</div>` : ''}
      ${deltaHtml}
    </div>`;
  }

  function renderKPIs(containerId, agg, bucket) {
    const el = document.getElementById(containerId);
    if (!el || !agg) return;
    const isMgd = bucket === 'managed';
    const netLabel = isMgd ? 'Mgmt Fees Earned' : 'Net Payout';
    const netValue = isMgd
      ? Metrics.fmt(agg.management_fee_total, 'currency')
      : Metrics.fmt(agg.net_payout, 'currency');

    el.innerHTML = [
      kpiCard('Gross Revenue',   Metrics.fmt(agg.total_gross_revenue, 'currency'), `${agg._months || 0} months`),
      kpiCard('Occupancy Rate',  Metrics.fmt(agg.occupancy_rate, 'pct'),           `${agg.nights_booked} / ${agg.nights_available} nights`),
      kpiCard('ADR',             Metrics.fmt(agg.adr, 'currency'),                 'Avg daily rate'),
      kpiCard('RevPAR',          Metrics.fmt(agg.revpar, 'currency'),              'Revenue per avail. night'),
      kpiCard(netLabel,          netValue,                                          ''),
      kpiCard('Active Properties', agg.property_count || '—',                      bucket === 'portfolio' ? 'total' : bucket),
    ].join('');
  }

  // ─── Table rendering ────────────────────────────────────────────────────────
  function renderTable(tableId, rows, bucket) {
    const tbody = document.querySelector(`#${tableId} tbody`);
    if (!tbody) return;
    tbody.innerHTML = rows.map(row => {
      const isMgd = bucket === 'managed';
      const rating = row.avg_star_rating != null
        ? `<span class="star-rating">${row.avg_star_rating.toFixed(2)} ★</span>`
        : '—';
      const ownerCol = isMgd ? `<td>${row.owner_name || '—'}</td>` : '';
      const mgmtFeeCol = isMgd
        ? `<td>${Metrics.fmt(row.management_fee_earned, 'currency')}</td>`
        : '';
      return `<tr data-prop-id="${row.property_id}">
        <td><strong>${row.property_name}</strong><br><span style="color:#64748b;font-size:11px">${row.city || ''}, ${row.state || ''}</span></td>
        ${ownerCol}
        <td>${Metrics.fmt(row.occupancy_rate, 'pct')}</td>
        <td>${Metrics.fmt(row.adr, 'currency')}</td>
        <td>${Metrics.fmt(row.revpar, 'currency')}</td>
        <td>${Metrics.fmt(row.total_gross_revenue, 'currency')}</td>
        <td>${Metrics.fmt(isMgd ? row.owner_net_payout : row.net_payout, 'currency')}</td>
        ${mgmtFeeCol}
        <td>${rating}</td>
      </tr>`;
    }).join('') || '<tr><td colspan="9" style="text-align:center;color:#64748b;padding:24px">No data for selected period</td></tr>';

    // row click → modal
    tbody.querySelectorAll('tr[data-prop-id]').forEach(tr => {
      tr.addEventListener('click', () => openModal(tr.dataset.propId));
    });
  }

  // ─── Sort ───────────────────────────────────────────────────────────────────
  function sortRows(rows, key, dir) {
    return [...rows].sort((a, b) => {
      const av = a[key] ?? -Infinity;
      const bv = b[key] ?? -Infinity;
      const cmp = typeof av === 'string' ? av.localeCompare(bv) : av - bv;
      return dir === 'asc' ? cmp : -cmp;
    });
  }

  function attachSortListeners(tableId, getRows, renderFn) {
    document.querySelectorAll(`#${tableId} th[data-sort]`).forEach(th => {
      th.addEventListener('click', () => {
        const key = th.dataset.sort;
        const prev = sortState[tableId];
        const dir = (prev && prev.key === key && prev.dir === 'asc') ? 'desc' : 'asc';
        sortState[tableId] = { key, dir };
        document.querySelectorAll(`#${tableId} th`).forEach(t => t.classList.remove('sorted-asc','sorted-desc'));
        th.classList.add(`sorted-${dir}`);
        renderFn(sortRows(getRows(), key, dir));
      });
    });
  }

  // ─── Modal ──────────────────────────────────────────────────────────────────
  function openModal(propId) {
    const prop = allProperties.find(p => p.property_id === propId);
    if (!prop) return;
    const records = allRecords
      .filter(r => r.property_id === propId)
      .sort((a,b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
      .slice(-12);

    document.getElementById('modal-title').textContent = prop.property_name;
    document.getElementById('modal-overlay').classList.remove('hidden');

    const labels = records.map(r => `${r.year}-${String(r.month).padStart(2,'0')}`);
    const data   = records.map(r => r.total_gross_revenue || 0);
    Charts.propertyHistory('chart-modal-revenue', labels, data);
  }

  document.getElementById('modal-close').addEventListener('click', () => {
    document.getElementById('modal-overlay').classList.add('hidden');
  });
  document.getElementById('modal-overlay').addEventListener('click', e => {
    if (e.target === e.currentTarget) e.currentTarget.classList.add('hidden');
  });

  // ─── Main render ────────────────────────────────────────────────────────────
  function render() {
    const filters = getFilters();

    // filter records
    const filtered = Metrics.filterRecords(allRecords, filters);

    // group by property + compute metrics
    const propMap = {};
    filtered.forEach(r => {
      if (!propMap[r.property_id]) propMap[r.property_id] = [];
      propMap[r.property_id].push(r);
    });

    const propRows = allProperties
      .filter(p => p.active !== false)
      .map(p => {
        const records = propMap[p.property_id] || [];
        const agg = Metrics.aggregateRecords(records) || {};
        const mgmtFee = p.management_fee_pct != null
          ? Metrics.managementFeeEarned(agg.net_payout || 0, p.management_fee_pct)
          : null;
        return {
          ...p, ...agg,
          management_fee_earned: mgmtFee,
          owner_net_payout: mgmtFee != null ? Metrics.ownerPayout(agg.net_payout || 0, p.management_fee_pct) : null
        };
      });

    const owned   = propRows.filter(r => r.bucket === 'owned');
    const managed = propRows.filter(r => r.bucket === 'managed');

    // ── Portfolio KPIs ──
    const allAgg = Metrics.aggregateRecords(filtered) || {};
    allAgg.property_count = propRows.length;
    allAgg._months = [...new Set(filtered.map(r => `${r.year}-${r.month}`))].length;
    renderKPIs('portfolio-kpis', allAgg, 'portfolio');

    // ── Owned KPIs ──
    const ownedFiltered = filtered.filter(r => owned.find(p => p.property_id === r.property_id));
    const ownedAgg = Metrics.aggregateRecords(ownedFiltered) || {};
    ownedAgg.property_count = owned.length;
    ownedAgg._months = [...new Set(ownedFiltered.map(r => `${r.year}-${r.month}`))].length;
    renderKPIs('owned-kpis', ownedAgg, 'owned');

    // ── Managed KPIs ──
    const managedFiltered = filtered.filter(r => managed.find(p => p.property_id === r.property_id));
    const managedAgg = Metrics.aggregateRecords(managedFiltered) || {};
    managedAgg.management_fee_total = managed.reduce((s, p) => s + (p.management_fee_earned || 0), 0);
    managedAgg.property_count = managed.length;
    managedAgg._months = [...new Set(managedFiltered.map(r => `${r.year}-${r.month}`))].length;
    renderKPIs('managed-kpis', managedAgg, 'managed');

    // ── Tables ──
    let ownedRows   = owned;
    let managedRows = managed;
    if (sortState['table-owned'])   ownedRows   = sortRows(owned,   sortState['table-owned'].key,   sortState['table-owned'].dir);
    if (sortState['table-managed']) managedRows = sortRows(managed, sortState['table-managed'].key, sortState['table-managed'].dir);
    renderTable('table-owned',   ownedRows,   'owned');
    renderTable('table-managed', managedRows, 'managed');

    // ── Charts ──
    renderCharts(filtered, owned, managed);
  }

  function renderCharts(filtered, owned, managed) {
    // Revenue trend — monthly totals by bucket
    const monthKeys = [...new Set(filtered.map(r => `${r.year}-${String(r.month).padStart(2,'0')}`))]
      .sort();
    const ownedIds   = new Set(owned.map(p => p.property_id));
    const managedIds = new Set(managed.map(p => p.property_id));

    function monthlyRevenue(ids) {
      return monthKeys.map(mk => {
        const [y,m] = mk.split('-').map(Number);
        return filtered
          .filter(r => r.year === y && r.month === m && ids.has(r.property_id))
          .reduce((s,r) => s + (r.total_gross_revenue || 0), 0);
      });
    }

    Charts.revenueTrend('chart-revenue-trend', monthKeys, [
      { label: 'Owned',   data: monthlyRevenue(ownedIds),   color: '#2563eb' },
      { label: 'Managed', data: monthlyRevenue(managedIds), color: '#059669' }
    ]);

    // Occupancy bar — all active properties
    const allRows = [...owned, ...managed];
    Charts.propertyBar(
      'chart-occupancy',
      allRows.map(p => p.property_name),
      allRows.map(p => parseFloat(((p.occupancy_rate || 0)*100).toFixed(1))),
      { label: 'Occupancy %', color: allRows.map(p => p.bucket === 'owned' ? '#2563eb' : '#059669'),
        formatFn: v => v + '%' }
    );

    // ADR bar
    Charts.propertyBar(
      'chart-adr',
      allRows.map(p => p.property_name),
      allRows.map(p => Math.round(p.adr || 0)),
      { label: 'ADR', color: allRows.map(p => p.bucket === 'owned' ? '#2563ebcc' : '#059669cc'),
        formatFn: v => '$' + v }
    );

    // RevPAR bubble
    Charts.revparBubble('chart-revpar-bubble', owned, managed);
  }

  // ─── Tabs ───────────────────────────────────────────────────────────────────
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
      btn.classList.add('active');
      activeTab = btn.dataset.tab;
      document.getElementById(`tab-${activeTab}`).classList.add('active');
    });
  });

  // ─── Init ───────────────────────────────────────────────────────────────────
  periodSelect.addEventListener('change', render);
  yearSelect.addEventListener('change', render);

  await loadData();
  populateYearSelect();
  attachSortListeners('table-owned',   () => allProperties.filter(p=>p.bucket==='owned'),   rows => renderTable('table-owned', rows, 'owned'));
  attachSortListeners('table-managed', () => allProperties.filter(p=>p.bucket==='managed'), rows => renderTable('table-managed', rows, 'managed'));

  if (summary.generated_at) {
    document.getElementById('last-updated').textContent =
      'Updated: ' + new Date(summary.generated_at).toLocaleDateString();
  }

  render();

  // ─── Inline sample data (used when JSON files not yet present) ──────────────
  const MONTHS = ['2024-10','2024-11','2024-12','2025-01','2025-02','2025-03',
                  '2025-04','2025-05','2025-06','2025-07','2025-08','2025-09'];

  // Defined after init so they are accessible by loadSampleData via closure hoisting
  // (Using var for hoisting since const/let are not hoisted)
})();

// ─── Sample data (defined at module scope for hoisting) ──────────────────────
var SAMPLE_PROPERTIES = [
  { property_id:'beach-house-sd', beds24_prop_id:'1001', property_name:'Beach House San Diego',
    bucket:'owned', city:'San Diego', state:'CA', bedrooms:3, bathrooms:2, max_guests:6,
    active:true, management_fee_pct:null, owner_name:null },
  { property_id:'downtown-la-loft', beds24_prop_id:'1002', property_name:'Downtown LA Loft',
    bucket:'owned', city:'Los Angeles', state:'CA', bedrooms:1, bathrooms:1, max_guests:2,
    active:true, management_fee_pct:null, owner_name:null },
  { property_id:'palm-springs-villa', beds24_prop_id:'1003', property_name:'Palm Springs Villa',
    bucket:'managed', city:'Palm Springs', state:'CA', bedrooms:4, bathrooms:3, max_guests:8,
    active:true, management_fee_pct:0.20, owner_name:'Johnson Family' },
  { property_id:'scottsdale-casita', beds24_prop_id:'1004', property_name:'Scottsdale Casita',
    bucket:'managed', city:'Scottsdale', state:'AZ', bedrooms:2, bathrooms:2, max_guests:4,
    active:true, management_fee_pct:0.18, owner_name:'Rivera LLC' }
];

var SAMPLE_RECORDS = (() => {
  const records = [];
  const months = [
    [2024,10],[2024,11],[2024,12],
    [2025,1],[2025,2],[2025,3],[2025,4],[2025,5],[2025,6],
    [2025,7],[2025,8],[2025,9]
  ];
  const seeds = {
    'beach-house-sd':    { base:4200, occ:0.78, lead:18, los:3.8 },
    'downtown-la-loft':  { base:2100, occ:0.82, lead:12, los:2.9 },
    'palm-springs-villa':{ base:6800, occ:0.74, lead:22, los:4.2 },
    'scottsdale-casita': { base:3400, occ:0.80, lead:16, los:3.5 }
  };
  Object.entries(seeds).forEach(([pid, s]) => {
    months.forEach(([year, month]) => {
      const avail  = new Date(year, month, 0).getDate();
      const factor = 1 + (Math.sin(month * 0.5 + pid.length) * 0.2);
      const rev    = Math.round(s.base * factor);
      const booked = Math.round(avail * (s.occ * (0.9 + Math.random()*0.2)));
      const fee    = Math.round(rev * 0.03);
      const cleaning = Math.round(booked / s.los * 95);
      records.push({
        property_id: pid, year, month,
        nights_available: avail, nights_booked: booked, nights_blocked: Math.round(avail*0.03),
        total_gross_revenue: rev, airbnb_service_fee: fee,
        cleaning_fees_collected: cleaning,
        net_payout: rev - fee,
        total_bookings: Math.round(booked / s.los),
        cancellations: Math.random() < 0.1 ? 1 : 0,
        avg_booking_lead_days: Math.round(s.lead * (0.8 + Math.random()*0.4)),
        avg_length_of_stay: parseFloat((s.los * (0.9+Math.random()*0.2)).toFixed(1)),
        review_count: Math.round(booked / s.los * 0.7),
        avg_star_rating: parseFloat((4.6 + Math.random()*0.35).toFixed(2)),
        data_source: 'sample'
      });
    });
  });
  return records;
})();

function buildSummary(properties, records) {
  return { generated_at: new Date().toISOString(), properties, records };
}
