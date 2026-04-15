/* =========================================================
   WaitlistWin — Static Data
   Schools, Actions, Majors, Opportunities
   ========================================================= */

const SCHOOLS = {
  "Harvard":           { rate: 2,  median_sat: 1580, median_act: 36 },
  "MIT":               { rate: 3,  median_sat: 1570, median_act: 36 },
  "Stanford":          { rate: 3,  median_sat: 1570, median_act: 35 },
  "Princeton":         { rate: 4,  median_sat: 1565, median_act: 35 },
  "Columbia":          { rate: 4,  median_sat: 1530, median_act: 34 },
  "Dartmouth":         { rate: 4,  median_sat: 1530, median_act: 34 },
  "Yale":              { rate: 5,  median_sat: 1560, median_act: 35 },
  "Northwestern":      { rate: 5,  median_sat: 1530, median_act: 34 },
  "Cornell":           { rate: 6,  median_sat: 1520, median_act: 34 },
  "Georgetown":        { rate: 8,  median_sat: 1480, median_act: 33 },
  "UPenn":             { rate: 8,  median_sat: 1530, median_act: 34 },
  "Duke":              { rate: 10, median_sat: 1540, median_act: 35 },
  "Notre Dame":        { rate: 10, median_sat: 1490, median_act: 34 },
  "UCLA":              { rate: 12, median_sat: 1415, median_act: 32 },
  "Brown":             { rate: 13, median_sat: 1530, median_act: 34 },
  "Michigan":          { rate: 15, median_sat: 1430, median_act: 33 },
  "Vanderbilt":        { rate: 15, median_sat: 1530, median_act: 34 },
  "UC Berkeley":       { rate: 17, median_sat: 1430, median_act: 33 },
  "USC":               { rate: 18, median_sat: 1440, median_act: 33 },
  "Emory":             { rate: 18, median_sat: 1480, median_act: 33 },
  "NYU":               { rate: 20, median_sat: 1450, median_act: 33 },
  "Boston University": { rate: 22, median_sat: 1430, median_act: 32 }
};

/* ── Action items ── */
/* impactPts: percentage points added to chance when this action is completed */
const ACTIONS = [
  {
    id: "loci",
    title: "Send a Letter of Continued Interest (LOCI)",
    description: "A formal letter reaffirming your commitment and reporting new achievements. Admissions officers actively look for this.",
    impact: "high",
    impactPts: 8,
    timeframe: "3–5 days",
    priority: 1,
    hasTool: true,
    toolLabel: "Use LOCI Builder →",
    toolLink: "loci.html"
  },
  {
    id: "loci_top_choice",
    title: "State this school is your #1 choice in your LOCI",
    description: "If true, explicitly telling the admissions committee you will definitely attend if admitted can meaningfully sway a borderline decision.",
    impact: "high",
    impactPts: 5,
    timeframe: "Included in LOCI",
    priority: 2,
    parentAction: "loci"
  },
  {
    id: "internship",
    title: "Secure a Relevant Internship or Research Position",
    description: "New hands-on experience in your intended field demonstrates growth and commitment beyond your original application.",
    impact: "very_high",
    impactPts: 8,
    timeframe: "2–4 weeks",
    priority: 3
  },
  {
    id: "project",
    title: "Complete a Major-Relevant Project",
    description: "A tangible project (app, research paper, business plan, art series) shows continued passion and skill development.",
    impact: "high",
    impactPts: 7,
    timeframe: "2–6 weeks",
    priority: 4
  },
  {
    id: "portfolio",
    title: "Submit a New or Updated Portfolio Piece",
    description: "For arts, design, architecture, and film applicants — a stronger new work sample can make a significant impression.",
    impact: "high",
    impactPts: 7,
    timeframe: "1–3 weeks",
    priority: 5,
    majorFilter: ["Arts/Design"]
  },
  {
    id: "new_achievement",
    title: "Report a New Academic Achievement",
    description: "Improved grades, honor roll, academic award, or publication since your application was submitted.",
    impact: "high",
    impactPts: 6,
    timeframe: "1 week to report",
    priority: 6
  },
  {
    id: "test_score",
    title: "Retake the SAT or ACT",
    description: "If your score is below the school's median, a significant improvement can strengthen your academic profile considerably.",
    impact: "high",
    impactPts: 6,
    timeframe: "4–8 weeks",
    priority: 7,
    conditional: "below_median"
  },
  {
    id: "extracurricular",
    title: "Report a New Award, Competition Win, or Leadership Role",
    description: "New extracurricular recognition shows momentum and character growth since your original application.",
    impact: "medium",
    impactPts: 5,
    timeframe: "1 week to report",
    priority: 8
  },
  {
    id: "rec_letter",
    title: "Submit an Additional Recommendation Letter",
    description: "A fresh letter from a new teacher, mentor, or supervisor who can speak to recent accomplishments adds a new perspective.",
    impact: "medium",
    impactPts: 4,
    timeframe: "1–2 weeks",
    priority: 9
  },
  {
    id: "campus_visit",
    title: "Visit Campus or Attend a Virtual Info Session",
    description: "Demonstrated interest through a campus visit or official info session keeps you on the admissions team's radar.",
    impact: "medium",
    impactPts: 3,
    timeframe: "1 day",
    priority: 10
  }
];

/* ── Majors and Opportunities ── */
const MAJORS = {
  "Computer Science": {
    opportunities: [
      { name: "GitHub Open Source",         url: "https://github.com/explore",                              desc: "Contribute to open source projects and build your public portfolio" },
      { name: "Kaggle Competitions",         url: "https://www.kaggle.com/competitions",                     desc: "Data science and machine learning competitions with real datasets" },
      { name: "MLH Hackathons",              url: "https://mlh.io/seasons/2025/events",                      desc: "Major League Hacking student hackathons throughout the year" },
      { name: "Google Summer of Code",       url: "https://summerofcode.withgoogle.com",                     desc: "Paid open source internship program for students" },
      { name: "MLH Fellowship",              url: "https://fellowship.mlh.io",                               desc: "A remote internship alternative for aspiring software engineers" },
      { name: "Handshake Internships",       url: "https://joinhandshake.com",                               desc: "Find tech internships at startups and companies" },
      { name: "Replit Bounties",             url: "https://replit.com/bounties",                             desc: "Get paid for completing coding tasks and building projects" }
    ]
  },
  "Pre-Med/Biology": {
    opportunities: [
      { name: "VolunteerMatch — Hospital",   url: "https://www.volunteermatch.org",                          desc: "Find hospital and clinical volunteer opportunities near you" },
      { name: "American Red Cross",          url: "https://www.redcross.org/volunteer",                      desc: "Volunteer at blood drives, disaster relief, and health programs" },
      { name: "Zintellect Research",         url: "https://www.zintellect.com",                              desc: "Find paid research internships at labs and universities" },
      { name: "ClinicalTrials Volunteer",    url: "https://clinicaltrials.gov",                              desc: "Participate as a volunteer in clinical research studies" },
      { name: "Shadowing.net",               url: "https://www.shadowing.net",                               desc: "Connect with physicians for shadowing opportunities" },
      { name: "NIH Summer Internship",       url: "https://www.training.nih.gov/programs/sip",               desc: "NIH Summer Internship Program in Biomedical Research" },
      { name: "American Heart Association",  url: "https://www.heart.org/en/volunteer",                      desc: "Volunteer with AHA community health programs" }
    ]
  },
  "Business/Economics": {
    opportunities: [
      { name: "GSEA Entrepreneurship",       url: "https://www.gsea-global.org",                             desc: "Global Student Entrepreneur Awards competition" },
      { name: "Stock Market Game",           url: "https://www.stockmarketgame.org",                         desc: "SIFMA Foundation investment simulation competition" },
      { name: "DECA Competitions",           url: "https://www.deca.org",                                    desc: "Business and entrepreneurship competitions for students" },
      { name: "Handshake Business Jobs",     url: "https://joinhandshake.com",                               desc: "Find startup and corporate internships and jobs" },
      { name: "Junior Achievement",          url: "https://jausa.ja.org",                                    desc: "Business skills programs and leadership development" },
      { name: "Rotary Youth Exchange",       url: "https://www.rotary.org/en/our-programs/youth-exchanges",  desc: "International exposure and leadership through Rotary" },
      { name: "LinkedIn Jobs",               url: "https://www.linkedin.com/jobs",                           desc: "Find local startup and small business internships" }
    ]
  },
  "Engineering": {
    opportunities: [
      { name: "FIRST Robotics",              url: "https://www.firstinspires.org",                           desc: "Design, build, and compete with a robotics team" },
      { name: "SAE Student Events",          url: "https://www.sae.org/attend/student-events",               desc: "Automotive and aerospace engineering student competitions" },
      { name: "NASA Internships",            url: "https://intern.nasa.gov",                                 desc: "Apply for NASA student internship programs" },
      { name: "Science Olympiad",            url: "https://www.soinc.org",                                   desc: "STEM academic competition events" },
      { name: "Congressional App Challenge", url: "https://www.congressionalappchallenge.us",                desc: "U.S. House-sponsored app building competition" },
      { name: "Lemelson-MIT InvenTeams",     url: "https://lemelson.mit.edu/inventeams",                     desc: "Grants to high school teams to invent tech solutions" },
      { name: "Engineers Without Borders",   url: "https://www.ewb-usa.org",                                 desc: "Humanitarian engineering projects in communities" }
    ]
  },
  "Arts/Design": {
    opportunities: [
      { name: "Scholastic Art Awards",       url: "https://www.artandwriting.org",                           desc: "America's most prestigious recognition program for teens in the arts" },
      { name: "Behance Portfolio",           url: "https://www.behance.net",                                 desc: "Build and share your creative portfolio online" },
      { name: "Dribbble Showcase",           url: "https://dribbble.com",                                    desc: "Design community to showcase work and get feedback" },
      { name: "Art Deadlines List",          url: "https://www.artdeadline.com",                             desc: "Find local and national art competition opportunities" },
      { name: "Etsy / Commission Work",      url: "https://www.etsy.com/sell",                               desc: "Sell original art and commissions to real buyers" },
      { name: "Adobe Creative Residency",    url: "https://www.adobe.com/about-adobe/creativity/residency.html", desc: "Adobe's creative community programs and resources" },
      { name: "99designs Contests",          url: "https://99designs.com/contests",                          desc: "Design contests with cash prizes for students" }
    ]
  },
  "Political Science/IR": {
    opportunities: [
      { name: "Model United Nations",        url: "https://www.unausa.org/model-un",                         desc: "Simulate UN diplomacy and international negotiations" },
      { name: "USAJOBS Student Programs",    url: "https://www.usajobs.gov/help/working-in-government/unique-hiring-paths/students/", desc: "Federal government student internship programs" },
      { name: "Campaign Volunteer",          url: "https://www.vote.org/volunteer",                           desc: "Volunteer on a local or national political campaign" },
      { name: "YMCA Youth & Government",     url: "https://www.ymca.org/youth-development/youth-leadership", desc: "State government simulation program for teens" },
      { name: "Boys/Girls State",            url: "https://www.legion.org/boysstate",                        desc: "Week-long state government immersion program" },
      { name: "CFR Student Resources",       url: "https://www.cfr.org/academic-resources-students",        desc: "Council on Foreign Relations academic programs" },
      { name: "Congress.gov Internships",    url: "https://www.congress.gov/resources/display/content/Internships", desc: "Internship directory for congressional offices" }
    ]
  },
  "Psychology": {
    opportunities: [
      { name: "Crisis Text Line",            url: "https://www.crisistextline.org/volunteer",                 desc: "Volunteer as a crisis counselor via text messaging" },
      { name: "APA Student Resources",       url: "https://www.apa.org/pi/families/resources/students",      desc: "American Psychological Association student opportunities" },
      { name: "Psi Chi Honor Society",       url: "https://www.psichi.org",                                  desc: "International psychology honor society for undergrads" },
      { name: "NAMI Volunteer",              url: "https://www.nami.org/Support-Education/Volunteer",         desc: "Mental health advocacy and awareness volunteer work" },
      { name: "Big Brothers Big Sisters",    url: "https://www.bbbs.org/volunteer",                           desc: "Youth mentorship — apply positive psychology in practice" },
      { name: "APS Research Opportunities",  url: "https://www.psychologicalscience.org",                    desc: "Association for Psychological Science student resources" },
      { name: "RAINN Volunteer",             url: "https://www.rainn.org/get-involved",                      desc: "Anti-sexual violence organization, crisis support volunteer" }
    ]
  },
  "Environmental Science": {
    opportunities: [
      { name: "Sierra Club Volunteer",       url: "https://www.sierraclub.org/volunteer",                    desc: "Environmental advocacy and conservation volunteer work" },
      { name: "National Forest Volunteer",   url: "https://www.nationalforests.org/collaborate/volunteer",   desc: "Volunteer for U.S. National Forest conservation projects" },
      { name: "EPA Student Internships",     url: "https://www.epa.gov/careers/student-internships",         desc: "Environmental Protection Agency student internship programs" },
      { name: "Earthwatch Institute",        url: "https://earthwatch.org/join-an-expedition",               desc: "Join scientific field research expeditions worldwide" },
      { name: "The Nature Conservancy",      url: "https://www.nature.org/en-us/get-involved/how-to-help/volunteer", desc: "Conservation projects and volunteer opportunities" },
      { name: "iNaturalist",                 url: "https://www.inaturalist.org",                             desc: "Citizen science — record and identify biodiversity" },
      { name: "League of Conservation Voters", url: "https://www.lcv.org",                                   desc: "Environmental advocacy organization — volunteer programs" }
    ]
  }
};

/* ── Helper: get school names list ── */
const SCHOOL_NAMES = Object.keys(SCHOOLS).sort();

/* ── Helper: get major names list ── */
const MAJOR_NAMES = Object.keys(MAJORS).sort();
