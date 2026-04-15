/* =========================================================
   WaitlistWin — Assessment Form Logic
   ========================================================= */

(function () {
  var currentStep = 1;
  var totalSteps = 3;
  var addedSchools = []; // [{ name, status }]

  /* ── DOM refs ── */
  var stepPanels    = document.querySelectorAll(".step-panel");
  var stepDots      = document.querySelectorAll(".step-dot");
  var stepConnectors = document.querySelectorAll(".step-connector");
  var btnBack       = document.getElementById("btn-back");
  var btnNext       = document.getElementById("btn-next");
  var stepCounter   = document.getElementById("step-counter");

  var schoolInput   = document.getElementById("school-input");
  var schoolList    = document.getElementById("school-datalist");
  var addSchoolBtn  = document.getElementById("add-school-btn");
  var schoolTagsEl  = document.getElementById("school-tags");
  var primaryWrap   = document.getElementById("primary-school-wrap");
  var primarySelect = document.getElementById("primary-school");

  /* ── Init: populate datalist ── */
  SCHOOL_NAMES.forEach(function (name) {
    var opt = document.createElement("option");
    opt.value = name;
    schoolList.appendChild(opt);
  });

  /* ── Init: populate major select ── */
  var majorSelect = document.getElementById("major-select");
  MAJOR_NAMES.forEach(function (name) {
    var opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    majorSelect.appendChild(opt);
  });
  var otherOpt = document.createElement("option");
  otherOpt.value = "Other";
  otherOpt.textContent = "Other / Undeclared";
  majorSelect.appendChild(otherOpt);

  /* ── Load saved data if available ── */
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem("wl_assessment")); } catch (e) {}
  if (saved) {
    prefillForm(saved);
  }

  /* ── School tag logic ── */
  addSchoolBtn.addEventListener("click", function () {
    addSchool();
  });
  schoolInput.addEventListener("keydown", function (e) {
    if (e.key === "Enter") { e.preventDefault(); addSchool(); }
  });

  function addSchool() {
    var name = schoolInput.value.trim();
    if (!name) return;

    // Deduplicate
    if (addedSchools.find(function (s) { return s.name.toLowerCase() === name.toLowerCase(); })) {
      schoolInput.value = "";
      return;
    }

    // Normalise casing to match SCHOOLS keys if possible
    var matched = SCHOOL_NAMES.find(function (n) { return n.toLowerCase() === name.toLowerCase(); });
    var finalName = matched || name;

    addedSchools.push({ name: finalName, status: "waitlisted" });
    schoolInput.value = "";
    renderSchoolTags();
  }

  function removeSchool(name) {
    addedSchools = addedSchools.filter(function (s) { return s.name !== name; });
    renderSchoolTags();
  }

  function setSchoolStatus(name, status) {
    var s = addedSchools.find(function (s) { return s.name === name; });
    if (s) s.status = status;
  }

  function renderSchoolTags() {
    schoolTagsEl.innerHTML = "";
    addedSchools.forEach(function (school) {
      var tag = document.createElement("div");
      tag.className = "school-tag";
      tag.innerHTML =
        '<span>' + escapeHtml(school.name) + '</span>' +
        '<select class="school-status-select" data-school="' + escapeHtml(school.name) + '" style="margin-left:6px;font-size:0.72rem;border:none;background:transparent;color:inherit;font-weight:600;cursor:pointer;">' +
          '<option value="waitlisted"' + (school.status === "waitlisted" ? " selected" : "") + '>Waitlisted</option>' +
          '<option value="rejected"'  + (school.status === "rejected"   ? " selected" : "") + '>Rejected</option>' +
        '</select>' +
        '<button type="button" aria-label="Remove ' + escapeHtml(school.name) + '">✕</button>';

      tag.querySelector("button").addEventListener("click", function () {
        removeSchool(school.name);
      });
      tag.querySelector("select").addEventListener("change", function (e) {
        setSchoolStatus(school.name, e.target.value);
      });

      schoolTagsEl.appendChild(tag);
    });

    // Update primary school select
    var prevPrimary = primarySelect.value;
    primarySelect.innerHTML = '<option value="">— Select —</option>';
    addedSchools.forEach(function (school) {
      var opt = document.createElement("option");
      opt.value = school.name;
      opt.textContent = school.name;
      if (school.name === prevPrimary) opt.selected = true;
      primarySelect.appendChild(opt);
    });

    // Auto-select if only one school
    if (addedSchools.length === 1) {
      primarySelect.value = addedSchools[0].name;
    }

    primaryWrap.style.display = addedSchools.length > 0 ? "block" : "none";
  }

  /* ── Step navigation ── */
  btnNext.addEventListener("click", function () {
    if (!validateStep(currentStep)) return;

    if (currentStep < totalSteps) {
      goToStep(currentStep + 1);
    } else {
      submitForm();
    }
  });

  btnBack.addEventListener("click", function () {
    if (currentStep > 1) goToStep(currentStep - 1);
  });

  function goToStep(n) {
    currentStep = n;
    updateStepUI();
  }

  function updateStepUI() {
    stepPanels.forEach(function (p, i) {
      p.classList.toggle("active", i + 1 === currentStep);
    });

    stepDots.forEach(function (dot, i) {
      dot.classList.remove("active", "done");
      if (i + 1 === currentStep) dot.classList.add("active");
      else if (i + 1 < currentStep) dot.classList.add("done");
    });

    stepConnectors.forEach(function (c, i) {
      c.classList.toggle("done", i + 1 < currentStep);
    });

    if (stepCounter) {
      stepCounter.textContent = "Step " + currentStep + " of " + totalSteps;
    }

    btnBack.disabled = currentStep === 1;

    if (currentStep === totalSteps) {
      btnNext.textContent = "Build My Action Plan →";
      btnNext.classList.remove("btn-secondary");
      btnNext.classList.add("btn-success");
    } else {
      btnNext.textContent = "Next →";
      btnNext.classList.remove("btn-success");
      btnNext.classList.add("btn-secondary");
    }
  }

  /* ── Validation ── */
  function validateStep(step) {
    clearErrors();

    if (step === 1) {
      if (addedSchools.length === 0) {
        showError("school-error", "Please add at least one school.");
        return false;
      }
      if (!primarySelect.value) {
        showError("primary-error", "Please select your top priority school.");
        return false;
      }
    }

    if (step === 2) {
      var name = document.getElementById("student-name").value.trim();
      if (!name) {
        showFieldError("student-name", "Please enter your name.");
        return false;
      }
      var major = majorSelect.value;
      if (!major) {
        showFieldError("major-select", "Please select an intended major.");
        return false;
      }
      var gpa = document.getElementById("gpa-input").value;
      if (gpa && (isNaN(gpa) || parseFloat(gpa) < 0 || parseFloat(gpa) > 4.0)) {
        showFieldError("gpa-input", "Please enter a valid GPA (0.0 – 4.0).");
        return false;
      }
    }

    return true;
  }

  function clearErrors() {
    document.querySelectorAll(".form-error").forEach(function (el) { el.style.display = "none"; el.textContent = ""; });
    document.querySelectorAll(".form-group.has-error").forEach(function (el) { el.classList.remove("has-error"); });
  }

  function showError(id, msg) {
    var el = document.getElementById(id);
    if (el) { el.textContent = msg; el.style.display = "block"; }
  }

  function showFieldError(inputId, msg) {
    var input = document.getElementById(inputId);
    if (!input) return;
    var group = input.closest(".form-group");
    if (group) group.classList.add("has-error");
    var errEl = group && group.querySelector(".form-error");
    if (errEl) { errEl.textContent = msg; errEl.style.display = "block"; }
  }

  /* ── Form submission ── */
  function submitForm() {
    var assessment = {
      studentName:        document.getElementById("student-name").value.trim(),
      schools:            addedSchools.slice(),
      primarySchool:      primarySelect.value,
      major:              majorSelect.value,
      gpa:                document.getElementById("gpa-input").value.trim(),
      sat:                document.getElementById("sat-input").value.trim(),
      act:                document.getElementById("act-input").value.trim(),
      activities:         document.getElementById("activities-input").value.trim(),
      appType:            document.getElementById("app-type").value,
      notificationDate:   document.getElementById("notification-date").value,
      notes:              document.getElementById("notes-input").value.trim(),
      createdAt:          new Date().toISOString()
    };

    localStorage.setItem("wl_assessment", JSON.stringify(assessment));
    window.location.href = "dashboard.html";
  }

  /* ── Prefill helper ── */
  function prefillForm(data) {
    if (data.schools && data.schools.length > 0) {
      addedSchools = data.schools.slice();
      renderSchoolTags();
      if (data.primarySchool) {
        setTimeout(function () { primarySelect.value = data.primarySchool; }, 0);
      }
    }
    setVal("student-name", data.studentName);
    setVal("gpa-input", data.gpa);
    setVal("sat-input", data.sat);
    setVal("act-input", data.act);
    setVal("activities-input", data.activities);
    setVal("app-type", data.appType);
    setVal("notification-date", data.notificationDate);
    setVal("notes-input", data.notes);
    if (data.major) {
      setTimeout(function () { majorSelect.value = data.major; }, 0);
    }
  }

  function setVal(id, val) {
    var el = document.getElementById(id);
    if (el && val !== undefined && val !== null) el.value = val;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* ── Initial render ── */
  updateStepUI();
  renderSchoolTags();
})();
