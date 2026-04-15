// metrics.js — Pure functions for KPI calculations

const Metrics = (() => {

  function occupancyRate(nightsBooked, nightsAvailable) {
    if (!nightsAvailable) return 0;
    return nightsBooked / nightsAvailable;
  }

  function adr(totalGrossRevenue, nightsBooked) {
    if (!nightsBooked) return 0;
    return totalGrossRevenue / nightsBooked;
  }

  function revpar(totalGrossRevenue, nightsAvailable) {
    if (!nightsAvailable) return 0;
    return totalGrossRevenue / nightsAvailable;
  }

  function managementFeeEarned(netPayout, feePct) {
    if (feePct == null) return 0;
    return netPayout * feePct;
  }

  function ownerPayout(netPayout, feePct) {
    if (feePct == null) return netPayout;
    return netPayout * (1 - feePct);
  }

  // Aggregate an array of monthly records for a single property
  function aggregateRecords(records) {
    if (!records || records.length === 0) return null;
    const agg = records.reduce((acc, r) => {
      acc.nights_available  += r.nights_available  || 0;
      acc.nights_booked     += r.nights_booked     || 0;
      acc.nights_blocked    += r.nights_blocked    || 0;
      acc.total_gross_revenue += r.total_gross_revenue || 0;
      acc.airbnb_service_fee  += r.airbnb_service_fee  || 0;
      acc.cleaning_fees_collected += r.cleaning_fees_collected || 0;
      acc.net_payout        += r.net_payout        || 0;
      acc.total_bookings    += r.total_bookings    || 0;
      acc.cancellations     += r.cancellations     || 0;
      acc._star_sum         += (r.avg_star_rating  || 0) * (r.review_count || 0);
      acc._review_count     += r.review_count      || 0;
      acc._lead_sum         += (r.avg_booking_lead_days || 0) * (r.total_bookings || 0);
      acc._los_sum          += (r.avg_length_of_stay || 0) * (r.total_bookings || 0);
      return acc;
    }, {
      nights_available: 0, nights_booked: 0, nights_blocked: 0,
      total_gross_revenue: 0, airbnb_service_fee: 0, cleaning_fees_collected: 0,
      net_payout: 0, total_bookings: 0, cancellations: 0,
      _star_sum: 0, _review_count: 0, _lead_sum: 0, _los_sum: 0
    });

    agg.occupancy_rate       = occupancyRate(agg.nights_booked, agg.nights_available);
    agg.adr                  = adr(agg.total_gross_revenue, agg.nights_booked);
    agg.revpar               = revpar(agg.total_gross_revenue, agg.nights_available);
    agg.avg_star_rating      = agg._review_count ? agg._star_sum / agg._review_count : null;
    agg.review_count         = agg._review_count;
    agg.avg_booking_lead_days = agg.total_bookings ? agg._lead_sum / agg.total_bookings : 0;
    agg.avg_length_of_stay   = agg.total_bookings ? agg._los_sum / agg.total_bookings : 0;
    agg.cancellation_rate    = agg.total_bookings ? agg.cancellations / agg.total_bookings : 0;
    return agg;
  }

  // Filter monthly records by year and rolling-month window
  function filterRecords(records, { year, period }) {
    if (!records) return [];
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth() + 1; // 1-12

    if (period === 'ytd') {
      const y = year || curYear;
      return records.filter(r => r.year === y && r.month <= (y === curYear ? curMonth : 12));
    }
    if (period === 'all') {
      return year ? records.filter(r => r.year === year) : records;
    }
    const months = parseInt(period, 10) || 12;
    // rolling N months ending last complete month
    let endYear = curYear, endMonth = curMonth - 1;
    if (endMonth === 0) { endMonth = 12; endYear -= 1; }
    const cutoff = new Date(endYear, endMonth - months, 1);
    return records.filter(r => {
      const d = new Date(r.year, r.month - 1, 1);
      return d >= cutoff && d <= new Date(endYear, endMonth - 1, 28);
    });
  }

  function fmt(value, type) {
    if (value == null || isNaN(value)) return '—';
    switch (type) {
      case 'currency': return '$' + Math.round(value).toLocaleString();
      case 'pct':      return (value * 100).toFixed(1) + '%';
      case 'num':      return Math.round(value).toLocaleString();
      case 'decimal':  return value.toFixed(2);
      case 'rating':   return value.toFixed(2) + ' ★';
      default:         return value;
    }
  }

  return { occupancyRate, adr, revpar, managementFeeEarned, ownerPayout, aggregateRecords, filterRecords, fmt };
})();
