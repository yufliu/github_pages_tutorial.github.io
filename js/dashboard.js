/* =========================================================
   WaitlistWin — Dashboard Logic
   ========================================================= */

(function () {
  /* ── Load assessment; redirect if missing ── */
  var assessment = null;
  try { assessment = JSON.parse(localStorage.getItem("wl_assessment")); } catch (e) {}
  if (!assessment) {
    window.location.href = "assess.html";
    return;
  }

  var schools = assessment.schools || [];
  if (schools.length === 0) { window.location.href = "assess.html"; return; }

  var activeSchool = assessment.primarySchool || schools[0].name;

  /* ── DOM refs ── */
  var tabsEl          = document.getElementById("school-tabs");
  var greetingEl      = document.getElementById("dashboard-greeting");
  var schoolNameEl    = document.getElementById("dashboard-school-name");
  var statusLineEl    = document.getElementById("dashboard-status-line");
  var gaugeSvgEl      = document.getElementById("gauge-svg");
  var gaugeCurrentEl  = document.getElementById("gauge-current");
  var gaugePotEl      = document.getElementById("gauge-potential");
  var gaugeBaseEl     = document.getElementById("gauge-base");
  var progressFillEl  = document.getElementById("boost-progress");
  var boostLabelEl    = document.getElementById("boost-label");
  var boostCountEl    = document.getElementById("boost-count");
  var encourageEl     = document.getElementById("boost-encouragement");
  var actionListEl    = document.getElementById("action-list");
  var opportunitiesEl = document.getElementById("opportunities-grid");
  var majorLabelEl    = document.getElementById("major-label");
  var noOppsEl        = document.getElementById("no-opportunities");

  /* ── Greeting ── */
  if (greetingEl && assessment.studentName) {
    greetingEl.textContent = "Hello, " + assessment.studentName + " 👋";
  }

  /* ── Render school tabs ── */
  function renderTabs() {
    if (!tabsEl) return;
    tabsEl.innerHTML = "";
    schools.forEach(function (s) {
      var btn = document.createElement("button");
      btn.className = "school-tab" + (s.name === activeSchool ? " active" : "");
      btn.textContent = s.name;
      btn.addEventListener("click", function () {
        activeSchool = s.name;
        renderAll();
      });
      tabsEl.appendChild(btn);
    });
  }

  /* ── Progress key ── */
  function progressKey(schoolName) {
    return "wl_progress_" + schoolName.replace(/\s+/g, "_");
  }

  function loadChecked(schoolName) {
    try {
      var data = JSON.parse(localStorage.getItem(progressKey(schoolName)));
      return (data && data.checkedActions) ? data.checkedActions : [];
    } catch (e) { return []; }
  }

  function saveChecked(schoolName, checkedActions) {
    localStorage.setItem(progressKey(schoolName), JSON.stringify({
      checkedActions: checkedActions,
      lastUpdated: new Date().toISOString()
    }));
  }

  /* ── Gauge SVG rendering ── */
  function renderGauge(chance) {
    if (!gaugeSvgEl) return;
    var cx = 110, cy = 110, r = 90;
    var params = getGaugeParams(chance);
    var color = params.color;
    var angle = params.angle;

    // Track (background arc)
    var trackPath = buildArcPath(cx, cy, r, 180);
    // Fill arc
    var fillPath = angle > 0 ? buildArcPath(cx, cy, r, angle) : "";

    // Build SVG content
    var svg = '';
    // Background track
    svg += '<path d="' + trackPath + '" fill="none" stroke="#E2E8F0" stroke-width="18" stroke-linecap="round"/>';
    // Colored fill
    if (fillPath) {
      svg += '<path d="' + fillPath + '" fill="none" stroke="' + color + '" stroke-width="18" stroke-linecap="round"/>';
    }
    // Center dot
    svg += '<circle cx="' + cx + '" cy="' + cy + '" r="8" fill="' + color + '"/>';
    // Labels: 0% left, 85% right
    svg += '<text x="20" y="118" fill="#94A3B8" font-size="11" font-family="Inter,sans-serif">0%</text>';
    svg += '<text x="185" y="118" fill="#94A3B8" font-size="11" font-family="Inter,sans-serif">85%</text>';

    gaugeSvgEl.innerHTML = svg;
    gaugeSvgEl.setAttribute("viewBox", "0 0 220 120");
  }

  /* ── Render chance meter ── */
  function renderChanceMeter(checkedActions) {
    var result = calculateChances(assessment, activeSchool, checkedActions);

    renderGauge(result.currentChance);

    if (gaugeCurrentEl) {
      gaugeCurrentEl.textContent = result.currentChance + "%";
      gaugeCurrentEl.style.color = getGaugeColor(result.currentChance);
    }
    if (gaugePotEl) {
      gaugePotEl.textContent = "Potential: up to " + result.potentialChance + "%";
    }
    if (gaugeBaseEl) {
      gaugeBaseEl.textContent = "Historical base rate: " + result.baseRate + "%";
    }

    // Boost summary
    var earned = result.earnedBonus;
    var maxBonus = result.maxBonus;
    var completedCount = countCompletedActions(assessment, activeSchool, checkedActions);
    var totalCount = countTotalActions(assessment, activeSchool);

    if (progressFillEl) {
      var pct = maxBonus > 0 ? Math.round((earned / maxBonus) * 100) : 0;
      progressFillEl.style.width = pct + "%";
    }
    if (boostLabelEl) {
      boostLabelEl.textContent = "+" + earned + "% earned of +" + maxBonus + "% possible";
    }
    if (boostCountEl) {
      boostCountEl.textContent = completedCount + " of " + totalCount + " actions completed";
    }
    if (encourageEl) {
      if (completedCount === 0) {
        encourageEl.textContent = "Start with the LOCI — it's the single highest-impact action you can take today.";
      } else if (completedCount < Math.ceil(totalCount / 2)) {
        encourageEl.textContent = "Great start! Keep going — every action meaningfully boosts your odds.";
      } else if (completedCount < totalCount) {
        encourageEl.textContent = "You're over halfway there! Each remaining action adds real value to your application.";
      } else {
        encourageEl.textContent = "Outstanding! You've done everything possible to maximize your chances.";
      }
    }
  }

  /* ── Render action checklist ── */
  function renderActions(checkedActions) {
    if (!actionListEl) return;
    actionListEl.innerHTML = "";

    var actions = getFilteredActions(assessment, activeSchool, checkedActions);

    actions.forEach(function (action) {
      // If action not applicable (conditional not met), show grayed out
      var inactive = action.conditional && !action.applicable;

      var item = document.createElement("div");
      item.className = "action-item" +
        (action.checked ? " checked" : "") +
        (inactive ? " inactive" : "");
      item.dataset.id = action.id;

      var impactBadge = "";
      if (!inactive) {
        var badgeClass = action.impact === "very_high" ? "badge-very-high" :
                         action.impact === "high"      ? "badge-high" :
                         action.impact === "medium"    ? "badge-medium" : "badge-low";
        var impactLabel = action.impact === "very_high" ? "Very High" :
                          action.impact === "high"      ? "High" :
                          action.impact === "medium"    ? "Medium" : "Low";
        impactBadge = '<span class="badge ' + badgeClass + '">' + impactLabel + '</span>';
      }

      var toolLink = "";
      if (action.hasTool && !inactive) {
        toolLink = '<a href="' + action.toolLink + '" class="btn btn-sm btn-primary" style="margin-top:8px;">' + escapeHtml(action.toolLabel) + '</a>';
      }

      var conditionalNote = "";
      if (inactive) {
        conditionalNote = '<span style="font-size:0.75rem;color:#94A3B8;font-style:italic;"> (not applicable — your test score is already at or above median)</span>';
      }

      item.innerHTML =
        '<input type="checkbox" class="action-checkbox" ' +
          'id="chk-' + action.id + '" ' +
          (action.checked ? "checked" : "") +
          (inactive ? " disabled" : "") +
          ' aria-label="' + escapeHtml(action.title) + '">' +
        '<div class="action-body">' +
          '<div class="action-title">' +
            escapeHtml(action.title) +
            impactBadge +
          '</div>' +
          '<div class="action-desc">' + escapeHtml(action.description) + conditionalNote + '</div>' +
          '<div class="action-meta">' +
            '<span class="action-time">⏱ ' + escapeHtml(action.timeframe) + '</span>' +
            (!inactive ? '<span class="action-pts">+' + action.impactPts + '%</span>' : '') +
          '</div>' +
          toolLink +
        '</div>';

      // Checkbox handler
      item.querySelector(".action-checkbox").addEventListener("change", function (e) {
        var checked = e.target.checked;
        var idx = checkedActions.indexOf(action.id);

        if (checked && idx === -1) {
          checkedActions.push(action.id);
        } else if (!checked && idx !== -1) {
          checkedActions.splice(idx, 1);
          // Un-check child actions if parent is unchecked
          if (action.id === "loci") {
            var childIdx = checkedActions.indexOf("loci_top_choice");
            if (childIdx !== -1) checkedActions.splice(childIdx, 1);
          }
        }

        saveChecked(activeSchool, checkedActions);
        renderAll(checkedActions);
      });

      actionListEl.appendChild(item);
    });
  }

  /* ── Render opportunities ── */
  function renderOpportunities() {
    if (!opportunitiesEl) return;
    opportunitiesEl.innerHTML = "";

    var major = assessment.major;
    if (majorLabelEl) majorLabelEl.textContent = major || "Your Major";

    var majorData = MAJORS[major];
    if (!majorData) {
      if (noOppsEl) noOppsEl.style.display = "block";
      return;
    }
    if (noOppsEl) noOppsEl.style.display = "none";

    majorData.opportunities.forEach(function (opp) {
      var card = document.createElement("div");
      card.className = "opportunity-card";
      card.innerHTML =
        '<div class="opportunity-name">' + escapeHtml(opp.name) + '</div>' +
        '<div class="opportunity-desc">' + escapeHtml(opp.desc) + '</div>' +
        '<a href="' + escapeHtml(opp.url) + '" target="_blank" rel="noopener noreferrer" class="btn btn-sm btn-secondary">Explore →</a>';
      opportunitiesEl.appendChild(card);
    });
  }

  /* ── School / status header ── */
  function renderHeader() {
    if (schoolNameEl) schoolNameEl.textContent = activeSchool;

    var schoolEntry = schools.find(function (s) { return s.name === activeSchool; });
    var status = schoolEntry ? schoolEntry.status : "waitlisted";
    var statusText = status === "rejected" ? "Rejected — but not done yet" : "Waitlisted — here's how to stand out";
    if (statusLineEl) statusLineEl.textContent = statusText;

    // Update active tab
    if (tabsEl) {
      tabsEl.querySelectorAll(".school-tab").forEach(function (btn) {
        btn.classList.toggle("active", btn.textContent === activeSchool);
      });
    }
  }

  /* ── Master render ── */
  function renderAll(checkedOverride) {
    var checkedActions = checkedOverride !== undefined
      ? checkedOverride
      : loadChecked(activeSchool);

    renderHeader();
    renderChanceMeter(checkedActions);
    renderActions(checkedActions);
    renderOpportunities();
  }

  /* ── Initial render ── */
  renderTabs();
  renderAll();

  /* ── Escape helper ── */
  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
})();
