/**
 * Evidence register.
 *
 * Every rationale in the app can point to one of these entries. Each entry
 * is labelled with its evidence level so peer-reviewed findings are never
 * confused with practitioner convention or FORGE design choices.
 *
 * Sources were checked against PubMed / journal / university repository
 * records (abstract level) in October 2026. Full texts were not reviewed for
 * every paper, so summaries stay close to the published abstracts.
 * This is a targeted evidence check, NOT a systematic review.
 */

export type EvidenceLevel = 'peer-reviewed' | 'practitioner' | 'forge-design';

export interface EvidenceEntry {
  id: string;
  level: EvidenceLevel;
  title: string;
  citation?: string;
  url?: string;
  /** What the source supports, in plain English. */
  finding: string;
  /** How FORGE uses it. */
  application: string;
  /** Limits of the evidence. */
  caveat?: string;
}

export const EVIDENCE: EvidenceEntry[] = [
  {
    id: 'malone-2016-positional',
    level: 'peer-reviewed',
    title: 'Positional match running in elite Gaelic football',
    citation: 'Malone S, Solan B, Collins K, Doran D. J Strength Cond Res. 2016;30(8):2292–2298',
    url: 'https://pubmed.ncbi.nlm.nih.gov/26694505/',
    finding:
      'GPS data from 50 elite players over 30 games: average ≈8.2 km per match with ≈1.7 km at high speed (≥17 km/h). Midfielders covered more total and high-speed distance than other lines. Running fell in the second half, most in the middle three lines.',
    application:
      'Midfielders get extra aerobic-interval volume; half-backs and half-forwards get more repeated-effort emphasis; full lines get relatively more acceleration and power emphasis.',
    caveat: 'Elite intercounty players, 4-Hz GPS, one research group. Club demands are likely lower and individual roles vary widely.',
  },
  {
    id: 'collins-2018-hurling',
    level: 'peer-reviewed',
    title: 'Work-rate of elite hurling match-play',
    citation: 'Collins DK, McRobert A, Morton JP, O’Sullivan D, Doran DA. J Strength Cond Res. 2018;32(3):805–811',
    url: 'https://researchonline.ljmu.ac.uk/id/eprint/6310/',
    finding:
      '94 elite hurlers over 12 games: ≈7.6 km total and ≈1.1 km high-speed distance. Midfielders covered the most, followed by half-forward and half-back lines; full lines covered the least. High-speed running declined after the first quarter.',
    application: 'Hurling role variations follow the same line pattern, with smaller differences than football because positional evidence is thinner.',
    caveat: 'Line-level averages only; no robust evidence for individual hurling roles beyond the line.',
  },
  {
    id: 'young-2019-hurling-metabolic',
    level: 'peer-reviewed',
    title: 'Metabolic power in hurling by position',
    citation: 'Young D, Malone S, et al. PLoS One. 2019;14(12)',
    url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC6938404/',
    finding:
      'Half-backs, midfielders and half-forwards had higher metabolic power and high-metabolic-load distance than full-backs and full-forwards, and showed second-half decrements.',
    application: 'Supports extra repeated-effort and aerobic emphasis for central hurling lines.',
    caveat: 'Single research group, elite players.',
  },
  {
    id: 'no-gaa-goalkeeper-data',
    level: 'practitioner',
    title: 'Goalkeeper demands (no GAA-specific data found)',
    finding:
      'A search found no published GPS study isolating Gaelic football or hurling goalkeeper demands. Soccer goalkeeper studies describe short explosive actions, dives and lower running volume.',
    application:
      'Goalkeepers get lower conditioning volume and more lateral, short explosive work. This is coaching reasoning, not GAA research.',
    caveat: 'Treat goalkeeper modifications as provisional coaching opinion.',
  },
  {
    id: 'buchheit-laursen-2013',
    level: 'peer-reviewed',
    title: 'HIIT programming: solutions to the programming puzzle (Parts I & II)',
    citation: 'Buchheit M, Laursen PB. Sports Med. 2013;43(5):313–338 (Part I); Part II: doi 10.1007/s40279-013-0066-5',
    url: 'https://pubmed.ncbi.nlm.nih.gov/23539308/',
    finding:
      'Interval training can be shaped by manipulating work/rest intensity and duration, modality, repetitions and series. Effective HIIT accumulates several minutes near maximal aerobic intensity; different formats shift metabolic and neuromuscular load.',
    application:
      'FORGE separates long aerobic intervals, short high-intensity intervals and repeated sprints, and changes one main variable at a time.',
  },
  {
    id: 'bishop-2011-rsa',
    level: 'peer-reviewed',
    title: 'Repeated-sprint ability — recommendations for training',
    citation: 'Bishop D, Girard O, Mendez-Villanueva A. Sports Med. 2011;41(9):741–756',
    url: 'https://pubmed.ncbi.nlm.nih.gov/21846163/',
    finding:
      'No single method best improves repeated-sprint ability. The review recommends training single-sprint speed (sprint, strength/power work) plus high-intensity intervals at roughly 80–90% of VO2max to improve recovery between sprints.',
    application:
      'Speed work stays in every phase; aerobic and high-intensity intervals come before true repeated-sprint sets, which are reserved for later weeks and ready athletes.',
  },
  {
    id: 'bellenger-2015-mas',
    level: 'peer-reviewed',
    title: 'Predicting maximal aerobic speed from time trials',
    citation: 'Bellenger CR, et al. Eur J Appl Physiol. 2015;115(12):2593–2598',
    url: 'https://researchers.mq.edu.au/en/publications/predicting-maximal-aerobic-speed-through-set-distance-time-trials/',
    finding:
      'In 28 Australian football players, average speed over 1.6–2.2 km time trials did not differ from measured maximal aerobic speed (MAS); 2 km showed the closest agreement.',
    application: 'Background for the 1200 m method: shorter trials (1.2–1.4 km) tend to give a speed a little above true MAS, so 1200 m-based targets may run slightly hard.',
    caveat: 'Validated in Australian football, not GAA players. Treat as an estimate.',
  },
  {
    id: 'mas-percent-convention',
    level: 'practitioner',
    title: 'Interval targets as a percentage of MAS',
    finding:
      'Prescribing long aerobic intervals at ~85–90% of MAS and short intervals (15–30 s) at ~100–110% of MAS is a widespread field-sport coaching convention.',
    application: 'Used to turn your MAS estimate into distances per rep.',
    caveat: 'Specific percentages are coaching convention, not validated GAA thresholds. Adjust with your coach.',
  },
  {
    id: 'suchomel-2016-strength',
    level: 'peer-reviewed',
    title: 'The importance of muscular strength in athletic performance',
    citation: 'Suchomel TJ, Nimphius S, Stone MH. Sports Med. 2016;46(10):1419–1449',
    url: 'https://dc.etsu.edu/etsu-works/4641',
    finding: 'Greater strength is associated with better jumping, sprinting and change-of-direction performance and with lower injury risk.',
    application: 'Two strength exposures per week through the whole block, progressing from technique and volume to heavier and faster work.',
    caveat: 'Largely associative evidence across sports.',
  },
  {
    id: 'van-dyk-2019-nordic',
    level: 'peer-reviewed',
    title: 'Nordic hamstring exercise and hamstring injury',
    citation: 'van Dyk N, Behan FP, Whiteley R. Br J Sports Med. 2019;53(21):1362–1370',
    url: 'https://bjsm.bmj.com/content/53/21/1362',
    finding:
      'Meta-analysis of 15 studies (8,459 athletes): programmes including the Nordic hamstring exercise were associated with roughly half the rate of hamstring injuries (risk ratio 0.49).',
    application: 'Nordics are included with a gradual build-up and placed away from sprint days where possible.',
    caveat: 'A later reappraisal argued the preventive effect is inconclusive. It reduces risk on average; it does not prevent every injury.',
  },
  {
    id: 'haroy-2019-copenhagen',
    level: 'peer-reviewed',
    title: 'Adductor strengthening programme and groin problems',
    citation: 'Harøy J, et al. Br J Sports Med. 2019;53(3):150–157 (doi 10.1136/bjsports-2017-098937)',
    url: 'https://researchprofiles.ku.dk/da/publications/the-adductor-strengthening-programme-prevents-groin-problems-amon/',
    finding:
      'Cluster-randomised trial in 35 semi-professional soccer teams: a Copenhagen adduction programme with three progression levels was associated with a 41% lower risk of reported groin problems.',
    application: 'Copenhagen planks progress from short to long lever across the block.',
    caveat: 'Soccer players; self-reported groin problems.',
  },
  {
    id: 'malone-2017-chronic-load',
    level: 'peer-reviewed',
    title: 'Chronic load and maximal-velocity exposure in Gaelic football',
    citation: 'Malone S, et al. J Sci Med Sport. 2017 (doi 10.1016/j.jsams.2016.08.005)',
    url: 'https://researchonline.ljmu.ac.uk/id/eprint/4138/',
    finding:
      'In one elite squad, higher chronic training loads and regular exposure to maximal-velocity running were associated with lower injury risk.',
    application: 'Speed and near-maximal running are kept in the plan throughout instead of being saved for the end, and load is built gradually.',
    caveat: 'Observational, single squad: an association, not proof of cause.',
  },
  {
    id: 'plyometric-team-sport',
    level: 'peer-reviewed',
    title: 'Plyometric jump training in team-sport athletes',
    citation: 'Ramirez-Campillo R and colleagues — several systematic reviews/meta-analyses (2020–2022)',
    finding: 'Plyometric jump training generally improves jump and sprint performance in team-sport athletes, though many individual studies are small.',
    application: 'Plyometrics progress from landing skills to jumps to reactive work, with contacts counted and capped.',
    caveat: 'Contact numbers used in FORGE are conservative coaching choices, not research-derived limits.',
  },
  {
    id: 'easy-aerobic-rationale',
    level: 'practitioner',
    title: 'Easy aerobic running in team-sport preparation',
    finding:
      'Low-intensity running is a common way to accumulate manageable aerobic volume, especially for players with a low running base.',
    application:
      'Easy runs build aerobic capacity and tolerance to running volume over weeks. They are not a quick fix for recovering from maximal sprints.',
    caveat: 'Specific durations are coaching choices.',
  },
  {
    id: 'coach-sessions',
    level: 'practitioner',
    title: 'Your coach’s session sheets',
    finding: 'The speed, strength, plyometric, primer and pitch sessions are transcribed from the session sheets you supplied, with their exercises, sets, reps and rests.',
    application: 'Used as the core sessions. FORGE grouped exercises into Warm-up and Supersets A/B/C where the sheet did not, trims warm-ups and accessory work to keep sessions short, and adds a short position block on speed days.',
    caveat: 'Coaching practice. The position blocks and supersets FORGE added are coaching reasoning, not validated research.',
  },
  {
    id: 'mas-1200-method',
    level: 'practitioner',
    title: 'MAS from a 1200 m test and % of MAS running',
    finding:
      'Your running sheets set MAS as distance ÷ time and prescribe intervals at 110–120% of MAS and aerobic capacity runs at 80–85% of MAS. Bellenger et al. (2015) found average speed over 1.2–1.4 km time trials was higher than measured MAS, while 1.6–2.2 km trials matched it.',
    application: 'FORGE calculates MAS as 1200 m ÷ your time and sets each rep distance from it, exactly as on your sheets.',
    caveat: 'A 1200 m trial can slightly overestimate true MAS, so targets may feel a little hard. If you regularly miss distances, tell your coach.',
  },
  {
    id: 'tempo-practice',
    level: 'practitioner',
    title: 'Tempo running',
    finding: 'Repeated 100 m runs at roughly 70% of top speed with walk recoveries are a long-standing field-sport coaching method for building aerobic volume with low mechanical stress.',
    application: 'Used in the base phase and as a lower-load aerobic session later in the block.',
    caveat: 'Coaching practice rather than GAA-specific research. Volumes are FORGE design choices.',
  },
  {
    id: 'ssg-caveat',
    level: 'practitioner',
    title: 'Small-sided games and high-speed running',
    finding:
      'Small-sided games are widely used to combine conditioning with skill, but tight pitch sizes may expose players to little high-speed or maximal-velocity running.',
    application: 'GAA-specific field drills are offered as optional alternatives; dedicated speed work is kept regardless.',
  },
  {
    id: 'forge-progression-rules',
    level: 'forge-design',
    title: 'FORGE progression rules',
    finding:
      'One main variable changes per quality from week to week; week 6 is an unload; weeks 11–12 reduce volume while keeping intensity; volume is set by your running base, not by your pathway label.',
    application: 'Applied across the whole 12-week engine.',
    caveat: 'Design choices for this prototype. Requires review by a qualified GAA strength and conditioning coach.',
  },
  {
    id: 'high-low-model',
    level: 'practitioner',
    title: 'High-low weekly structure',
    citation: 'Charlie Francis high-low model, as applied in team sport (e.g. SimpliFaster academy off-season example)',
    url: 'https://simplifaster.com/articles/off-season-training-youth-soccer',
    finding: 'Grouping the most demanding work (sprinting, plyometrics, heavy lifting, hard intervals) onto the same days, with low-intensity days between, is a common practitioner approach for managing fatigue across a week.',
    application: 'Inter-county structure: Mon, Wed and Fri are high days; Tue is a low day (tempo + robustness); Thu is off.',
    caveat: 'Practitioner convention, not a controlled trial. No published inter-county GAA template was found.',
  },
  {
    id: 'concurrent-sequencing',
    level: 'peer-reviewed',
    title: 'Recovery time between strength and endurance sessions',
    citation: 'Robineau J et al. J Strength Cond Res. 2016;30(3):672–683; see also team-sport concurrent training meta-analysis (PMC9690105)',
    url: 'https://pubmed.ncbi.nlm.nih.gov/25546450/',
    finding: 'Interference with strength gains depended on the recovery time between the aerobic and strength sessions; 24 h apart gave the best results, doing both back-to-back the worst. In trained team-sport players the overall interference effect is small or unclear.',
    application: 'Heavy leg strength (Mon) is kept a day away from hard interval running (Wed); on shared days, speed or running goes first and the gym second, or split morning/evening.',
    caveat: 'No team-sport-specific hour threshold has been validated.',
  },
  {
    id: 'offseason-detraining',
    level: 'practitioner',
    title: 'GAA off-season: keep touching speed, strength and aerobic fitness',
    citation: 'Irish S&C Network, Player considerations for the GAA off-season; off-season HIIT in Gaelic football (Sport Sci Health 2025)',
    url: 'https://www.irishscnetwork.com/iscn-blog/player-considerations-for-the-gaa-offseason',
    finding: 'Cutting training volume, intensity and frequency leads to detraining, most visibly in speed, aerobic and strength measures. Regular speed exposure (including max-velocity running) is advised; small weekly doses of high-intensity aerobic work can limit aerobic decline.',
    application: 'Two sprint days a week (acceleration and max velocity), weekly MAS intervals, aerobic capacity and off-feet bike work.',
    caveat: 'Off-season GAA research is limited; mostly guidelines and small studies.',
  },
  {
    id: 'off-feet-bike',
    level: 'practitioner',
    title: 'Off-feet conditioning',
    citation: 'Ashbourne off-season S&C sheet (Sunday off-feet conditioning); Wattbike / Nic Gill, NZ Rugby',
    url: 'https://wattbike.com/blogs/training-programmes/off-feet-conditioning-nic-gill',
    finding: 'Bike or rower intervals train the aerobic system without running impact, which lets players add conditioning without adding leg loading from running.',
    application: '12 × 90 s on the bike aiming for 1 km, 60 s easy between, after a 5-minute easy cycle — exactly as on the sheet.',
    caveat: 'The 1 km target assumes a watt/air bike readout; bikes differ.',
  },
];

export const EVIDENCE_BY_ID: Record<string, EvidenceEntry> = Object.fromEntries(EVIDENCE.map((e) => [e.id, e]));

export const EVIDENCE_LEVEL_LABEL: Record<EvidenceLevel, string> = {
  'peer-reviewed': 'Peer-reviewed',
  practitioner: 'Coaching practice',
  'forge-design': 'FORGE design choice',
};
