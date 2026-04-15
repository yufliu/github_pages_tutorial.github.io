/* =========================================================
   WaitlistWin — Chance Calculator
   ========================================================= */

/**
 * Get the base waitlist acceptance rate for a school.
 * Falls back to 10% for unknown schools.
 */
function getBaseRate(schoolName) {
  if (SCHOOLS[schoolName]) return SCHOOLS[schoolName].rate;
  return 10;
}

/**
 * Check if a student's test score is below the school's median.
 * Only returns true if both the school has median data AND the student
 * entered a score that is verifiably below it.
 */
function isBelowMedian(assessment, schoolName) {
  const school = SCHOOLS[schoolName];
  if (!school) return false;

  const sat = parseInt(assessment.sat, 10);
  const act = parseInt(assessment.act, 10);

  const satBelowMedian = !isNaN(sat) && sat > 0 && school.median_sat && sat < school.median_sat;
  const actBelowMedian = !isNaN(act) && act > 0 && school.median_act && act < school.median_act;

  return satBelowMedian || actBelowMedian;
}

/**
 * Get the filtered, annotated list of actions for a specific student + school.
 * Actions are filtered by majorFilter and conditional, then annotated with:
 *   - checked: whether the student has completed this action
 *   - applicable: whether the action's conditional is met
 *   - parentChecked: whether the parent action (if any) is checked
 */
function getFilteredActions(assessment, schoolName, checkedActions) {
  checkedActions = checkedActions || [];

  return ACTIONS
    .filter(function(a) {
      // Filter out major-specific actions for other majors
      if (a.majorFilter && !a.majorFilter.includes(assessment.major)) return false;
      return true;
    })
    .map(function(a) {
      var applicable = true;
      if (a.conditional === "below_median") {
        applicable = isBelowMedian(assessment, schoolName);
      }

      var parentChecked = true;
      if (a.parentAction) {
        parentChecked = checkedActions.indexOf(a.parentAction) !== -1;
      }

      return Object.assign({}, a, {
        checked: checkedActions.indexOf(a.id) !== -1,
        applicable: applicable,
        parentChecked: parentChecked
      });
    })
    .sort(function(a, b) { return a.priority - b.priority; });
}

/**
 * Calculate the total bonus from completed actions.
 * loci_top_choice only counts if loci is also checked.
 */
function getActionBonus(assessment, schoolName, checkedActions) {
  checkedActions = checkedActions || [];
  var total = 0;

  ACTIONS.forEach(function(a) {
    if (checkedActions.indexOf(a.id) === -1) return;

    // Skip major-filtered actions that don't apply
    if (a.majorFilter && !a.majorFilter.includes(assessment.major)) return;

    // Skip conditional actions where condition not met
    if (a.conditional === "below_median" && !isBelowMedian(assessment, schoolName)) return;

    // loci_top_choice only counts if its parent (loci) is also checked
    if (a.parentAction && checkedActions.indexOf(a.parentAction) === -1) return;

    total += a.impactPts;
  });

  return total;
}

/**
 * Calculate the maximum possible bonus (all eligible actions complete).
 */
function getMaxBonus(assessment, schoolName) {
  var total = 0;

  ACTIONS.forEach(function(a) {
    if (a.majorFilter && !a.majorFilter.includes(assessment.major)) return;
    if (a.conditional === "below_median" && !isBelowMedian(assessment, schoolName)) return;
    // For max calc, assume parent is checked when calculating max for child
    total += a.impactPts;
  });

  return total;
}

/**
 * Main calculation function.
 * Returns { currentChance, potentialChance, baseRate, earnedBonus, maxBonus }
 * All chance values are capped at 85%.
 */
function calculateChances(assessment, schoolName, checkedActions) {
  var base = getBaseRate(schoolName);
  var earned = getActionBonus(assessment, schoolName, checkedActions);
  var maxBonus = getMaxBonus(assessment, schoolName);

  var currentRaw = base + earned;
  var potentialRaw = base + maxBonus;

  return {
    currentChance: Math.min(85, Math.round(currentRaw * 10) / 10),
    potentialChance: Math.min(85, Math.round(potentialRaw * 10) / 10),
    baseRate: base,
    earnedBonus: earned,
    maxBonus: maxBonus
  };
}

/**
 * Count the number of checked actions (that are eligible and applicable).
 */
function countCompletedActions(assessment, schoolName, checkedActions) {
  return getFilteredActions(assessment, schoolName, checkedActions)
    .filter(function(a) { return a.checked && a.applicable; })
    .length;
}

/**
 * Count total eligible actions.
 */
function countTotalActions(assessment, schoolName) {
  return getFilteredActions(assessment, schoolName, [])
    .filter(function(a) { return a.applicable || !a.conditional; })
    .length;
}

/**
 * Get the SVG arc path for the gauge needle.
 * chance: 0–85, mapped to 0°–180° on a half-circle.
 * Returns the SVG path "d" string for the arc fill.
 */
function getGaugeColor(chance) {
  if (chance <= 10) return "#DC2626";   // red
  if (chance <= 20) return "#D97706";   // amber
  return "#059669";                      // green
}

/**
 * Get gauge arc parameters for rendering.
 * Returns { angle, color } where angle is 0–180 degrees.
 */
function getGaugeParams(chance) {
  var capped = Math.min(85, Math.max(0, chance));
  var angle = (capped / 85) * 180;
  return {
    angle: angle,
    color: getGaugeColor(capped)
  };
}

/**
 * Convert polar to cartesian coords for SVG arc.
 * cx, cy: center; r: radius; angleDeg: 0° = right, counter-clockwise
 */
function polarToCartesian(cx, cy, r, angleDeg) {
  var rad = (angleDeg - 180) * Math.PI / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad)
  };
}

/**
 * Build an SVG arc path description for the gauge fill.
 * Draws from 180° (left) to the computed end angle.
 */
function buildArcPath(cx, cy, r, angleDeg) {
  if (angleDeg <= 0) return "";
  if (angleDeg >= 180) angleDeg = 179.9; // avoid degenerate arc

  var start = polarToCartesian(cx, cy, r, 0);     // left side (0%)
  var end   = polarToCartesian(cx, cy, r, angleDeg); // current %

  var largeArc = angleDeg > 90 ? 1 : 0;

  return [
    "M", start.x, start.y,
    "A", r, r, 0, largeArc, 1, end.x, end.y
  ].join(" ");
}
