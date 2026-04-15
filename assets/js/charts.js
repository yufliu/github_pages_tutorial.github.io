// charts.js — Chart.js factory functions

const Charts = (() => {
  const OWNED_COLOR   = '#2563eb';
  const MANAGED_COLOR = '#059669';
  const PALETTE = ['#2563eb','#059669','#d97706','#dc2626','#7c3aed','#0891b2','#be185d','#65a30d'];

  const registry = {};

  function destroyIfExists(id) {
    if (registry[id]) { registry[id].destroy(); delete registry[id]; }
  }

  function gridOpts() {
    return { color: 'rgba(0,0,0,.06)' };
  }

  function tickOpts() {
    return { color: '#64748b', font: { size: 11 } };
  }

  // Line chart — revenue trend, multiple series
  function revenueTrend(canvasId, labels, seriesArr) {
    destroyIfExists(canvasId);
    const ctx = document.getElementById(canvasId).getContext('2d');
    registry[canvasId] = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: seriesArr.map((s, i) => ({
          label: s.label,
          data: s.data,
          borderColor: s.color || PALETTE[i],
          backgroundColor: (s.color || PALETTE[i]) + '18',
          borderWidth: 2,
          pointRadius: 3,
          tension: 0.3,
          fill: true
        }))
      },
      options: {
        responsive: true, maintainAspectRatio: true,
        plugins: { legend: { position: 'top', labels: { font: { size: 12 }, boxWidth: 12 } } },
        scales: {
          x: { grid: gridOpts(), ticks: tickOpts() },
          y: {
            grid: gridOpts(), ticks: {
              ...tickOpts(),
              callback: v => '$' + (v >= 1000 ? (v/1000).toFixed(0)+'k' : v)
            }
          }
        }
      }
    });
    return registry[canvasId];
  }

  // Horizontal bar — occupancy or ADR by property
  function propertyBar(canvasId, labels, values, { label, color, formatFn } = {}) {
    destroyIfExists(canvasId);
    const ctx = document.getElementById(canvasId).getContext('2d');
    registry[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: label || 'Value',
          data: values,
          backgroundColor: color || PALETTE,
          borderRadius: 4,
          borderWidth: 0
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true, maintainAspectRatio: true,
        plugins: { legend: { display: false } },
        scales: {
          x: {
            grid: gridOpts(),
            ticks: {
              ...tickOpts(),
              callback: formatFn || (v => v)
            }
          },
          y: { grid: { display: false }, ticks: tickOpts() }
        }
      }
    });
    return registry[canvasId];
  }

  // Bubble chart — RevPAR (ADR vs occupancy, bubble = revenue)
  function revparBubble(canvasId, ownedPoints, managedPoints) {
    destroyIfExists(canvasId);
    const ctx = document.getElementById(canvasId).getContext('2d');

    function makeDataset(points, color, label) {
      return {
        label,
        data: points.map(p => ({
          x: Math.round(p.adr),
          y: parseFloat((p.occupancy_rate * 100).toFixed(1)),
          r: Math.max(4, Math.min(30, Math.sqrt(p.total_gross_revenue / 60))),
          name: p.property_name
        })),
        backgroundColor: color + '88',
        borderColor: color,
        borderWidth: 1.5
      };
    }

    registry[canvasId] = new Chart(ctx, {
      type: 'bubble',
      data: {
        datasets: [
          makeDataset(ownedPoints,   OWNED_COLOR,   'Owned'),
          makeDataset(managedPoints, MANAGED_COLOR, 'Managed')
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: true,
        plugins: {
          legend: { position: 'top', labels: { font: { size: 12 }, boxWidth: 12 } },
          tooltip: {
            callbacks: {
              label: ctx => {
                const d = ctx.raw;
                return `${d.name}: ADR $${d.x} | Occ ${d.y}%`;
              }
            }
          }
        },
        scales: {
          x: {
            title: { display: true, text: 'ADR ($)', color: '#64748b', font: { size: 11 } },
            grid: gridOpts(), ticks: { ...tickOpts(), callback: v => '$'+v }
          },
          y: {
            title: { display: true, text: 'Occupancy (%)', color: '#64748b', font: { size: 11 } },
            grid: gridOpts(), ticks: { ...tickOpts(), callback: v => v+'%' },
            min: 0, max: 100
          }
        }
      }
    });
    return registry[canvasId];
  }

  // Single property 12-month revenue bar (for modal)
  function propertyHistory(canvasId, labels, data, title) {
    destroyIfExists(canvasId);
    const ctx = document.getElementById(canvasId).getContext('2d');
    registry[canvasId] = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Gross Revenue',
          data,
          backgroundColor: OWNED_COLOR + 'cc',
          borderRadius: 4,
          borderWidth: 0
        }]
      },
      options: {
        responsive: true, maintainAspectRatio: true,
        plugins: { legend: { display: false }, title: { display: !!title, text: title } },
        scales: {
          x: { grid: { display: false }, ticks: tickOpts() },
          y: { grid: gridOpts(), ticks: { ...tickOpts(), callback: v => '$'+(v>=1000?(v/1000).toFixed(0)+'k':v) } }
        }
      }
    });
    return registry[canvasId];
  }

  return { revenueTrend, propertyBar, revparBubble, propertyHistory };
})();
