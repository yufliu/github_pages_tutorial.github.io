/* =========================================================
   WaitlistWin — LOCI Builder Logic
   ========================================================= */

(function () {
  /* ── Load assessment (redirect if none) ── */
  var assessment = null;
  try { assessment = JSON.parse(localStorage.getItem("wl_assessment")); } catch (e) {}
  if (!assessment) {
    window.location.href = "assess.html";
    return;
  }

  /* ── Load saved draft ── */
  var draft = null;
  try { draft = JSON.parse(localStorage.getItem("wl_loci_draft")); } catch (e) {}

  /* ── DOM refs ── */
  var schoolInput      = document.getElementById("loci-school");
  var nameInput        = document.getElementById("loci-name");
  var majorInput       = document.getElementById("loci-major");
  var yearInput        = document.getElementById("loci-year");
  var achievementsInput = document.getElementById("loci-achievements");
  var whySchoolInput   = document.getElementById("loci-why");
  var topChoiceCheck   = document.getElementById("loci-top-choice");
  var customInput      = document.getElementById("loci-custom");
  var previewEl        = document.getElementById("preview-letter");
  var copyBtn          = document.getElementById("btn-copy");
  var downloadBtn      = document.getElementById("btn-download");
  var copyConfirmEl    = document.getElementById("copy-confirm");
  var charCountAch     = document.getElementById("char-ach");
  var charCountWhy     = document.getElementById("char-why");

  /* ── Prefill from assessment ── */
  function prefill() {
    if (schoolInput && !schoolInput.value) {
      schoolInput.value = draft ? (draft.schoolName || assessment.primarySchool || "") : (assessment.primarySchool || "");
    }
    if (nameInput && !nameInput.value) {
      nameInput.value = draft ? (draft.studentName || assessment.studentName || "") : (assessment.studentName || "");
    }
    if (majorInput && !majorInput.value) {
      majorInput.value = draft ? (draft.majorName || assessment.major || "") : (assessment.major || "");
    }
    if (yearInput && !yearInput.value) {
      // Default to upcoming fall (current year + 1 or this year depending on month)
      var now = new Date();
      var classYear = now.getFullYear() + (now.getMonth() >= 8 ? 2 : 1);
      yearInput.value = draft ? (draft.classYear || String(classYear)) : String(classYear);
    }
    if (draft) {
      if (achievementsInput && draft.newAchievements) achievementsInput.value = draft.newAchievements;
      if (whySchoolInput && draft.whySchool) whySchoolInput.value = draft.whySchool;
      if (topChoiceCheck && draft.topChoice !== undefined) topChoiceCheck.checked = draft.topChoice;
      if (customInput && draft.customParagraph) customInput.value = draft.customParagraph;
    }
  }

  /* ── Generate letter text ── */
  function generateLetter() {
    var school       = val(schoolInput) || "[School Name]";
    var name         = val(nameInput)   || "[Your Name]";
    var major        = val(majorInput)  || "[Your Major]";
    var classYear    = val(yearInput)   || "[Year]";
    var achievements = val(achievementsInput);
    var whySchool    = val(whySchoolInput);
    var topChoice    = topChoiceCheck && topChoiceCheck.checked;
    var custom       = val(customInput);

    var today = new Date();
    var dateStr = today.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

    var lines = [];

    lines.push(dateStr);
    lines.push("");
    lines.push("Admissions Committee");
    lines.push(school);
    lines.push("");
    lines.push("Dear Admissions Committee,");
    lines.push("");

    // Opening paragraph
    lines.push(
      "I am writing to reaffirm my sincere and unwavering interest in " + school +
      " as a " + (assessment.schools && assessment.schools.find(function(s){ return s.name === school; }) && assessment.schools.find(function(s){ return s.name === school; }).status === "rejected" ? "reapplicant" : "waitlisted applicant") +
      " for the Class of " + classYear + ". " +
      school + " remains my top choice, and I am deeply committed to becoming a member of your community."
    );
    lines.push("");

    // Why this school
    if (whySchool) {
      lines.push(whySchool.trim());
      lines.push("");
    } else {
      lines.push(
        "I have continued to research " + school + " extensively, and I am confident that your " +
        major + " program aligns with my academic goals and intellectual curiosity in ways no other institution can match."
      );
      lines.push("");
    }

    // New achievements
    if (achievements) {
      lines.push(
        "Since submitting my application, I am excited to share several meaningful updates that further demonstrate my commitment and growth as a student:"
      );
      lines.push("");
      // Format each achievement as a sentence if not already
      lines.push(achievements.trim());
      lines.push("");
    }

    // Top choice declaration
    if (topChoice) {
      lines.push(
        "I want to be unequivocal: " + school + " is my first choice. If admitted, I will enroll without hesitation. " +
        "I am fully committed to joining your community and contributing to the vibrant academic and extracurricular life on campus."
      );
      lines.push("");
    }

    // Custom paragraph
    if (custom) {
      lines.push(custom.trim());
      lines.push("");
    }

    // Closing
    lines.push(
      "I deeply appreciate the time and consideration the admissions committee has already devoted to my application. " +
      "I remain enthusiastic and optimistic about the opportunity to attend " + school + ", " +
      "and I look forward to hearing from you."
    );
    lines.push("");
    lines.push("Sincerely,");
    lines.push(name);

    return lines.join("\n");
  }

  /* ── Update preview ── */
  function updatePreview() {
    var text = generateLetter();
    if (previewEl) previewEl.textContent = text;
    updateCharCounts();
    autosaveDraft(text);
  }

  function updateCharCounts() {
    if (charCountAch && achievementsInput) {
      charCountAch.textContent = achievementsInput.value.length + " chars";
    }
    if (charCountWhy && whySchoolInput) {
      charCountWhy.textContent = whySchoolInput.value.length + " chars";
    }
  }

  /* ── Auto-save draft ── */
  function autosaveDraft(generatedText) {
    var draftData = {
      schoolName:      val(schoolInput),
      studentName:     val(nameInput),
      majorName:       val(majorInput),
      classYear:       val(yearInput),
      newAchievements: val(achievementsInput),
      whySchool:       val(whySchoolInput),
      topChoice:       topChoiceCheck ? topChoiceCheck.checked : false,
      customParagraph: val(customInput),
      generatedText:   generatedText,
      lastSaved:       new Date().toISOString()
    };
    try { localStorage.setItem("wl_loci_draft", JSON.stringify(draftData)); } catch (e) {}
  }

  /* ── Copy to clipboard ── */
  if (copyBtn) {
    copyBtn.addEventListener("click", function () {
      var text = generateLetter();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
          showCopyConfirm();
        }).catch(function () { fallbackCopy(text); });
      } else {
        fallbackCopy(text);
      }
    });
  }

  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try { document.execCommand("copy"); showCopyConfirm(); } catch (e) {}
    document.body.removeChild(ta);
  }

  function showCopyConfirm() {
    if (!copyConfirmEl) return;
    copyConfirmEl.classList.add("show");
    setTimeout(function () { copyConfirmEl.classList.remove("show"); }, 3000);
  }

  /* ── Download as .txt ── */
  if (downloadBtn) {
    downloadBtn.addEventListener("click", function () {
      var text = generateLetter();
      var school = val(schoolInput) || "School";
      var blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = "LOCI_" + school.replace(/\s+/g, "_") + ".txt";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); document.body.removeChild(a); }, 1000);
    });
  }

  /* ── Bind input events ── */
  var inputs = [schoolInput, nameInput, majorInput, yearInput,
                achievementsInput, whySchoolInput, customInput];
  inputs.forEach(function (el) {
    if (el) {
      el.addEventListener("input", updatePreview);
      el.addEventListener("change", updatePreview);
    }
  });
  if (topChoiceCheck) topChoiceCheck.addEventListener("change", updatePreview);

  /* ── Helper ── */
  function val(el) {
    return el ? el.value.trim() : "";
  }

  /* ── Init ── */
  prefill();
  updatePreview();
})();
