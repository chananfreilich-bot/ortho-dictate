// ==UserScript==
// @name         Ortho Dictate for Smilecloud
// @namespace    ortho-dictate
// @version      1.26
// @description  Orthodontic voice dictation with consult/adjustment/bonding/etc. templates; inserts the note into the Smilecloud notes box.
// @include      /^https?:\/\/([^\/]*\.)?smilecloud[^\/]*\/.*$/
// @include      /^https?:\/\/([^\/]*\.)?smile-cloud[^\/]*\/.*$/
// @updateURL    https://raw.githubusercontent.com/chananfreilich-bot/ortho-dictate/main/ortho-dictate-smilecloud.user.js
// @downloadURL  https://raw.githubusercontent.com/chananfreilich-bot/ortho-dictate/main/ortho-dictate-smilecloud.user.js
// @grant        none
// @noframes
// @run-at       document-idle
// ==/UserScript==
// If your Smilecloud web address does not contain "smilecloud", add a line above like:
// @match        https://YOUR-SMILECLOUD-ADDRESS/*
/* OrthoDictate core — templates, ortho term normalizer, speech + panel UI */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* TEMPLATES                                                            */
  /* key: internal id, label: printed label, sep: text after label,      */
  /* aliases: spoken names that jump to this field, def: default text,   */
  /* optional: only printed when filled                                   */
  /* ------------------------------------------------------------------ */
  const VERSION = '1.26';
  const ARCH_GUARD = true; // marks aliases that must not fire when followed by right/left/and
  const NV = { key: 'nv', label: 'Next Visit', short: 'NV', aliases: ['next visit', 'next appointment', { say: 'nv', mid: true }, { say: 'n v', mid: true }] };
  const NOTES = { key: 'notes', label: 'Notes', aliases: ['notes', 'note', 'comments', 'other', 'also note that', 'also notes that', 'also note', 'please note that'], optional: true };
  const U = { key: 'u', label: 'Upper', short: 'U', aliases: ['upper', 'upper arch', 'maxillary', 'maxillary arch', 'u'], guard: ARCH_GUARD };
  const L = { key: 'l', label: 'Lower', short: 'L', aliases: ['lower', 'lower arch', 'mandibular', 'mandibular arch'], guard: ARCH_GUARD };
  const ELAS = { key: 'elastics', label: 'Elastics', short: 'E', aliases: ['elastics', 'elastic', 'elastic pattern', 'rubber bands', 'rubber band', { say: 'no elastics', put: 'None' }] };

  const DEFAULT_TEMPLATES = [
    {
      id: 'consult', name: 'Consult', fields: [
        { key: 'cc', label: 'Chief Complaint', short: 'CC', aliases: ['chief complaint', 'chief complaints', 'chief complained', 'chief complain', 'chief compliant', 'chief concern', 'cheap complaint', 'she complained', 'chief complaining', 'cc', 'c c', 'see see', 'c.c.'] },
        { key: 'ldv', label: 'Last Dental Visit', short: 'LDV', aliases: ['last dental visit', { say: 'ldv', mid: true }, 'l d v', 'last visit', 'last cleaning', 'last checkup', 'last check up'] },
        { key: 'dentist', label: 'Dentist', aliases: ['dentist', 'general dentist', 'referring dentist'] },
        { key: 'tmj', label: 'TMJ', aliases: ['tmj', 't m j', 'jaw joint', 'joints', { say: 'no tmj issues', put: 'None' }, { say: 'no tmj problems', put: 'None' }, { say: 'no tmj', put: 'None' }] },
        { key: 'sleep', label: 'Sleep', aliases: ['sleep', 'airway', { say: 'no sleep issues', put: 'None' }, { say: 'no sleep problems', put: 'None' }, { say: 'no sleep apnea', put: 'None' }] },
        { key: 'skel', label: 'Skeletal Class', roman: true, aliases: ['skeletal class', 'skeletal'] },
        { key: 'trans', label: 'Transverse', aliases: ['transverse'] },
        { key: 'div', label: 'Divergence', aliases: ['divergence', 'vertical'] },
        { key: 'dentition', label: 'Dentition', aliases: ['dentition'] },
        { key: 'angle', label: 'Angle Class', roman: true, aliases: ['angle class', "angle's class", 'angles class', 'molar class', 'angle'] },
        { key: 'canine', label: 'Canine Class', roman: true, aliases: ['canine class', 'canine'] },
        { key: 'ob', alt: ['OB'], label: 'Overbite', aliases: ['overbite', 'over bite', { say: 'ob', mid: true }, { say: 'o b', mid: true }, { say: 'o.b.', mid: true }, { say: 'over by', fill: ['ob', 'oj'] }, { say: 'over buy', fill: ['ob', 'oj'] }, { say: 'over bye', fill: ['ob', 'oj'] }] },
        { key: 'oj', alt: ['OJ'], label: 'Overjet', aliases: ['overjet', 'over jet', { say: 'oj', mid: true }, { say: 'o j', mid: true }, { say: 'o.j.', mid: true }, 'overjets'] },
        { key: 'xb', alt: ['XB', 'CxB'], label: 'Crossbite', aliases: ['crossbite', 'cross bite', 'crossbites', { say: 'cxb', mid: true }, { say: 'c x b', mid: true }, { say: 'xb', mid: true }, { say: 'x b', mid: true }, 'cross b', { say: 'no crossbite', put: 'None' }, { say: 'no crossbites', put: 'None' }] },
        { key: 'max', label: 'Maxillary', aliases: ['maxillary', 'maxillary arch', 'upper arch', 'maxilla'], guard: ARCH_GUARD },
        { key: 'mand', label: 'Mandibular', aliases: ['mandibular', 'mandibular arch', 'lower arch', 'mandible'], guard: ARCH_GUARD },
        { key: 'umid', label: 'Upper Midline', short: 'U Midline', aliases: ['upper midline', 'u midline', 'you midline', 'maxillary midline', 'upper dental midline', 'midline upper', 'upper mid', { say: 'uml', mid: true }, { say: 'u ml', mid: true }, { say: 'u m l', mid: true }, { say: 'you ml', mid: true }, { say: 'you m l', mid: true }, 'upper ml', { say: 'umid', mid: true }] },
        { key: 'lmid', label: 'Lower Midline', short: 'L Midline', aliases: ['lower midline', 'l midline', 'mandibular midline', 'lower dental midline', 'midline lower', 'lower mid', { say: 'lml', mid: true }, { say: 'l ml', mid: true }, { say: 'l m l', mid: true }, { say: 'el ml', mid: true }, 'lower ml', { say: 'lmid', mid: true }] },
        { key: 'cos', alt: ['CoS'], label: 'Curve of Spee', aliases: ['curve of spee', 'curve of spe', 'curve of speed', 'curve of spy', 'curve of see', 'curve of c', 'curve', { say: 'cos', mid: true }, { say: 'c o s', mid: true }, { say: 'c.o.s.', mid: true }] },
        { key: 'missing', label: 'Missing Teeth', aliases: ['missing teeth', 'missing tooth', 'congenitally missing', 'missing',
          { say: 'no missing teeth', put: 'None' }, { say: 'no missing tooth', put: 'None' }, { say: 'none missing', put: 'None' }, { say: 'nothing missing', put: 'None' }] },
        { key: 'impacted', label: 'Impacted Teeth', aliases: [{ say: 'possible impacted', put: 'Poss' }, { say: 'possibly impacted', put: 'Poss' }, { say: 'possible impaction of', put: 'Poss' }, { say: 'possible impaction', put: 'Poss' }, 'impacted teeth', 'impacted tooth', 'impactions', 'impaction', 'impacted',
          { say: 'no impacted teeth', put: 'None' }, { say: 'no impacted tooth', put: 'None' }, { say: 'no impactions', put: 'None' }, { say: 'none impacted', put: 'None' }, { say: 'nothing impacted', put: 'None' }] },
        { key: 'oh', label: 'Oral Hygiene', short: 'OH', aliases: ['oral hygiene', { say: 'oh', mid: true }, { say: 'o h', mid: true }, 'hygiene'] },
        { key: 'habits', label: 'Habits', optional: true, aliases: ['habits', 'oral habits', 'habit', { say: 'no habits', put: 'None' }, { say: 'no oral habits', put: 'None' }] },
        { key: 'tx', label: 'Treatment', short: 'Tx', aliases: ['treatment', 'tx', 't x', 'treatment type'] },
        { key: 'txp', label: 'Treatment Plan', short: 'TxP', aliases: ['treatment plan', { say: 'txp', mid: true }, 't x p', 'tx plan', 'plan', 'treatment options', 'options'] },
        { key: 'time', label: 'Time', aliases: ['time', 'treatment time', 'estimated time', 'tx time'] },
        { key: 'price', label: 'Price', optional: true, aliases: ['price', 'total price'] },
        { key: 'ext', label: 'Extractions', optional: true, aliases: ['extractions', 'extraction', 'extract', { say: 'no extractions', put: 'None' }, { say: 'non extraction', put: 'None' }, { say: 'non-extraction', put: 'None' }] },
        { key: 'ref', label: 'Other Referrals', optional: true, aliases: ['other referrals', 'other referral', 'referrals', 'referral', 'refer to', 'refer for', 'referred to', 'referred for'] },
        NV, NOTES
      ]
    },
    {
      id: 'recall', name: 'Recall', fields: [
        { key: 'exam', label: 'Exam', short: 'E', aliases: ['exam', 'examination'] },
        { key: 'dentition', label: 'Dentition', aliases: ['dentition'] },
        { key: 'oh', label: 'Oral Hygiene', short: 'OH', aliases: ['oral hygiene', { say: 'oh', mid: true }, { say: 'o h', mid: true }, 'hygiene'] },
        { key: 'tx', label: 'Treatment', short: 'Tx', aliases: ['treatment', 'tx', 'recommendation', 'plan'] },
        NV, NOTES
      ]
    },
    {
      id: 'adjust', name: 'Adjustment', fields: [
        { key: 'exam', label: 'Exam', short: 'E', aliases: ['exam', 'examination'] },
        { key: 'bb', label: 'Broken Bracket', short: 'BB', aliases: ['broken bracket', 'broken brackets', 'bb', 'b b', 'broken', { say: 'no broken brackets', put: 'None' }, { say: 'no broken bracket', put: 'None' }, { say: 'no bb', put: 'None' }] },
        U, L, ELAS, NV, NOTES
      ]
    },
    {
      id: 'bond', name: 'Bonding', fields: [
        { key: 'bond', label: 'Bond', sep: ' ', aliases: ['bond', 'bonded', 'bonding'] },
        U, L, ELAS, NV, NOTES
      ]
    },
    {
      id: 'repo', name: 'Repositioning', fields: [
        { key: 'exam', label: 'Exam', short: 'E', aliases: ['exam', 'examination'], optional: true },
        { key: 'repo', label: 'Repositioned', aliases: ['reposition', 'repositioned', 'repositioning', 'repo', 'rebond', 'rebonded'] },
        U, L, ELAS, NV, NOTES
      ]
    },
    {
      id: 'deliver', name: 'Appliance Delivery', fields: [
        { key: 'seps', label: 'Separators', short: 'Seps', aliases: ['separators', 'separator', 'seps', 'removed separators'] },
        { key: 'delivered', label: 'Delivered', aliases: ['delivered', 'deliver', 'delivery', 'appliance'] },
        { key: 'material', label: 'Cemented with', aliases: ['cemented with', 'cemented', 'cement', 'material', 'bonded with'] },
        { key: 'turns', label: 'Turns', aliases: ['turns', 'rpe turns', 'activation', 'activations', 'turn'] },
        { key: 'instr', label: 'Instructions', aliases: ['instructions', 'instructed', 'reviewed'], optional: true },
        { key: 'next', label: 'Next steps', aliases: ['next steps', 'next step'] },
        NV, NOTES
      ]
    },
    {
      id: 'removal', name: 'Appliance Removal', fields: [
        { key: 'removed', label: 'Removed', aliases: ['removed', 'remove', 'removal'] },
        { key: 'exam', label: 'Exam', short: 'E', aliases: ['exam', 'examination'], optional: true },
        { key: 'next', label: 'Next steps', aliases: ['next steps', 'next step'] },
        NV, NOTES
      ]
    },
    {
      id: 'debond', name: 'Debond', fields: [
        { key: 'debond', label: '', sep: '', aliases: ['debond', 'debonded'],
          def: 'Removed appliances and glue. Took full records and referred to imaging center for ceph and IO scan.' },
        { key: 'ret', label: 'Retainers', aliases: ['retainers', 'retainer', 'retention'], optional: true },
        NV, NOTES
      ]
    }
  ];

  // consult order (Dr. Freilich's exam sequence)
  const CONSULT_ORDER = ['cc', 'ldv', 'dentist', 'skel', 'trans', 'div', 'dentition', 'angle', 'canine', 'xb', 'ob', 'oj', 'max', 'mand',
    'umid', 'lmid', 'cos', 'missing', 'impacted', 'oh', 'habits', 'tmj', 'sleep', 'tx', 'txp', 'time', 'price', 'ext', 'ref', 'nv', 'notes'];
  DEFAULT_TEMPLATES[0].fields.sort((a, b) => CONSULT_ORDER.indexOf(a.key) - CONSULT_ORDER.indexOf(b.key));

  /* ------------------------------------------------------------------ */
  /* NORMALIZER                                                           */
  /* ------------------------------------------------------------------ */
  const SMALL = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
    eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19 };
  const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
  const SMALL_RE = Object.keys(SMALL).join('|');
  const TENS_RE = Object.keys(TENS).join('|');

  function wordsToDigits(s) {
    s = s.replace(new RegExp('\\b(' + TENS_RE + ')[\\s-](one|two|three|four|five|six|seven|eight|nine)\\b', 'gi'),
      (m, a, b) => String(TENS[a.toLowerCase()] + SMALL[b.toLowerCase()]));
    s = s.replace(new RegExp('\\b(' + TENS_RE + ')\\b', 'gi'), m => String(TENS[m.toLowerCase()]));
    s = s.replace(new RegExp('\\b(' + SMALL_RE + ')\\b', 'gi'), m => String(SMALL[m.toLowerCase()]));
    s = s.replace(/\b(oh|o)\b(?=\s*\d)/gi, '0'); // "oh one four"
    return s;
  }

  const TOOTH_NAMES = [
    [/(?:primary|baby|deciduous)\s+(?:1st|first)\s+molar/, 'D'], [/(?:primary|baby|deciduous)\s+(?:2nd|second)\s+molar/, 'E'],
    [/(?:primary|baby|deciduous)\s+(?:canine|cuspid)/, 'C'], [/(?:primary|baby|deciduous)\s+lateral(?:\s+incisor)?/, 'B'],
    [/(?:primary|baby|deciduous)\s+central(?:\s+incisor)?/, 'A'],
    [/central(?:\s+incisor)?/, '1'], [/lateral(?:\s+incisor)?/, '2'], [/canine|cuspid|eye\s?tooth/, '3'],
    [/(?:1st|first)\s+(?:premolar|bicuspid)/, '4'], [/(?:2nd|second)\s+(?:premolar|bicuspid)/, '5'],
    [/(?:1st|first)\s+molar|6\s*year\s+molar/, '6'], [/(?:2nd|second)\s+molar|12\s*year\s+molar/, '7'],
    [/(?:3rd|third)\s+molar|wisdom\s+tooth/, '8']
  ];
  const TOOTH_NAME_ALT = TOOTH_NAMES.map(t => t[0].source).join('|');
  const ARCH = '(upper|lower|maxillary|mandibular)';
  const SIDE = '(right|left)';
  const archLetter = a => /^(u|upper|maxillary)$/i.test(a) ? 'U' : 'L';
  const sideLetter = s => /^r/i.test(s) ? 'R' : 'L';
  const MISHEARD_TOOTH = { to: '2', too: '2', for: '4', fore: '4', ate: '8', won: '1', sea: 'C', see: 'C', cee: 'C', ease: 'E', ee: 'E', eee: 'E', dee: 'D', bee: 'B' };

  function toothFromName(name) {
    for (const [re, v] of TOOTH_NAMES) if (new RegExp('^(?:' + re.source + ')$', 'i').test(name)) return v;
    return '?';
  }

  // [regex, replacement] — applied in order, case-insensitive
  const TERM_RULES = [
    // wire materials
    [/\bheat[- ]?activated\s+(niti|nitinol|nickel[- ]titanium|nighty|nitty)\b/gi, 'HA NiTi'],
    [/\b(thermal|super[- ]?elastic)\s+(niti|nitinol)\b/gi, 'HA NiTi'],
    [/\bcopper\s+(niti|nickel[- ]titanium|nighty|nitty)\b/gi, 'CuNiTi'],
    [/\b(niti|nitinol|nighty|nightie|nitty|nittie|neati|knee tee|knit tie|night tea|n\.? ?i\.? ?t\.? ?i\.?|nickel[- ]titanium)\b/gi, 'NiTi'],
    [/\bstainless(?:[- ]steel)?\b/gi, 'SS'], [/\bs\.? ?s\.?(?=\s|$|[,.;])/gi, 'SS'],
    [/\b(t\.? ?m\.? ?a\.?|beta[- ]titanium|beta[- ]ti)\b/gi, 'TMA'],
    [/\breverse[- ]curve\b/gi, 'RC'],
    // appliances & records
    [/\b(rapid (?:palatal|maxillary) expander|r\.? ?p\.? ?e\.?)\b/gi, 'RPE'], [/\bR\.?P\b\.?/g, 'RPE'],
    [/\b(trans[- ]?palatal arch|t\.? ?p\.? ?a\.?)\b/gi, 'TPA'],
    [/\b(lower lingual holding arch|lower lingual arch|l\.? ?l\.? ?h\.? ?a\.?)\b/gi, 'LLHA'],
    [/\bnance\b/gi, 'Nance'], [/\bherbst\b/gi, 'Herbst'], [/\bfor ?sus\b/gi, 'Forsus'], [/\bhawley\b/gi, 'Hawley'],
    [/\b(essix|essex)\b/gi, 'Essix'], [/\bvivera\b/gi, 'Vivera'], [/\binvisalign\b/gi, 'Invisalign'],
    [/\btemporary anchorage devices?\b/gi, m => /s$/i.test(m) ? 'TADs' : 'TAD'], [/\bt\.? ?a\.? ?d\.? ?s\b|\btads\b/gi, 'TADs'], [/\btad\b/gi, 'TAD'],
    [/\b(intra[- ]?oral|i\.? ?o\.?) scan\b/gi, 'IO scan'],
    [/\b(cephalometric(?: x[- ]?ray| radiograph)?|ceph|cef|sef)\b/gi, 'ceph'],
    [/\b(panoramic(?: x[- ]?ray| radiograph)?|pano)\b/gi, 'pano'],
    [/\b(c\.? ?b\.? ?c\.? ?t\.?|cone beam(?: ct)?)\b/gi, 'CBCT'],
    [/\b(interproximal reduction|i\.? ?p\.? ?r\.?)\b/gi, 'IPR'],
    [/\bt\.? ?m\.? ?j\.?\b/gi, 'TMJ'],
    [/\boral hygiene instructions\b/gi, 'OHI'],
    [/\bwithin normal limits\b/gi, 'WNL'],
    [/\bbroken brackets?\b/gi, 'BB'],
    [/\bself[- ]ligating\b/gi, 'self-ligating'], [/\be[- ]chain\b/gi, 'e-chain'],
    [/\bketac\b/gi, 'Ketac'], [/\btransbond\b/gi, 'Transbond'], [/\bband[- ]?(lok|lock)\b/gi, 'Band-Lok'], [/\bfuji\b/gi, 'Fuji'],
    [/\bphase\s*(1|i|one)\b/gi, 'Ph I'], [/\bphase\s*(2|ii|two)\b/gi, 'Ph II'],
    [/\btreatment plan\b/gi, 'TxP'], [/\btreatment\b/gi, 'tx'],
    [/\bdoctor\s+(?=[A-Z])/gi, 'Dr. '], [/\bdr\.?\s+(?=[A-Za-z])/gi, 'Dr. '], [/\bDr\. ([a-z])/g, (m, c) => 'Dr. ' + c.toUpperCase()],
    [/\bpatient\b/gi, 'pt'], [/\bpatients\b/gi, 'pts'],
    [/\bend[- ]on\b/gi, 'end on'],
    [/\bbite[- ]?(?:turbos?|ramps?)\b/gi, 'BTs'], [/\bbonding\s+(?=BTs\b)/gi, 'bond '],
    [/\bspark\b/gi, 'Spark'], [/\bSpark advanced?\b/gi, 'Spark Advanced'], [/\bb[iy]te[\s-]?s[iy]nc\b/gi, 'BiteSync'], [/\bb\.?t\.?s\b/gi, 'BTs'], [/(?<=\S\s)Plus\b/g, 'plus'],
    [/\b(\d{1,3}),(\d{3})(?=\s*(?:(?:new\s+)?(?:israeli\s+)?she[kq]els?|nis)\b)/gi, '$1$2'], [/\b(?:(?:new\s+)?(?:israeli\s+)?she[kq]els?|nis)\b/gi, 'NIS'], [/\bpanorex\b/gi, 'pano'],
    // classes
    [/\bclass\s*(1|i|one|won)\b/gi, 'Class I'], [/\bclass\s*(2|ii|two|to|too)\b/gi, 'Class II'], [/\bclass\s*(3|iii|three)\b/gi, 'Class III'],
    [/\b(division|div\.?)\s*(1|one)\b/gi, 'div 1'], [/\b(division|div\.?)\s*(2|two|to)\b/gi, 'div 2'],
    // cusp fractions
    [/\bhalf\s+(?:a\s+)?cusp\b/gi, '1/2 cusp'], [/\b(?:a\s+)?quarter\s+cusp\b/gi, '1/4 cusp'], [/\b3\s+quarters?\s+(?:of\s+a\s+)?cusp\b/gi, '3/4 cusp']
  ];

  function normalize(input, custom) {
    let s = ' ' + input + ' ';
    // user replacements first (heard => write)
    for (const [from, to] of custom || []) {
      if (!from) continue;
      s = s.replace(new RegExp('\\b' + escapeRe(from) + '\\b', 'gi'), to);
    }
    // spoken punctuation
    s = s.replace(/\b(new line|next line|newline)\b/gi, '\n')
      .replace(/\b(full stop|period)\b/gi, '.')
      .replace(/\bcomma\b/gi, ',')
      .replace(/\bsemicolon\b/gi, ';')
      .replace(/\b(colon)\b/gi, ':')
      .replace(/\bslash\b/gi, '/')
      .replace(/\b(open paren(?:thesis)?|open bracket)\b/gi, '(')
      .replace(/\b(close paren(?:thesis)?|close bracket)\b/gi, ')')
      .replace(/\b(dash|hyphen)\b/gi, '-')
      .replace(/\bplus\b(?=\s*\d)/gi, '+')
      .replace(/\bnumber\s+(?=\d)/gi, '#');

    // misheard quadrants: "upright to" = upper right 2, "up left", "lower write", "upper lift"
    const TT = '(?=[\\s-]*(?:[1-8]\\b|one|two|to|too|three|four|for|fore|five|six|seven|eight|ate|won|[a-e]\\b|sea|see|ease|central|lateral|canine|cuspid|first|second|third|1st|2nd|3rd|primary|baby|quadrant|side))';
    s = s.replace(new RegExp('\\b(?:up\\s*right|upright|upper\\s+(?:write|rite|wright|righ))\\b' + TT, 'gi'), 'upper right')
      .replace(new RegExp('\\b(?:up\\s*left|upleft|upper\\s+(?:lift|laughed|loft))\\b' + TT, 'gi'), 'upper left')
      .replace(new RegExp('\\b(?:low\\s*right|lower\\s+(?:write|rite|wright|righ))\\b' + TT, 'gi'), 'lower right')
      .replace(new RegExp('\\b(?:low\\s*left|lower\\s+(?:lift|laughed|loft))\\b' + TT, 'gi'), 'lower left');
    // dotted quadrant letters: "L.L. 6" -> "LL 6"
    s = s.replace(/\b([UL])\.\s?([RL])\.?(?=\s*(?:\d|[A-E]\b|one|two|three|four|five|six|seven|eight))/gi, '$1$2');
    // "upper right and left 2" -> "UR2 and UL2"
    s = s.replace(/\b(upper|lower|maxillary|mandibular)\s+right\s+(?:and|&)\s+left\s+([1-8]|[A-E]|one|two|three|four|five|six|seven|eight)\b/gi,
      (m, a, t) => { const n = wordsToDigits(t).toUpperCase(); return archLetter(a) + 'R' + n + ' and ' + archLetter(a) + 'L' + n; });
    // groups of teeth: "upper laterals" -> "upper 2s", "lower first molars" -> "lower 6s"
    const GROUP = [[/(?:central incisors|centrals)/, 1], [/(?:lateral incisors|laterals)/, 2], [/(?:canines|cuspids|eye\s?teeth)/, 3],
      [/(?:1st|first)\s+(?:premolars|bicuspids)/, 4], [/(?:2nd|second)\s+(?:premolars|bicuspids)/, 5], [/(?:1st|first)\s+molars|6\s*year\s+molars/, 6],
      [/(?:2nd|second)\s+molars|12\s*year\s+molars/, 7], [/(?:3rd|third)\s+molars|wisdom\s+teeth/, 8]];
    for (const [re, n] of GROUP) s = s.replace(new RegExp('\\b(upper|lower|maxillary|mandibular)\\s+(?!primary|baby)(?:' + re.source + ')\\b', 'gi'), (m, a) => (archLetter(a) === 'U' ? 'upper ' : 'lower ') + n + 's');
    s = s.replace(/\b(upper|lower)\s+(?:primary|baby)\s+(?:canines|cuspids)\b/gi, (m, a) => archLetter(a) + 'Cs')
      .replace(/\b(upper|lower)\s+(?:primary|baby)\s+(?:1st|first)\s+molars\b/gi, (m, a) => archLetter(a) + 'Ds')
      .replace(/\b(upper|lower)\s+(?:primary|baby)\s+(?:2nd|second)\s+molars\b/gi, (m, a) => archLetter(a) + 'Es');
    // Palmer by tooth name: "upper right lateral incisor" -> UR2 (before number conversion)
    s = s.replace(new RegExp('\\b' + ARCH + '\\s+' + SIDE + '\\s+(' + TOOTH_NAME_ALT + ')\\b', 'gi'),
      (m, a, sd, name) => archLetter(a) + sideLetter(sd) + toothFromName(name));

    s = wordsToDigits(s);
    // plural tooth numbers: "upper fives and threes" -> "upper 5s and 3s"
    const PL = { ones: 1, twos: 2, threes: 3, fours: 4, fives: 5, sixes: 6, sevens: 7, eights: 8 };
    const PLR = '(ones|twos|threes|fours|fives|sixes|sevens|eights)';
    s = s.replace(new RegExp('\\b(upper|lower|U|L)\\s+' + PLR + '\\b', 'gi'), (m, a, w) => a + ' ' + PL[w.toLowerCase()] + 's');
    for (let i = 0; i < 3; i++) s = s.replace(new RegExp('\\b(\\ds)(,?\\s+(?:and|&)?\\s*)' + PLR + '\\b', 'gi'), (m, a, j, w) => a + j + PL[w.toLowerCase()] + 's');
    // primary-tooth letters as heard: "sea/see" = C, "ease" = E, "CNE" = C and E
    s = s.replace(/\bc\s*n\s*e\b/gi, 'C and E').replace(/\bc\s*&\s*e\b/gi, 'C and E');
    // compact forms typed or heard: "ucs" -> UCs, "lds" -> LDs
    s = s.replace(/\b([ul])(cs|ds|es|bs|c's|d's|e's)\b/gi, (m, a, l) => a.toUpperCase() + l[0].toUpperCase() + 's');
    // primary-tooth ranges: "Cs to Es" -> "C-Es" (with or without upper/lower)
    {
      const L1 = { c: 'C', d: 'D', b: 'B' }, L2 = { d: 'D', e: 'E', c: 'C' };
      s = s.replace(/\b(?:(upper|lower)\s+)?(sees|seas|c's|cs|c|dees|d's|ds|bees|b's|bs)\s+(?:to|2|through|thru|-)\s*(dees|d's|ds|ease|e's|es|ees|e|sees|c's|cs)\b/gi, (m, a, x, y) => {
        const fx = L1[x[0].toLowerCase()], fy = L2[y[0].toLowerCase() === 'e' || y.toLowerCase() === 'ease' ? 'e' : y[0].toLowerCase()];
        if (!fx || !fy || fx === fy) return m;
        return (a ? archLetter(a) : '') + fx + '-' + fy + 's';
      });
    }
    // primary teeth said as letters: "upper sees disease" / "upper C's D's and E's" -> "UCs, Ds, and Es"
    s = s.replace(/\b(upper|lower)\s+(?:seas|sees|cees|c's|cs)\s+(?:to|through|thru|-)\s*(?:ease|e's|es|ees)(?=\s|$|[,.])/gi, (m, a) => archLetter(a) + 'C-Es');
    {
      const LT = { sees: 'C', seas: 'C', cees: 'C', "c's": 'C', cs: 'C', dees: 'D', "d's": 'D', ds: 'D', these: 'D', ease: 'E', "e's": 'E', es: 'E', ees: 'E',
        disease: 'DE', diseases: 'DE', deceased: 'DE', seeds: 'CD', "b's": 'B', bees: 'B', bs: 'B' };
      const TOK = "(?:sees|seas|cees|c's|cs|dees|d's|ds|these|ease|e's|es|ees|disease|diseases|deceased|seeds|b's|bees|bs)";
      s = s.replace(new RegExp('\\b(upper|lower|primary|baby)\\s+(' + TOK + '(?:(?:\\s*,\\s*|\\s+)(?:and\\s+|&\\s+)?' + TOK + ')*)\\b', 'gi'), (m, a, seq) => {
        const letters = [];
        seq.toLowerCase().split(/[\s,&]+/).filter(w => w && w !== 'and').forEach(w => (LT[w] || '').split('').forEach(l => { if (!letters.includes(l)) letters.push(l); }));
        if (!letters.length) return m;
        const pre = /^(upper|lower)$/i.test(a) ? archLetter(a) : a + ' ';
        const parts = letters.map(l => l + 's');
        parts[0] = pre + parts[0];
        return parts.length === 1 ? parts[0] : parts.length === 2 ? parts.join(' and ') : parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1];
      });
    }
    s = s.replace(/\b(upper|lower)\s+(?:seas|sees|cees|c's|cs)\b/gi, (m, a) => archLetter(a) + 'Cs')
      .replace(/\b(upper|lower)\s+(?:ease|ees|e's|es|eees)\b/gi, (m, a) => archLetter(a) + 'Es')
      .replace(/\b(upper|lower)\s+(?:dees|d's|ds)\b/gi, (m, a) => archLetter(a) + 'Ds');
    s = s.replace(/(?<!\b(?:with|at|more|less)\s)\b(?:ease|e's|ees)\b/gi, 'Es').replace(/\b(?:c's|seas)\b/gi, 'Cs')
      .replace(/\b(Cs|Ds|Es|C-Es)\s+(?:and|&)\s+(?:sees|cs)\b/g, '$1 and Cs');

    // Palmer by number/letter: "upper right 2", "U R 2", "lower left E"
    s = s.replace(new RegExp('\\b(upper|lower|maxillary|mandibular|u|l)[\\s-]*(right|left|r|l)(?:\\u0027?s)?[\\s-]*(?:(?:number|#)\\s*)?([1-8]|[a-e]|to|too|for|fore|ate|won|sea|see|cee|ease|ee|eee|dee|bee)\\b(?![\\w/])', 'gi'),
      (m, a, sd, t) => archLetter(a) + sideLetter(sd) + (MISHEARD_TOOTH[t.toLowerCase()] || t.toUpperCase()));
    // "URC and E" -> "URC/E"
    s = s.replace(/\b([UL][RL])([A-E])\s*(?:and|&|n)\s*([A-Eb-e])\b(?![\w'])/g, (m, q, a, b) => q + a + '/' + b.toUpperCase());
    // common mishearings of the spoken letters
    s = s.replace(/\byou\s*are\s*([1-8])\b/gi, 'UR$1').replace(/\byou\s*(?:l|el|ell)\s*([1-8])\b/gi, 'UL$1')
      .replace(/\bel+\s*(?:are|r)\s*([1-8])\b/gi, 'LR$1').replace(/\bel+\s*el+\s*([1-8])\b/gi, 'LL$1');
    // Ensure palmer tokens are upper case (e.g. typed "ur2")
    s = s.replace(/\b([ul])([rl])([1-8a-e])\b/gi, (m, a, b, c) => (a + b + c).toUpperCase());

    // Arch ranges: "upper and lower 6 to 6" -> "U and L 6-6", "upper 6 to 6" -> "U6-6"
    s = s.replace(/\b(?:upper|u)\s*(?:and|&)\s*(?:lower|l)\s*([1-8])\s*(?:to|through|thru|-)\s*([1-8])\b/gi, 'U/L $1-$2');
    s = s.replace(/(?<!\band\s|\/)\b(upper|lower|u|l)\s*([1-8])\s*(?:to|through|thru|-)\s*([1-8])\b/gi, (m, a, x, y) => archLetter(a) + x + '-' + y);

    // Wires
    s = s.replace(/\bpoint\s*(?=\d)/gi, '.');
    s = s.replace(/(^|[^\d.\w])\.?\s*0\s+(\d)\s+(\d)\b/g, (m, p, a, b) => p + '.0' + a + b);    // ". 0 1 6" / "0 1 6"
    s = s.replace(/(^|[^\d.\w])\.?0\s*(1[0-9]|2[0-9])\b(?!\s*(?:%|mm|percent|weeks?|months?))/g, (m, p, a) => p + '.0' + a); // "0 16" / "016"
    const W = '\\.?0?(1[2-9]|2[0-8])';
    s = s.replace(new RegExp('(^|[^\\d.\\w])' + W + '\\s*(?:by|x|×|\\*|times)\\s*' + W + '\\b', 'gi'),
      (m, p, a, b) => p + '.0' + a + 'x.0' + b);
    s = s.replace(/(^|[^\d.\w])(16|17|18|19|21)(16|22|25|28)\b/g, (m, p, a, b) => p + '.0' + a + 'x.0' + b); // "1622"
    for (const [re, rep] of TERM_RULES) s = s.replace(re, rep);
    // round wire size before material: "14 NiTi" -> ".014 NiTi"
    s = s.replace(/(^|[^\d.\w/])(12|14|16|18|20)\s+(?=(?:HA |Cu)?NiTi\b|CuNiTi\b|SS\b|TMA\b|wire\b|braided\b|RC\b)/g, (m, p, a) => p + '.0' + a + ' ');
    // material before size: "NiTi 14" -> ".014 NiTi"
    s = s.replace(/\b((?:HA )?NiTi|CuNiTi|SS|TMA)\s+(12|14|16|18|20)\b(?!\s*(?:x|by))/g, '.0$2 $1');

    // Elastic sizes & forces
    s = s.replace(/\b(?:a\s+)?quarter(?:[- ]inch|\s+in\b)/gi, '1/4"')
      .replace(/\b(\d)\s*(?:\/\s*)?(?:16ths?|sixteenths?)\b(?:\s*(?:of an\s+)?(?:inch|in\b))?/gi, '$1/16"')
      .replace(/\b(?:an|a)\s+eighth\b(?:\s*(?:of an\s+)?inch)?/gi, '1/8"')
      .replace(/\b(\d)\s*(?:8ths?|eighths?)\b(?:\s*(?:of an\s+)?inch)?/gi, '$1/8"')
      .replace(/\b(\d{1,2}\/\d{1,2})\s*(?:inch(?:es)?|in\b|")/gi, '$1"')
      .replace(/""/g, '"');
    s = s.replace(/\b(\d+)\s+and\s+(?:a\s+)?half\s+(?:ounces?|oz)\b/gi, '$1.5 oz')
      .replace(/\b(\d+(?:\.\d+)?)\s*(?:ounces?|oz)\b\.?/gi, '$1 oz');

    // Measurements & time
    s = s.replace(/\bhalf\s+(?:a\s+)?(?:millimeters?|millimetres?|mm)\b/gi, '0.5mm')
      .replace(/(\d+(?:\.\d+)?|\.\d+)\s*(?:millimeters?|millimetres?|mm|mils?)\b/gi, (m, n) => (n[0] === '.' ? '0' + n : n) + 'mm')
      .replace(/(\d+(?:\.\d+)?)\s*(?:percent|per cent)\b/gi, '$1%')
      .replace(/\b(\d+(?:\.\d+)?)\s*weeks?\b/gi, (m, n) => n + (n === '1' ? ' wk' : ' wks'))
      .replace(/\b(\d+(?:\.\d+)?)\s*months?\b(?!\s+recall)/gi, (m, n) => n + ' mo')
      .replace(/\b(\d+(?:\.\d+)?)\s*years?\b/gi, (m, n) => n + (n === '1' ? ' yr' : ' yrs'));

    // Bare tooth ranges "3 to 3" -> "3-3" (after units so "2 to 3 wks" -> "2-3 wks")
    s = s.replace(/\b([1-8])\s+(?:to|through|thru)\s+([1-8])\b/gi, '$1-$2');

    // tidy
    s = s.replace(/[ \t]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\s+([,;:)%]|\.(?!\d))/g, '$1')
      .replace(/\(\s+/g, '(')
      .replace(/([.,;:])(?=[A-Za-z])/g, '$1 ')
      .trim();
    return s;
  }

  const allPrimary = t => t.replace(/\b(all|[UL])\s?Cs,?\s+(?:and\s+)?Ds,?\s+(?:and\s+)?Es\b/gi, (m, a) => (/^all$/i.test(a) ? 'all ' : a) + 'C-Es');
  // a plain list of teeth ("URC/E ULC and LEs") gets commas; a sentence is left alone
  function teethList(r) {
    r = allPrimary(r);
    if (r.replace(/\b(?:[UL][RL]?[A-E1-8](?:\/[A-E])?s?|[UL]?C-Es|[UL]D-Es|and)\b|[,\s]/g, '')) return r.replace(/\b((?:[UL][RL][A-E1-8](?:\/[A-E])?|[UL][A-E1-8]s|[UL][CD]-Es|Es))\s+(?=(?:[UL][RL][A-E1-8]|[UL][A-E1-8]s|[UL][CD]-Es)\b)/g, '$1, ');
    return r.replace(/,?\s+(?:and\s+)?(?=(?:[UL][RL][A-E1-8]|[UL][A-E]s|[UL][CD]-Es)\b)/g, ', ');
  }

  /* field-specific cleanup after normalizing, e.g. "skeletal class one" -> "I" */
  function postField(field, text) {
    if (field && field.key === 'dentition') {
      const m = text.match(/^(early mixed|late mixed|mixed|permanent|primary|adult)(?:\s+dentition)?\b[\s,:;-]*(?:(?:primary teeth|primaries)\b\s*(?:are|is|:)?[\s,:]*(?=\S))?(.*)$/i);
      if (m) text = m[1].charAt(0).toUpperCase() + m[1].slice(1).toLowerCase() + (m[2] ? (m[2].startsWith('(') ? ' ' + m[2] : ' (' + m[2].replace(/[,;.]\s*$/, '') + ')') : '');
    }
    if (field && field.key === 'impacted') text = text.replace(/^(?:possibl[ey]|possibility\s+of)\b/i, 'Poss');
    if (field && field.key === 'dentition') text = text.replace(/\(([^()]*)\)$/, (m, r) => '(' + teethList(r) + ')');
    if (field && field.roman) text = text.replace(/^(?:class\s+)?(?:to|too|won|tree|free)\b/i, m => /won$/i.test(m) ? '1' : /ree$/i.test(m) ? '3' : '2');
    if (field && field.roman) text = text.replace(/^((?:slight(?:ly)?|end[- ]on|(?:full|half)\s+step)\s+)(?:Class\s+)?([123])\b/i, (m, p, n) => p + 'Class ' + ['I', 'II', 'III'][n - 1]);
    if (field && field.roman) text = text.replace(/^(?:Class\s+)?([123])\b/i, (m, n) => ['I', 'II', 'III'][n - 1]);
    if (field && field.roman) text = text.replace(/^Class\s+(I{1,3})\b/, '$1');
    if (field && field.key === 'div') text = text.replace(/^(normal|normo|average|WNL)\b/i, 'Normodivergent').replace(/^(hyper|high angle)\b/i, 'Hyperdivergent').replace(/^(hypo|low angle)\b/i, 'Hypodivergent');
    return text;
  }

  function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

  function parseCustom(text) {
    return (text || '').split(/\n/).map(l => l.split(/=>|→/)).filter(p => p.length === 2)
      .map(([a, b]) => [a.trim(), b.trim()]).filter(p => p[0]);
  }

  /* ------------------------------------------------------------------ */
  /* SEGMENT ROUTER (field switching + voice commands)                    */
  /* ------------------------------------------------------------------ */
  function compileTemplate(tpl) {
    const list = [];
    tpl.fields.forEach((f, idx) => (f.aliases || []).forEach(a => {
      const o = typeof a === 'string' ? { say: a } : a;
      list.push({ alias: o.say.toLowerCase(), put: o.put, fill: o.fill, mid: o.mid, field: f, idx });
    }));
    list.order = tpl.fields.map(f => f.key);
    list.sort((x, y) => y.alias.length - x.alias.length);
    list.forEach(e => {
      const guard = e.field.guard ? '(?![\\s-]+(?:right|left|and|&)\\b)' : '';
      const body = escapeRe(e.alias).replace(/ /g, '[\\s-]+');
      const phraseGuard = e.alias === 'other' ? '(?!\\s+(?:possib|option|choice|treatment|than|side|teeth|tooth|plan))' : '';
      const verbGuard = !e.alias.includes(' ') ? '(?!\\s+(?:has|have|had|improved|got|seems|seemed|gets)\\b)' : '';
      const midGuard = e.field.guard ? '(?![\\s-]+(?:[1-8]|one|two|three|four|five|six|seven|eight)\\s*(?:to|through|thru|-)\\s*(?:[1-8]|one|two|three|four|five|six|seven|eight)\\b)' : '';
      e.body = new RegExp('^' + body + '\\b', 'i');
      e.start = new RegExp('^' + body + '\\b' + phraseGuard + guard + midGuard + '[\\s,:.\\-]*(?:(?:is|are|was|were|colon)\\b[\\s,:]*)?', 'i');
      const blockers = (e.alias.includes(' ') || e.mid ? [] : CONTENT_BEFORE).concat(e.field.guard ? ['and', '&'] : []);
      const before = blockers.length ? '(?<!\\b(?:' + blockers.join('|') + ')\\s)' : '';
      e.any = new RegExp('(^|[\\s,.;])' + before + body + '\\b' + guard + midGuard + verbGuard, 'i');
      e.multi = !!e.mid || (e.alias.length >= 3 && !MID_SKIP.includes(e.alias)); // eligible for mid-sentence detection
      if (e.mid && /^o\.? ?h\.?$/.test(e.alias)) { // "OH" but not "oh one four" (a wire size)
        const ng = '(?!\\s*(?:\\d|zero|one|two|three|four|five|six|seven|eight|nine|o\\b|oh\\b))';
        e.start = new RegExp(e.start.source.replace(/^\^([^\[(]*?\\b)/, '^$1' + ng), 'i');
        e.any = new RegExp(e.any.source + ng, 'i');
      }
      e.anywhere = e.multi && !e.mid && !e.field.guard && (e.alias.includes(' ') || ANY_SINGLE.includes(e.alias));
    });
    return list;
  }

  // too generic to trigger a field jump in the middle of a sentence
  const MID_SKIP = ['habit', 'habits', 'extract', 'extraction', 'extractions', 'referral', 'referrals', 'c c', 't x', 'b b', 'see', 'plan', 'curve', 'angle', 'vertical', 'joints', 'other', 'note', 'notes', 'comments', 'broken', 'appliance',
    'cement', 'remove', 'removal', 'delivery', 'deliver', 'reviewed', 'instructed', 'hygiene', 'material', 'retention', 'airway'];
  const MID_WINDOW = 6; // generic one-word names: mid-sentence, only jump forward up to this many fields
  // distinctive one-word names that may jump to their field from anywhere, in any order
  const ANY_SINGLE = ['sleep', 'overbite', 'overjet', 'overjets', 'crossbite', 'crossbites', 'transverse', 'divergence', 'dentition',
    'tmj', 'ldv', 'txp', 'dentist', 'skeletal', 'elastics', 'repositioned', 'reposition', 'separators', 'retainers'];
  // a field name right after one of these words is part of the sentence, not a field jump ("posterior crossbite", "big overjet")
  const CONTENT_BEFORE = ['posterior', 'anterior', 'lateral', 'unilateral', 'bilateral', 'buccal', 'lingual', 'scissor', 'single',
    'correct', 'correcting', 'corrected', 'fix', 'fixing', 'reduce', 'reducing', 'expand', 'the', 'a', 'an', 'of', 'for', 'to',
    'with', 'my', 'your', 'our', 'his', 'her', 'their', 'deep', 'big', 'large', 'small', 'increased', 'decreased', 'reduced',
    'excess', 'excessive', 'mild', 'mod', 'moderate', 'severe', 'mixed', 'permanent', 'primary', 'early', 'late', 'at', 'on', 'by',
    'until', 'before', 'after', 'during', 'about', 'discussed', 'discuss', 'his', 'new', 'old', 'previous', 'family',
    'different', 'same', 'other', 'another', 'general', 'regular', 'pediatric', 'any', 'see', 'saw', 'sees'];

  const CMD = {
    next: /^(?:next field|next|skip(?: field)?)\b(?!\s*(?:visit|appointment|steps?|line))[\s,.]*/i,
    prev: /^(?:previous field|previous|go back|back)\b[\s,.]*/i,
    undo: /^(?:scratch that|delete that|undo(?: that)?|strike that)\b[\s,.]*/i,
    clear: /^(?:clear (?:field|that|this))\b[\s,.]*/i,
    stop: /^(?:stop (?:listening|dictation|dictating)|pause dictation)\b[\s,.]*/i,
    goto: /^(?:go to|jump to|field)\s+/i,
    copy: /^(?:copy note|copy the note)\b[\s,.]*/i,
    insert: /^(?:insert note|insert the note|paste note)\b[\s,.]*/i
  };

  function lev(a, b) {
    const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const cur = [i];
      for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
    return prev[n];
  }
  /* A field name that Chrome slightly misheard at the start of a phrase ("chief complained", "overbites") */
  function fuzzyStart(text, compiled) {
    const words = text.trim().split(/\s+/);
    let best = null;
    for (const e of compiled) {
      if (e.put || e.fill || e.field.guard || e.mid) continue;
      const n = e.alias.split(' ').length, len = e.alias.length;
      if ((n === 1 && len < 7) || (n > 1 && len < 8) || words.length < n) continue;
      if (!/^[a-z]/i.test(words[0]) || words[0][0].toLowerCase() !== e.alias[0]) continue;
      if (words.slice(0, n).some(w => /\d/.test(w))) continue;
      const cand = words.slice(0, n).join(' ').toLowerCase().replace(/[^a-z' ]/g, '').trim();
      const tol = n === 1 ? (len >= 10 ? 2 : 1) : Math.floor(len * 0.2);
      if (n > 1 && words[0].toLowerCase() !== e.alias.split(' ')[0]) continue;
      const d = lev(cand, e.alias);
      if (d <= tol && (!best || d < best.d || (d === best.d && n > best.n))) best = { e, d, n };
    }
    if (!best) return null;
    const m = text.match(new RegExp('^\\s*(?:\\S+\\s+){' + (best.n - 1) + '}\\S+'));
    return { e: best.e, len: m[0].length };
  }

  /* EXAM START — a consult recording often begins during the jaw/tongue exam ("open, close, tongue out").
     Nothing is written until one of these is heard. Returns the phrase from that point on, or null. */
  const START_KEYS = ['cc', 'ldv', 'skel'];
  const START_RE = /\b(?:(?:chief|cheif|cheap)(?:'s)?\s+(?:complain\w*|compliant|concerns?)|she\s+complained|last\s+dental\s+visit|skeletal)\b/i;
  const needsStart = tpl => START_KEYS.every(k => tpl.fields.some(f => f.key === k));
  function findStart(raw, custom, prevRaw) {
    const tail = String(prevRaw || '').trim().split(/\s+/).slice(-2).join(' '); // "chief" | "complaint crowding"
    for (const t of [raw, preFix(raw, custom), (tail + ' ' + raw).trim()]) {
      const m = START_RE.exec(t);
      if (m) return t.slice(m.index);
    }
    return null;
  }

  /* Pure router: returns list of actions so it can be unit-tested */
  function routeSegment(raw, compiled, opts) {
    const actions = [];
    let text = preFix(raw, opts && opts.custom).replace(/^\s*(?:um+|uh+|so|okay|ok)[\s,]+/i, '').trim();
    // mid-segment "scratch that": discard what came before it in this segment
    const sIdx = text.search(/\b(?:scratch that|strike that)\b/i);
    if (sIdx > 0) text = text.slice(sIdx).replace(/^(?:scratch that|strike that)[\s,.]*/i, '').trim();
    let guardLoop = 0, lead = '';
    const order = compiled.order || [];
    let cur = Math.max(0, order.indexOf(opts && opts.activeKey));
    // right after a field name, another field name is content ("chief complaint crossbite")
    let afterLabel = !!(opts && opts.justLabeled && opts.activeKey === 'cc');
    const toField = e => {
      if (lead) { actions.push({ type: 'text', text: lead.trim() }); lead = ''; }
      actions.push({ type: 'field', key: e.field.key, fill: e.fill }); cur = e.idx;
      if (e.put) { actions.push({ type: 'text', text: e.put }); afterLabel = false; } else afterLabel = true;
    };
    while (text && guardLoop++ < 300) {
      text = text.replace(/^[\s,.;:]+/, '');
      if (!text) break;
      let m;
      if ((m = text.match(CMD.undo))) { actions.push({ type: 'undo' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.clear))) { actions.push({ type: 'clear' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.stop))) { actions.push({ type: 'stop' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.copy))) { actions.push({ type: 'copy' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.insert))) { actions.push({ type: 'insert' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.next))) { actions.push({ type: 'next' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.prev))) { actions.push({ type: 'prev' }); text = text.slice(m[0].length); continue; }
      if ((m = text.match(CMD.goto))) text = text.slice(m[0].length);
      let hit = compiled.find(e => e.start.test(text));
      if (!hit) {
        const fz = fuzzyStart(text, compiled);
        if (fz) {
          if (afterLabel) { actions.push({ type: 'text', text: text.slice(0, fz.len) }); text = text.slice(fz.len); afterLabel = false; continue; }
          toField(fz.e);
          text = text.slice(fz.len).replace(/^[\s,:.\-]*(?:(?:is|are|was|were|colon)\b[\s,:]*)?/i, '');
          continue;
        }
      }
      if (hit && afterLabel && !hit.put && !hit.fill && !(START_KEYS.includes(hit.field.key) && START_RE.test(hit.alias))) {
        // the field name is content: keep it with the words after it ("impacted UL3", not "impacted, UL3")
        const word = text.match(hit.body)[0];
        const restAfter = text.slice(word.length);
        const nextIsName = compiled.some(e => e.start.test(restAfter.replace(/^[\s,.;:]+/, '')));
        if (!nextIsName && /^\s+\S/.test(restAfter)) { lead = word + ' '; text = restAfter; afterLabel = false; continue; }
        actions.push({ type: 'text', text: word });
        text = restAfter; afterLabel = false;
        continue;
      }
      if (hit) {
        const mm = text.match(hit.start);
        toField(hit);
        text = text.slice(mm[0].length);
        continue;
      }
      if (opts && opts.midSentence) {
        let best = null;
        for (const e of compiled) {
          if (!e.multi || e.idx === cur) continue;
          if (!e.anywhere && (e.idx < cur || e.idx > cur + MID_WINDOW)) continue;
          const mm = e.any.exec(text);
          if (mm && mm.index > 0 && (!best || mm.index < best.idx)) best = { idx: mm.index + mm[1].length, e };
        }
        if (best) {
          actions.push({ type: 'text', text: (lead + text.slice(0, best.idx)).trim() }); afterLabel = false; lead = '';
          text = text.slice(best.idx);
          continue;
        }
      }
      actions.push({ type: 'text', text: (lead + text).trim() }); lead = '';
      break;
    }
    if (lead) actions.push({ type: 'text', text: lead.trim() });
    return actions.filter(a => a.type !== 'text' || a.text);
  }

  /* ------------------------------------------------------------------ */
  /* MISHEARD PHRASES — fixed on the raw words before field detection    */
  /* ------------------------------------------------------------------ */
  const PRE_FIX = [
    // v1.26 (first real transcript)
    [/\bskeletal\s+complain(?:ts?|ed|ing)?\b/gi, 'chief complaint'],
    [/\bit'?s\s+(?:got\s+)?(?:all|a|it\s+all)\s+class\b/gi, 'skeletal class'],
    [/\bnow\s+(?:I'?m\s+)?(?:a\s+)?(?:excella|maxilla|exilla|axilla)\b/gi, 'narrow maxilla'],
    [/\b(?:and|an|in|end)\s+(?:I'?m|am)\s+(?=(?:class|cl\.?)\s)/gi, 'end on '],
    [/\b(?:kenan|keenan|kanan|k9)\s+(?=class\b)/gi, 'canine '],
    // a false start: "moderate over- mild overbite"
    [/\b(?:normal|mild|moderate|motor|severe|deep)\s+over\s+(?=(?:normal|mild|moderate|motor|severe|deep|insufficient)\s+over\s?(?:bite|jet)\b)/gi, ''],
    // any m-word heard before crowding/spacing: "menthibular", "Master"
    [/\b(m[aeiu]\w+)(?=\s+(?:crowding|spacing)\b)/gi, m => /^(?:mild(?:ly)?|minor|minimal|maxillary|mandibular|mesial|mixed|molar|midline)$/i.test(m) ? m : /^m\w*[nv]\w*[bd]/i.test(m) ? 'mandibular' : /^ma[xsgc]/i.test(m) ? 'maxillary' : m],
    [/\bmakes\s+(?:your|you're|the|a|my)\s+mid\s*-?\s*(?:lands?|lines?)\b/gi, 'maxillary midline'],
    [/\b((?:maxillary|upper)\s+mid\s*-?\s*(?:land|line)\s+(?:is\s+)?(?:on|off\b[^,.;]*?))\s+(?:(?:and|at|by|my|the|a|that)\s+)+mid\s*-?\s*(?:land|line)(?=\s+(?:is\s+)?(?:on|off)\b)/gi, '$1 mandibular midline'],
    [/\bcurry\s+recipe\b|^\s*goldfish\s*$/gi, 'curve of spee'],
    [/\bstate\s+(?=normal\b)/gi, 'sleep '],
    [/^\s*(?:by\s+)?the\s+numbers\s*$/gi, ''],
    [/\b(?:when\s+you|one\s+year|1\s+year|twelve\s+months?)\s+recall\b/gi, '12 month recall'],
    // v1.19 (from three real consult notes)
    [/\bmile\s+(?:the\s+)?(?=max|mand|over|crowd|spac)/gi, 'mild '],
    [/\bmax(?:i|\s+are)\s+(?=crowd|spac|moderate|mild|severe|midline)/gi, 'maxillary '],
    [/\bmax(?:i|\s+are)\s*$/gi, 'maxillary'],
    [/\b(?:motor|mod\s+or)\s+(?=over|max|mand|crowd|spac|upper|lower)/gi, 'moderate '],
    [/\bcrowd\s+in\s+it\b/gi, 'crowding'],
    [/\bvendibular\b/gi, 'mandibular'], [/\benduro\s+(?=crowd|spac)/gi, 'mandibular '],
    [/\bnaramaxilla\b/gi, 'narrow maxilla'],
    [/\bmakes\s+(?:everything(?=\s+is\s+(?:on|off)\b)|it\s+midline\b)/gi, 'maxillary midline'],
    [/\bmy\s+(?:bedroom\s+line|favou?rite\s+midline)\b|\b(?:by\s+the\s+)?riverland(?=\s+(?:is\s+)?(?:on|off)\b)/gi, 'mandibular midline'],
    [/\bto\s+midline(?=\s+is\b.*\bmandibular\s+midline\b)/gi, 'maxillary midline'],
    [/\bcursed\s+(?=is\s+(?:normal|flat|deep|mild|moderate|severe|reverse))/gi, 'curve of spee '],
    [/\b(?:horizon|elijah)\s+(?=is\s+(?:good|great|excellent|fair|poor|bad|ok|okay)\b)/gi, 'oral hygiene '],
    [/\b(?:but|no)\s+impact\s+(?:of|the)\s+teeth\b/gi, 'no impacted teeth'],
    [/\bimpact\s+(?:of|the)\s+teeth\b/gi, 'impacted teeth'],
    [/\bno\s+missing\s+(?:teeth\s+)?(?:or|and|nor)\s+(?:no\s+)?impacted\s+teeth\b/gi, 'no missing teeth, no impacted teeth'],
    [/\b(?:has\s+)?(?:an?\s+)?history\s+of\s+(?:red\s+)?TMJ\s+(?=clicking|clinton|popping|pain)/gi, 'TMJ: history of '],
    [/\ball\s+the\s+ectopic\b/gi, 'although ectopic'], [/\bup\s+around\s+(?=(?:[1-8]|one|two|three|four|five|six|seven|eight)\b)/gi, 'upper right '],
    [/\b(right|left)\s+d\s?n\s?a\b/gi, '$1 D and E'], [/\bengland\s+(?=(?:class|end[\s-]on|half|full|one|two|three|[123])\b)/gi, 'angle class '],
    [/\bhalf[\s-]+stop\b/gi, 'half step'], [/\bcanine(\s+class)?\s+it'?s\s+like\b/gi, 'canine$1 slight'],
    [/\bclinton\b(?=\s+(?:and|or)\s+(?:pain|popping))/gi, 'clicking'],
    [/\bfor\s+sleep\s+(?=has|have|had|is|he|she|there|normal|no\b)/gi, 'sleep: '],
    [/\bimagine\s+(?=history\s+of\b)/gi, ''],
    [/\btrim\s+kind\s+of\s+(?=comprehensive|limited|phase)/gi, 'treatment '],
    [/\bmake\s+sure\s+it\s+would\s+be\s+to\b/gi, 'next visit'], [/\bnext\s+visit\s+(?:would|will)\s+be(?:\s+to)?\b/gi, 'next visit'],
    [/\btreatment\s+(plan\s+)?(?:would|will)\s+be\s+(?:an?\s+)?/gi, 'treatment $1'],
    [/^\s*plan\s+(?:would|will)\s+be\s+/gi, 'treatment plan '],
    [/\bgingular\b/gi, 'gingival'],
    // "Spark 20, nine to twelve months" heard as "Spark 20 not 12 months" (Spark 20 is the product)
    [/\bspark\s+(10|20|35|ten|twenty|thirty[\s-]five)\s+not\s+(?:12|twelve)\s+months?\b/gi, 'spark $1 9 to 12 months'],
    // a different class on each side: "left side class 1, right side class 2"
    [/\b((?:angle|molar|canine)(?:\s+class)?)\s+(?:is\s+)?(?:on\s+)?(?:the\s+)?(left|right)\s+side\s+(?:is\s+)?((?:slight(?:ly)?\s+|end[\s-]on\s+|(?:full|half)[\s-]+step\s+)?)(?:class\s+)?([123]|one|two|three|I{1,3})\s*,?\s+(?:and\s+)?(?:on\s+)?(?:the\s+)?(left|right)\s+side\s+(?:is\s+)?((?:slight(?:ly)?\s+|end[\s-]on\s+|(?:full|half)[\s-]+step\s+)?)(?:class\s+)?([123]|one|two|three|I{1,3})\b/gi,
      '$1 $3class $4 on the $2 $6class $7 on the $5'],
    // "angle class left side slight class 3" -> class first, then the side
    [/\b((?:angle|molar|canine)(?:\s+class)?)\s+(?:is\s+)?(?:on\s+)?(?:the\s+)?(left|right)\s+side\s+(?:is\s+)?((?:slight(?:ly)?\s+|end[\s-]on\s+|(?:full|half)[\s-]+step\s+)?(?:class\s+)?(?:[123]|one|two|three|I{1,3})\b)(?!\s*,?\s*(?:and\s+)?(?:on\s+)?(?:the\s+)?(?:left|right|both))/gi, '$1 $3 on the $2 side'],
    // "Spark 9 to 12 months": a range right after the treatment is the Time
    [/\b(spark(?:\s+(?:10|20|35|ten|twenty|thirty[\s-]five))?|aligners|braces|comprehensive(?:\s+treatment)?)\s+(?=(?:\d+|six|nine|twelve|eighteen|twenty(?:[\s-]four)?|thirty(?:[\s-]six)?)\s*(?:to|-)\s*(?:\d+|six|nine|twelve|eighteen|twenty(?:[\s-]four)?|thirty(?:[\s-]six)?)\s+months?\b)/gi, '$1 about '],
    [/\b(?:XL|excel|exo)\s+over\s+meaning\b/gi, 'exo of remaining'], [/\b(?:XL|excel)\s+of\b/gi, 'exo of'],
    // "exo" is said (and written) on purpose instead of "extraction": never expand it
    [/\b(?:XL|excel|x\.?\s?o\.?|ex\s+oh?)\s+(?=(?:of|remaining|(?:upper|lower)\s+(?:right|left|[1-8]|four|five)|(?:the\s+)?(?:primary|baby)\s+(?:teeth|tooth))\b)/gi, 'exo '],
    [/\b(upper|lower)\s+(right|left)\s+sex\b/gi, '$1 $2 six'], [/\ball\s+right\s+sex\b/gi, 'lower right six'], [/\bwith\s+with\b/gi, 'with'],
    [/\bor\s+for\s+all\s+for\b/gi, 'referral for'],
    // field names Chrome mishears
    [/\bover\s+(?:jet|jets|jeff|chef|check|yet|jed|jett|get)\b/gi, 'overjet'],
    [/\bmid\s*-?\s*lands?\b|\bmid\s+lines?\b|\bmidland\b/gi, m => /s$/i.test(m) ? 'midlines' : 'midline'],
    [/\b(?:a\s+)?(?:cruise|curb|curve|curves|curl|cur|crib)\s+(?:of\s+)?(?:space|spee|spey|spay|speed|spy|spree|spea|bee|sea|see|c)\b/gi, 'curve of spee'],
    [/\bchristmas\b(?=\s+(?:is\s+)?(?:deep|flat|normal|mild|moderate|increased|reverse|slight))/gi, 'curve of spee'],
    [/\b(?:lasted|last|lost)\s+(?:the|time to|time|tenant|dental|dentist|dennis)\s+visits?\b/gi, 'last dental visit'],
    [/\b(?:less|last|lest|lasted|lost|lesson)\s+(?:than|then|in|of|and|on)?\s*(?:the|a|that)\s+visit\b/gi, 'last dental visit'],
    [/\blast\s+visit\s+to\s+the\s+dentist\b|\blast\s+time\s+(?:at|to)\s+the\s+dentist\b|\blast\s+dentist\s+visit\b/gi, 'last dental visit'],
    [/\b(?:or|oral|or a|our)\s+(?:hydrogen|hygiene|hi\s?jean|hygene|high\s?jean|hygienic)\b/gi, 'oral hygiene'],
    [/\bno\s+teenage\b/gi, 'no TMJ'], [/\bteenage(?=\s+(?:issues?|problems?|pain|clicking|popping|symptoms?|is|was|normal)\b)/gi, 'TMJ'],
    [/\b(?:I'?m actually|max\s?way|max a lary|maxi\s?larry|maxillae|maximally)\b(?=\s+(?:spacing|crowding|arch|normal|mild|slight|moderate|severe|is|has|midline))/gi, 'maxillary'],
    [/\bmaxway\b/gi, 'maxillary'],
    [/\b(?:mandible\s+(?:are|ur|err)|man\s?dibula|man\s?dibbler)\b/gi, 'mandibular'],
    [/\bpermanent\s*-?\s*(?:ation|dentation|edition|addition|definition)\b|\bpermanentation\b|\bpermanent dentations?\b/gi, 'permanent dentition'],
    [/\bmixed\s+(?:dentation|edition|addition|definition)\b/gi, 'mixed dentition'],
    [/\bprimary\s+(?:dentation|edition|addition)\b/gi, 'primary dentition'],
    [/\bnormal(?:ly)?[\s-]*divergen(?:t|ce)\b(?!\s+(?:is|was|normal))|\bnormo[\s-]*divergent\b/gi, 'normodivergent'],
    [/\bhyper[\s-]*divergent\b/gi, 'hyperdivergent'], [/\bhypo[\s-]*divergent\b/gi, 'hypodivergent'],
    [/\b(upper|lower|maxillary|mandibular)\s+(?:mid\s*-?\s*lines?|midland|mid\s+land|middle\s+line|mid\s+lane)\b/gi, '$1 midline'],
    [/\bmidline\s*'s\b/gi, 'midline is'],
    [/\bo\.\s?h\.?(?=\s|$|,)/gi, 'OH'],
    // newer mishearings
    [/\b(?:and|in|an|end|n)\s+on\s+(?=(?:class|cl\.?)\s)/gi, 'end on '],
    [/\b(?:crust|crossed|cross|crust\s+)\s*bites\b/gi, 'crossbites'], [/\b(?:crust|crossed)\s*bite\b/gi, 'crossbite'],
    [/\bmatching\s+(?:midlines?|mid\s*lands?|midland)\b/gi, 'midlines are on'],
    [/\b(?:midlines?|mid\s*lands?)\s+(?:are\s+)?match(?:ing)?\b/gi, 'midlines are on'],
    [/\bautomotive\b/gi, 'curve of spee'],
    [/\b(?:crossed|cross|crust)\s+(?:by|buy|bye|body|bodies|bites?|bike|bikes)\b|\bcross\s?body\b/gi, m => /(?:s|bodies|bikes)$/i.test(m) ? 'crossbites' : 'crossbite'],
    [/\b(?:currency|curvy|curve\s+(?:see|c|speed|spy))\b(?=\s+(?:is|was|normal|flat|deep|mild|moderate|severe|increased|reverse|slight))/gi, 'curve of spee'],
    [/\b(maxillary|mandibular|upper|lower)\s+crowd\b/gi, '$1 crowding'],
    // (value-before-name rules are added below: see SWAP_RULES)
    [/\b(?:or|oral|our)\s+hygienist\b/gi, 'oral hygiene is'],
    [/\b(oral hygiene(?:\s+is)?)\s+guide\b/gi, '$1 good'],
    [/\bsafe\s+(?=(?:has|is|was|have)\s+(?:improved|better|worse|good|fine)|improved\b)/gi, 'sleep '],
    [/\bwith\s+consider\b/gi, "we'll consider"],
    [/\b(no|a|the|take|took|taking|any)\s+(?:step|steph|stef|steps)\b(?=\s+(?:was|taken|so|yet|today|done)|\s*$|[,.])/gi, '$1 ceph'],
    [/\b(?:l\s?h\s?a|lha|lla)\b/gi, 'LLHA'],
    [/\bband\s+(?:and|n|&|snf|abd|amd)\s+loop\b/gi, 'band and loop'],
    // records & findings
    [/\b(take|took|taking|have|no|the|a|any)\s+(?:self|chef|sef|cef|seth)\b/gi, '$1 ceph'],
    [/\b(on|in|the)\s+panel\b/gi, '$1 pano'],
    [/\b(?:android\s+services?|and\s?roid\s+services?|antral\s+pseudo[\s-]*cysts?|and\s+trial\s+pseudo[\s-]*cysts?|antral\s+pseudocysts?)\b/gi, 'antral pseudocyst'],
    [/\bradio\s+opacit(y|ies)\b/gi, 'radiopacit$1'], [/\bradio\s+lucenc(y|ies)\b/gi, 'radiolucenc$1'],
    [/\boral(?:\s+and)?\s+(?:the\s+)?(?:more\s+action|max(?:illo)?\s*-?\s*facial|maxillofacial|max\s+fax|maxi\s+facial)(?:\s+surgery)?\b/gi, 'oral and maxillofacial surgery'],
    // Israeli health fund
    [/\b(?:coupon|kupa|kupah|kuppa|koopa|kupat\s+(?:holim|cholim)|kupat)\b/gi, 'kuppah'],
    // treatment wording
    [/\bopera\s+braces\b/gi, 'upper braces'], [/\b(?:a\s+)?father\s+by\b/gi, 'followed by'],
    [/\bby\s+the(?=\s+(?:upper|lower|u|l)\s*(?:and|\d|one|two|three|four|five|six|seven|eight))/gi, 'bond'],
    // v1.16 (from a real consult note)
    [/\b(?:(?:hot|hut|the)\s+)?(?:chicken|chick|cheek|cheap|chip|chef)\s+complain(?:ts?|ed|ing)?\b/gi, 'chief complaint'],
    [/\bk[\s-]?(?:9|nine)s?\b/gi, 'canine'],
    [/\b(permanent|mixed|primary|adult)\s+(?:dentition\s+)?identit(?:y|ies)\b/gi, '$1 dentition'],
    [/\b(crowding|spacing)\s+modern\b/gi, '$1 moderate'], [/\bmodern\s+(crowding|spacing)\b/gi, 'moderate $1'],
    [/\bmaxim(?:um|al)\s+(?=midlines?\b)/gi, 'maxillary '],
    [/\bgovernment\s+(?:mid\s*)?lines?\b/gi, 'mandibular midline'],
    [/\bcurves?\s+(?:be|bee|b)\b(?:\s+(?:as|is)\b)?/gi, 'curve of spee is'],
    [/\b(?:suit|sweet|sleet|slit)\s+(?=(?:is\s+)?(?:normal|fine|good|ok|okay|none|no issues)\b)/gi, 'sleep '],
    [/\bchildren'?s?\s+plan\b/gi, 'treatment plan'],
    [/\b(?:that\s+)?the\s+plan\s+(?:would|will|should)\s+be\b/gi, 'treatment plan'],
    // "treatment plan to be comprehensive" is the Treatment (type) field
    [/\btreatment\s+plan\s+(?:(?:to|will|would|should)\s+be|is)?\s*(?=(?:comprehensive|limited|interceptive|phase|ph\b|space maint))/gi, 'treatment '],
    [/\b(?:paria|pareo|pario)\b/gi, 'perio'],
    // "mild maxillary / mild mandibular" heard as "Mad Max" / "madman"
    [/\b(?:mad|mud|mild)\s+max(?:illary)?\b(?:[\s,]+maxillary\b)?/gi, 'mild maxillary'],
    [/\b(?:mad|mild)\s?man(?:\s?dibular)?\b(?:[\s,]+mandibular\b)?/gi, 'mild mandibular'],
    [/\bangles?\s+(?:and|in|an|n)\s+(?=(?:[1-3]|one|two|three|class|I{1,3})\b)/gi, 'angle class '],
  ];

  /* "2 mm overjet" / "deep overbite, normal overjet" -> name first, but only when the value after the
     name is missing, so "overbite severe, overjet severe" is left alone */
  const SW_LAB = '(?:overbite|overjet|over bite|over jet|over by|ob|oj|curve of spee)';
  const SW_NEXT = '(?:overbite|overjet|over bite|over jet|over by|ob|oj|crossbites?|cross bites?|curve of spee|upper|lower|maxillary|mandibular|midlines?|no|missing|impacted|oral hygiene|oh|treatment|next visit|dentition|angle|canine|class|skeletal|transverse|divergence|(?:mild|moderate|severe|slight)\\s+(?:maxillary|mandibular|upper|lower|spacing|crowding|max\\w*|mand\\w*))';
  const SW_DESC = '(?:normal|deep|severe|minimal|increased|insufficient|excessive|reduced|decreased|mild|moderate|ideal|negative|open|edge to edge|deep impinging)';
  const SW_NUM = '(?:(?:\\d+(?:\\.\\d+)?|one|two|three|four|five|six|seven|eight|nine|ten|half(?:\\s+a)?)\\s*(?:mm|millimeters?|millimetres?|%|percent))';
  const SW_AFTER = '(?=\\s*(?:$|[,.;]|(?:and\\s+)?' + SW_NEXT + '\\b|(?:and\\s+)?(?:' + SW_DESC + '|' + SW_NUM + ')\\s+(?:of\\s+)?' + SW_LAB + '\\b))';
  const SW_PREV = '(^|[,.;]\\s*|\\b(?:normal|none|crossbites?|on|good|fair|I{1,3}|sides?|mm|%|\\d|' + SW_DESC.slice(3, -1) + ')\\s+)';
  const SWAP_RULES = [
    [new RegExp('\\b(' + SW_NUM + ')\\s+(?:of\\s+)?(?:an?\\s+)?(' + SW_LAB + ')\\b' + SW_AFTER, 'gi'), '$2 $1,'],
    [new RegExp(SW_PREV + '(' + SW_DESC + ')\\s+(' + SW_LAB + ')\\b' + SW_AFTER, 'gi'), '$1$3 $2,']
  ];
  /* One answer for both lines: "end on class 2 both sides, angle and canine" / "angle and canine class 1" */
  const PAIR = '(?:(?:for|on|in)\\s+)?(?:both\\s+)?(?:the\\s+)?(?:(?:angle|angel|ankle|molar)s?(?:\\s+class)?\\s+(?:and|&|n|in|an)\\s+(?:the\\s+)?canines?|canines?(?:\\s+class)?\\s+(?:and|&|n|in|an)\\s+(?:the\\s+)?(?:angle|angel|ankle|molar)s?)(?:\\s+class(?:es)?(?!\\s+(?:[1-3]|one|two|three|won|to|too|i{1,3})\\b))?\\b';
  const PAIR_NUM = '(?:[1-3]|one|two|three|won|to|too|i{1,3})\\b(?:\\s+div(?:ision)?\\.?\\s+(?:[12]|one|two|to)\\b)?';
  const PAIR_STEP = '(?:slight(?:ly)?|mild|end[\\s-]on|(?:full|half)(?:\\s+a)?[\\s-]+(?:step|cusp)|quarter\\s+cusp)\\s+';
  const PAIR_SIDE = '(?:\\s*,?\\s*(?:(?:on\\s+)?(?:the\\s+)?(?:left|right)(?:\\s+side)?|(?:on\\s+)?both\\s+sides|bilateral(?:ly)?)\\b(?!\\s+(?:posterior|anterior|crossbite|cross\\s+bite)))?';
  const PAIR_ONE = '(?:' + PAIR_STEP + '(?:cl(?:ass)?\\.?\\s+)?|cl(?:ass)?\\.?\\s+)' + PAIR_NUM + PAIR_SIDE;
  const PAIR_VAL = PAIR_ONE + '(?:\\s*,?\\s*(?:and\\s+)?' + PAIR_ONE + ')?';
  const PAIR_AFTER = new RegExp('\\b' + PAIR + '[\\s,:]*(?:(?:are|is|both|were|was)\\s+)*(' + PAIR_VAL + '|' + PAIR_NUM + PAIR_SIDE + ')', 'gi');
  const PAIR_BEFORE = new RegExp('(?<!\\bskeletal\\s)\\b(' + PAIR_VAL + ')[\\s,]+' + PAIR + '(' + PAIR_SIDE + ')', 'gi');
  const PAIR_ALONE = new RegExp('^\\s*(?:and\\s+)?' + PAIR + '[\\s,.:]*', 'i');
  const PAIR_VALUE_START = new RegExp('^\\s*' + PAIR_VAL, 'i');
  const bothLines = v => { v = v.trim().replace(/^cl(?:ass)?\.?\s+/i, ''); return 'angle class ' + v + ' canine class ' + v; };
  function preFix(s, custom) {
    for (const [from, to] of custom || []) if (from) s = s.replace(new RegExp('\\b' + escapeRe(from) + '\\b', 'gi'), to);
    for (const [re, rep] of PRE_FIX) s = s.replace(re, rep);
    s = s.replace(PAIR_AFTER, (m, v) => bothLines(v)).replace(PAIR_BEFORE, (m, v, side) => bothLines(v + (side || '')));
    for (let i = 0; i < 3; i++) for (const [re, rep] of SWAP_RULES) s = s.replace(re, rep);
    return s;
  }

  /* ------------------------------------------------------------------ */
  /* AUTO-PLACEMENT — put recognisable findings in their own field        */
  /* ------------------------------------------------------------------ */
  const cap = t => t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  const CLASS_KEYS = ['skel', 'angle', 'canine'];
  const ANCHORS = [
    { key: 'skel', re: /(?:\b(?:I\s+)?(?:did not|didn't|do not|don't|have not|haven't|did n't)\s+(?:take|took|have|get)\s+(?:a\s+)?ceph\b|\bno ceph\b)(?:\s+(?:was\s+)?(?:taken|done|yet))?(?:\s*,?\s*so\s+(?:I\s+)?(?:no|couldn't check|could not check|can't (?:tell|check)|couldn't tell))?/gi,
      val: (m, rest) => ({ text: 'No ceph', rest }) },
    { key: 'sleep', re: /\b(?:(?:a\s+)?history of\s+)?(?:sleep apnea|snoring|snores|mouth breathing|adenoids?|tonsils?|OSA|difficulty sleeping|trouble sleeping|constant(?:ly)? tired(?:ness)?|always tired)\b|\bhistory of sleep\b/gi },
    { key: '@arch2', late: true, re: /\b(?:(mild(?:ly)?|slight(?:ly)?|mod|moderate(?:ly)?|severe(?:ly)?|minimal|minor|significant|extreme|a lot of|lots of|a little|very)\s+)?(spacing|crowding|crowded|spaced)\b/gi },
    { key: 'habits', re: /\b(?:thumb[- ]?suck(?:ing|er)?|finger[- ]?sucking|digit\s+sucking|tongue[- ]?thrust(?:ing)?|lip\s+(?:chewing|biting|sucking)|bruxism|bruxing)\b/gi },
    { key: 'trans', re: /\b(?:narrow|constricted)\s+(?:lower\s+(?:arch|jaw)|mandibular\s+arch|mandible)\b|\b(?:narrow|constricted|wide|broad)\s+(?:maxilla|upper arch|palate)\b|\bmaxillary constriction\b|\btransverse deficiency\b/gi },
    { key: 'div', re: /\b(?:normo|hyper|hypo)divergent\b/gi },
    { key: 'xb', always: true, re: /\b(?:(?:with|has|no)\s+)?(?:a\s+)?functional\s+shift(?:\s+to\s+(?:the\s+)?(?:right|left))?\b/gi },
    { key: 'dentition', re: /\b(early mixed|late mixed|permanent|mixed|primary|adult)\s+dentition\b/gi,
      val: (m, rest) => {
        let r = rest.replace(/^[,:;\s]*(?:(?:pt|patient)\s+)?(?:is|has|with)?[,:\s]*/i, '').replace(/^(?:primary teeth|primaries)\b\s*(?:are|is|:)?[,:\s]*(?=\S)/i, '').replace(/[,;]\s*$/, '');
        r = teethList(r);
        return cap(m[1].toLowerCase()) + (r ? ' (' + r + ')' : '');
      } },
    { key: 'dentition', only: ['skel', 'trans', 'div'], re: /\b(early mixed|late mixed|permanent|mixed)\b(?!\s+(?:dentition|retainer))/gi,
      val: (m, rest) => cap(m[1].toLowerCase()) + (rest ? ' (' + teethList(rest) + ')' : '') },
    { key: '@class', re: /\b(?:(?:slight(?:ly)?|mild)\s+)?(?:(?:end[- ]on|(?:1\/2|1\/4|3\/4|full)\s+cusp|(?:full|half)\s+(?:a\s+)?step)\s+)?Class\s+I{1,3}\b(?:\s+div\s+[12])?(?!\s+elastics)/gi },
    { key: '@midlines', re: /\b(?:(?:both|the|both the)\s+)?midlines\s+(?:are\s+)?(on|centered|coincident)\b/gi },
    { key: 'max', re: /\b(?:(mild(?:ly)?|slight(?:ly)?|mod|moderate(?:ly)?|severe(?:ly)?|minimal)\s+)?(?:maxillary|upper)\s+(spacing|crowding|crowded|spaced)\b/gi,
      val: (m, rest) => [m[1], m[2]].filter(Boolean).join(' ') + (rest ? ' ' + rest : '') },
    { key: 'mand', re: /\b(?:(mild(?:ly)?|slight(?:ly)?|mod|moderate(?:ly)?|severe(?:ly)?|minimal)\s+)?(?:mandibular|lower)\s+(spacing|crowding|crowded|spaced)\b/gi,
      val: (m, rest) => [m[1], m[2]].filter(Boolean).join(' ') + (rest ? ' ' + rest : '') },
    { key: 'dentist', only: ['ldv', 'cc'], re: /\b(?:with|by|from|at)\s+(?=(?:Dr\.|a kuppah|kuppah|the kuppah|(?:his|her|their) (?:dentist|kuppah)))/gi,
      val: (m, rest) => (/^at/i.test(m[0]) ? 'at ' : '') + rest }
  ];

  // values that end a short field; anything after them goes to the next field
  const CLASS_GRAMMAR = /^((?:(?:slight(?:ly)?|mild)\s+)?(?:(?:(?:1\/2|1\/4|3\/4|full)\s+cusp|end[- ]on|(?:full|half)\s+(?:a\s+)?step)\s+)?(?:Class\s+)?(?:I{1,3}|end[- ]on)(?:\s+div\s+[12])?(?:\s*,?\s*(?:and\s+)?(?:bilaterally|bilateral(?!\s+(?:posterior|crossbites?)\b)|on\s+(?:the\s+)?(?:right|left|R|L)(?:\s+side)?|(?:on\s+)?both\s+sides(?!\s+(?:posterior|anterior|crossbites?)\b)|(?:on\s+the\s+)?(?:right|left)\s+side|(?:1\/2|1\/4|3\/4|full)\s+cusp(?:\s+Class\s+I{1,3})?|(?:(?:slight(?:ly)?|end[- ]on|(?:full|half)\s+step)\s+)?Class\s+I{1,3}(?:\s+div\s+[12])?\s+(?:on\s+)?(?:the\s+)?(?:right|left)(?:\s+side)?))*)(?=\s|$|[,.;])[\s,.;]*(.*)$/i;
  const TX_GRAMMAR = /^((?:(?:borderline|extended|limited|comprehensive|full|interceptive|early)\s+)?(?:Ph\s+II?(?:\s+(?:and|&|\+)\s+Ph\s+II)?|comprehensive tx|limited tx|comprehensive|limited|recall|observation|observe|\d+\s*(?:mo|months?)\s+recall|transfer|space maintenance|space maintainer|Phase I treatment|Comprehensive treatment|Spark(?:\s+aligners)?|habit appliance|retreat(?:ment)?(?:\s+or\s+retention)?|retention|retainers only|no tx|none|monitor)(?:\s+tx)?)\b[\s,.;]*(.*)$/i;
  const DURATION = /[,;]?\s*(?:(?:we(?:'re|\s+are)\s+)?looking\s+at\s+(?:about\s+|approximately\s+|around\s+|roughly\s+)?(?:the\s+)?|(?:and\s+)?(?:all\s+)?(?:the\s+)?(?:whole\s+|entire\s+|total\s+|overall\s+)?(?:tx|txs|treatments?|it|this)\s+(?:will\s+|should\s+|would\s+)?(?:probably\s+)?(?:take|takes|last|lasts)\s+(?:about\s+|approximately\s+|around\s+|roughly\s+)?|(?:for\s+)?(?:about|approximately|approx\.?|around|roughly)\s+)(\d+(?:\s*(?:-|to)\s*\d+)?\s*(?:mo|yrs?))\b/gi;

  const KEEP_JOIN = ['txp', 'nv', 'notes', 'cc', 'next', 'instr'];
  /* in sentences "or", "with", "but" and "plus" carry meaning ("braces" | "or Spark 20"), so they stay */
  function cleanSentence(t, hasText) {
    t = (t || '').replace(/^(?:[\s,;:]|\.(?!\d))+/, '').replace(/^(?:so|um+|uh+)\b[\s,]*/i, '').replace(/[\s,;:]+$/, '');
    if (/^(?:the|a|an|and|of|is|are|was)$/i.test(t)) return '';
    if (!hasText) t = t.replace(/^(?:and|or|but)\b[\s,]*/i, '');
    return t.replace(/\s+(?:and|the|a|an|um+|uh+|so|is|are|has)$/i, '').trim();
  }
  function cleanPiece(t) {
    if (/^\s*(?:the|a|an|and|but|or|of|so|um+|uh+|is|are|was)\s*[,.]?\s*$/i.test(t || '')) return '';
    t = (t || '').replace(/^(?:[\s,;:]|\.(?!\d))+/, '').replace(/^(?:and|or|so|um+|uh+)\b[\s,]*/i, '');
    let prev;
    do { prev = t; t = t.replace(/[\s,;:]+$/, '').replace(/\s+(?:(?:pt\s+)?has|and|but|or|of|the|a|an|um+|uh+|so|with|is|are)$/i, ''); } while (t !== prev);
    return t.trim();
  }
  const PROSE = ['cc', 'txp', 'notes', 'next', 'instr'];
  function appendValue(st, key, text, cfg, newPhrase) {
    if (!text) return;
    let prev = st.values[key] || '';
    let t = text;
    const JOIN = /^(?:plus|and|or|with|but|then|followed|for|to|of|until|if|because|is|are)\b/i, HANG = /\b(plus|and|or|with|but|then|for|to|of|until|if|because)\s*$/i;
    const hang = prev.match(HANG);
    if (hang && new RegExp('^' + hang[1] + '\\b', 'i').test(t)) t = t.slice(hang[1].length).trim(); // "RPE plus" | "plus braces"
    const flows = !!prev && (JOIN.test(t) || !!hang);
    if (flows && /^[A-Z][a-z]+\b/.test(t) && JOIN.test(t)) t = t.charAt(0).toLowerCase() + t.slice(1);
    if (prev && newPhrase && !flows && PROSE.includes(key) && !/[.!?;:\n]$/.test(prev.trim())) { st.values[key] = prev = prev.replace(/\s+$/, '') + '.'; }
    if (!prev || /\n$/.test(prev) || (newPhrase && PROSE.includes(key) && /[.!?]$/.test(prev.trim()))) t = cap(t);
    if (!prev) st.values[key] = t;
    else if (/\n$/.test(prev) || /^[.,;:)]/.test(t)) st.values[key] = prev + t;
    else st.values[key] = prev + (((cfg && cfg.commaJoin) || (FIELD_OPTIONS[key] && FIELD_OPTIONS[key].multi)) && !flows && !/[.,;:]$/.test(prev) ? ', ' : ' ') + t;
  }

  /* Pure: apply one recognised phrase to the note state {values, active, history, justLabeled} */
  function applySegment(raw, tpl, compiled, st, cfg) {
    cfg = cfg || {};
    const effects = [];
    const keys = tpl.fields.map(f => f.key);
    const has = k => keys.includes(k);
    const fieldOf = k => tpl.fields.find(f => f.key === k);
    const empty = k => !(st.values[k] || '').trim();
    const before = { values: Object.assign({}, st.values), active: st.active };
    let changed = false;
    const touched = new Set();

    function place(key, text, depth) {
      depth = depth || 0;
      const f = fieldOf(key);
      const orMore = key === 'tx' && !empty('tx') && String(text || '').match(/^\s*or\s+(.+)$/i);
      if (orMore) {
        const had = st.values.tx.trim(); st.values.tx = '';
        place('tx', orMore[1], depth + 1);
        st.values.tx = st.values.tx ? had + ' or ' + st.values.tx : had;
        return;
      }
      text = KEEP_JOIN.includes(key) ? cleanSentence(text, !empty(key)) : cleanPiece(text);
      if (!f || !text) return;
      if (key === 'dentition' && /^(?:early mixed|late mixed|mixed|permanent|primary|adult)$/i.test((st.values.dentition || '').trim())) {
        text = st.values.dentition.trim() + ' ' + text; st.values.dentition = '';
      }
      const dm = key === 'dentition' && (st.values.dentition || '').trim().match(/^(Early mixed|Late mixed|Mixed|Permanent|Primary|Adult) \(([^()]*)\)$/);
      if (dm) {
        const teeth = normalize(dm[2] + ' ' + text);
        text = dm[1] + ' ' + teeth; st.values.dentition = '';
      }
      text = postField(f, text);
      let rest = '', restKey = null;
      if (f.roman && empty(key) && depth < 6) {
        const g = text.match(CLASS_GRAMMAR);
        if (g && g[2]) {
          text = g[1]; rest = g[2];
          const cs = key === 'skel' && rest.match(/^\(?(?:(?:but|and|is|we're|we are)\s+)*((?:still\s+)?(?:needs?|waiting|pending|awaiting)\s+(?:\w+\s+){0,2}ceph)\b\)?[\s,.;]*(.*)$/i);
          if (cs) { text += ' (' + cs[1].toLowerCase() + ')'; rest = cs[2]; }
          restKey = keys[keys.indexOf(key) + 1];
          if (key === 'canine' && has('ob')) restKey = /^(?:none|no\b|anterior|posterior|bilateral|right posterior|left posterior|partial|(?:on\s+)?both\s+sides\s+posterior)/i.test(rest) && has('xb') ? 'xb' : 'ob';
        }
      }
      if ((key === 'tx' || key === 'txp') && has('time')) {
        text = text.replace(DURATION, (m, d) => {
          if (empty('time')) { appendValue(st, 'time', snapToOptions('time', d), cfg); return ''; }
          return st.values.time.replace(/\s/g, '') === d.replace(/\s/g, '') ? '' : m;
        });
        text = key === 'txp' ? cleanSentence(text, !empty(key)) : cleanPiece(text);
      }
      if (key === 'tx' && has('txp')) {
        const g = text.match(TX_GRAMMAR);
        if (g) {
          text = g[1];
          if (g[2]) { rest = (/^Spark$/i.test(text) && /^(?:\d+\b|Advanced|with BiteSync|BiteSync|Ph\s)/i.test(g[2]) ? 'Spark ' : '') + g[2]; restKey = 'txp'; }
        }
        else if (empty('tx') && text.split(/\s+/).length > 5) { restKey = 'txp'; rest = text; text = ''; }
      }
      if (text) {
        const fo = FIELD_OPTIONS[key];
        const prev = (st.values[key] || '').trim();
        text = snapToOptions(key, text);
        // a single-choice field: a new choice replaces the old one
        if (fo && !fo.multi && prev && fo.chips && fo.chips.map(c => c.replace(/\s*\{\}.*$/, '').toLowerCase()).includes(text.toLowerCase())) st.values[key] = '';
        appendValue(st, key, text, cfg, !touched.has(key)); touched.add(key); st.active = key;
        if (fo && fo.snap) st.values[key] = snapToOptions(key, st.values[key]);
      }
      if (rest) {
        if (restKey && has(restKey) && (empty(restKey) || restKey === 'txp')) place(restKey, rest, depth + 1);
        else if (text) appendValue(st, key, cleanPiece(rest), cfg);
        else place(key, rest, depth + 1);
      }
    }

    function placeWithAnchors(text) {
      const curIdx = keys.indexOf(st.active);
      const examPhase = has('tx') && curIdx < keys.indexOf('tx');
      const hits = [];
      if (examPhase) {
        for (const a of ANCHORS) {
          if (a.only && !a.only.includes(st.active)) continue;
          if (a.key[0] !== '@' && !has(a.key)) continue;
          if (a.late && !(has('dentition') && curIdx >= keys.indexOf('dentition'))) continue;
          a.re.lastIndex = 0;
          let m;
          while ((m = a.re.exec(text))) { hits.push({ a, m, idx: m.index, end: m.index + m[0].length }); if (!a.re.global) break; }
        }
      }
      hits.sort((x, y) => x.idx - y.idx);
      const kept = [];
      for (const h of hits) if (!kept.length || h.idx >= kept[kept.length - 1].end) kept.push(h);
      // several findings for the same field in a row stay one piece ("history of snoring ... adenoids out")
      for (let i = kept.length - 1; i >= 0; i--) {
        const prevKey = i > 0 ? kept[i - 1].a.key : st.active;
        if (kept[i].a.key[0] !== '@' && kept[i].a.key === prevKey) kept.splice(i, 1);
      }
      // "Class II on the left, Class I on the right" is one answer, not two fields
      const sideOf = t => { const m = t.match(/\b(right|left)\b/i); return m ? m[1].toLowerCase() : ''; };
      for (let i = kept.length - 1; i > 0; i--) {
        if (kept[i].a.key !== '@class' || kept[i - 1].a.key !== '@class') continue;
        const a = sideOf(text.slice(kept[i - 1].idx, kept[i].idx)), b = sideOf(text.slice(kept[i].idx, i + 1 < kept.length ? kept[i + 1].idx : text.length));
        if (a && b && a !== b) kept.splice(i, 1);
      }
      // same, when the field name took the first "class": "angle class" + "2 on the left and Class I on the right"
      if (kept.length && kept[0].a.key === '@class' && ['angle', 'canine'].includes(st.active) && empty(st.active)) {
        const lead = text.slice(0, kept[0].idx), a = sideOf(lead), b = sideOf(text.slice(kept[0].idx, kept.length > 1 ? kept[1].idx : text.length));
        if (/^\s*(?:(?:slight(?:ly)?|end[- ]on|(?:full|half)\s+step)\s+)?(?:[123]|I{1,3})\b/i.test(lead) && a && b && a !== b) kept.shift();
      }
      if (!kept.length) return place(st.active, text);
      if (kept[0].idx > 0) place(st.active, text.slice(0, kept[0].idx));
      kept.forEach((h, i) => {
        const pieceEnd = i + 1 < kept.length ? kept[i + 1].idx : text.length;
        const restTxt = cleanPiece(text.slice(h.end, pieceEnd));
        const whole = text.slice(h.idx, pieceEnd);
        if (h.a.key === '@class') {
          let target = null;
          if (CLASS_KEYS.includes(st.active) && empty(st.active)) target = st.active;
          else target = (st.active === 'skel' ? CLASS_KEYS : ['angle', 'canine']).find(k => has(k) && empty(k)) || null;
          return place(target || st.active, whole);
        }
        if (h.a.key === '@arch2') {
          const v = whole;
          const target = ['max', 'mand'].find(k => has(k) && empty(k));
          return place(target || st.active, target ? v : whole);
        }
        if (h.a.key === '@midlines') {
          if (!has('umid') || !has('lmid')) return place(st.active, whole);
          const v = cap(h.m[1].toLowerCase());
          if (empty('umid')) place('umid', v);
          if (empty('lmid')) place('lmid', v);
          if (restTxt) place('lmid', restTxt);
          return;
        }
        if (!empty(h.a.key) && h.a.key !== st.active && !h.a.always) return place(st.active, whole);
        const v = h.a.val ? h.a.val(h.m, restTxt) : whole;
        if (v && typeof v === 'object') {
          place(h.a.key, v.text);
          if (v.rest) { const nk = keys.slice(keys.indexOf(h.a.key) + 1).find(k => empty(k)); place(nk || h.a.key, v.rest); }
        } else place(h.a.key, v);
      });
    }

    // the same, with a pause in the middle
    if (has('angle') && has('canine')) {
      const said = preFix(raw, cfg.custom);
      if (st.pairNext && PAIR_VALUE_START.test(said)) raw = 'angle and canine ' + raw;
      st.pairNext = false;
      const alone = said.match(PAIR_ALONE);
      if (alone) {
        const rest = said.slice(alone[0].length);
        if (!empty('angle') && empty('canine')) { // "end on class 2 both sides" | "angle and canine"
          st.values.canine = st.values.angle; st.active = 'canine'; st.justLabeled = false; changed = true; raw = rest;
        } else if (!rest && empty('angle') && empty('canine')) { // "angle and canine" | "end on class 2 both sides"
          st.active = 'angle'; st.pairNext = true; return effects;
        }
      }
    }
    const actions = routeSegment(raw, compiled, { midSentence: cfg.midSentence, activeKey: st.active, justLabeled: st.justLabeled, custom: cfg.custom });
    for (const a of actions) {
      if (a.type === 'field') {
        let k = a.key;
        if (a.fill) k = a.fill.find(x => has(x) && empty(x)) || a.fill[a.fill.length - 1];
        st.active = k; st.justLabeled = true;
      } else if (a.type === 'next' || a.type === 'prev') {
        const i = Math.max(0, Math.min(keys.length - 1, keys.indexOf(st.active) + (a.type === 'next' ? 1 : -1)));
        st.active = keys[i]; st.justLabeled = false;
      } else if (a.type === 'undo') {
        const h = st.history.pop();
        if (h) { st.values = h.values; st.active = h.active; }
        effects.push('undo');
      } else if (a.type === 'clear') {
        st.history.push({ values: Object.assign({}, st.values), active: st.active });
        st.values[st.active] = '';
      } else if (a.type === 'text') {
        const n = normalize(a.text, cfg.custom);
        if (!n) continue;
        placeWithAnchors(n);
        st.justLabeled = false; changed = true;
      } else effects.push(a.type);
    }
    if (changed) st.history.push(before);
    return effects;
  }

  /* ------------------------------------------------------------------ */
  /* AI TIDY-UP                                                           */
  /* ------------------------------------------------------------------ */
  const AI_PROMPT = [
    'You are tidying an orthodontic clinical note that was dictated with speech recognition.',
    'Rules:',
    '- Keep every line label exactly as written, in the same order, one label per line ("Label: text"). Keep empty labels empty.',
    '- Fix obvious speech-recognition mistakes and spelling using orthodontic context (e.g. ceph, pano, kuppah, NiTi, Palmer notation such as UR2, URC, LLE, U6-6).',
    '- Exam lines hold a short standard answer, e.g. Skeletal Class: II (waiting on ceph); Dentition: Mixed (URC/E, ULC); Angle Class: End-on Class II, left side; Overbite: Moderate; Maxillary: Mild crowding; Upper Midline: Off to right 1mm; Missing Teeth: None. A remark may follow after a comma.',
    '- "Spark 10", "Spark 20", "Spark 35" and "BiteSync" are product names: keep the number.',
    '- Turn run-on free text (especially TxP) into short, clear clinical sentences.',
    '- Use the abbreviations already used in the note (pt, tx, exo, Ph I, Ph II, mm, mo, wks, NV, BB). Never spell out "exo".',
    '- Do NOT add, remove or change any clinical finding, tooth, measurement, appliance, material, time or plan. Do not invent anything.',
    '- If something is unclear, keep the original words and put [?] after them.',
    '- Reply with the note only: no explanations, no markdown, no bullet points.'
  ].join('\n');

  const TIDY_KEYS = ['cc', 'txp', 'nv', 'notes'];
  const TIDY_PROMPT = [
    'You tidy ONE line of an orthodontic chart note that was dictated with speech recognition.',
    '- Turn run-on speech into short, clear clinical sentences. Remove filler and repeated words.',
    '- Keep every tooth, number, side, appliance, product name and option exactly as given. Never add, remove or reorder a finding or a plan.',
    '- Keep abbreviations as they are (pt, tx, exo, RPE, BTs, U6-6, Spark 20, Class II). Never spell out "exo".',
    '- Keep doubt words such as possible, maybe, or, if.',
    '- If it is already clear, return it unchanged. Reply with the line only.'
  ].join('\n');
  /* the things a tidy-up must never change: teeth, numbers, sides, classes, negatives, options, appliances */
  function factsOf(t) {
    return (String(t || '').toLowerCase().replace(/\bwithout\b/g, 'no ').match(/\b[ul][rl]?[1-8a-e](?:[-\/][1-8a-e])?s?\b|\d+(?:\.\d+)?|\b(?:i{1,3}|right|left|upper|lower|u|l|no|not|never|none|or|if|possibl[ey]|maybe|poss|might|except|before|after|until|exo|extract\w*|expos\w*|rpe|braces|spark|bitesync|elastics?|recall|surgery|ceph|pano|scan|bts|llha|tads?|herbst|nance|mara|ipr|bond|deliver|remove|refer\w*|crowding|spacing|crossbite|impacted|missing)\b/g) || [])
      .map(w => w.replace(/^possibl[ey]$|^maybe$|^poss$|^might$/, 'possible').replace(/^(?:not|never|none)$/, 'no'))
      .sort().join(' ');
  }
  /* returns the tidied line, or null when it must not be used */
  function safeTidy(before, after) {
    const a = String(after || '').replace(/\*\*/g, '').replace(/^\s*["“]|["”]\s*$/g, '').trim();
    if (!a || a === before.trim() || a.length > before.length * 1.4 + 20 || factsOf(a) !== factsOf(before)) return null;
    const words = t => t.toLowerCase().match(/[a-z]{2,}/g) || [];
    const small = /^(?:and|the|an|is|are|was|be|will|to|of|for|in|on|at|by|with|then|if|pt|patient|tx|treatment)$/;
    const had = words(before);
    if (words(a).some(w => !small.test(w) && !had.some(h => h === w || (w.length > 4 && h.length > 4 && h.slice(0, 5) === w.slice(0, 5))))) return null;
    return a;
  }

  /* Read a "Label: text" note back into field values. Returns {values, found}. */
  function parseNote(tpl, text) {
    const lines = String(text || '').replace(/\r/g, '').replace(/\*\*/g, '').replace(/^```\w*|```$/gm, '').split('\n');
    const labeled = [];
    tpl.fields.filter(f => f.label).forEach(f => [f.label].concat(f.short && f.short !== f.label ? [f.short] : [], f.alt || []).forEach(L => labeled.push({ f, L })));
    labeled.forEach(o => Object.assign(o, mk(o.f, o.L)));
    labeled.sort((a, b) => b.L.length - a.L.length);
    function mk(f, L) { return ({
      re: new RegExp('^\\s*(?:[-•*]\\s*)?' + escapeRe(L) + (f.sep === ' ' ? '(?:\\s*:)?\\s+' : '\\s*:\\s*') + '(.*)$', 'i'),
      reEmpty: new RegExp('^\\s*(?:[-•*]\\s*)?' + escapeRe(L) + '\\s*:?\\s*$', 'i')
    }); }
    const out = {};
    const free = tpl.fields.find(f => !f.label);
    let cur = free ? free.key : null, found = 0;
    for (const line of lines) {
      if (!line.trim()) continue;
      const cands = labeled.filter(l => l.re.test(line) || l.reEmpty.test(line));
      if (cands.length) {
        const pick = cands.find(c => !(c.f.key in out)) || cands[cands.length - 1];
        const m = line.match(pick.re);
        cur = pick.f.key; out[cur] = m ? m[1].trim() : ''; found++;
        continue;
      }
      if (cur) out[cur] = (out[cur] ? out[cur] + '\n' : '') + line.trim();
    }
    return { values: out, found };
  }

  /* The whole note edited as text -> value for every field. A deleted line empties its field;
     text typed above the first label is kept in Notes. */
  function readEditedNote(tpl, text) {
    const lines = String(text || '').split('\n');
    const free = tpl.fields.some(f => !f.label), values = {};
    let i = 0; const lead = [];
    if (!free) while (i < lines.length && !parseNote(tpl, lines[i]).found) { if (lines[i].trim()) lead.push(lines[i].trim()); i++; }
    const got = parseNote(tpl, lines.slice(i).join('\n')).values;
    tpl.fields.forEach(f => { values[f.key] = got[f.key] || ''; });
    if (lead.length) { const k = 'notes' in values ? 'notes' : tpl.fields[0].key; values[k] = [values[k]].concat(lead).filter(Boolean).join('\n'); }
    return values;
  }

  /* ------------------------------------------------------------------ */
  /* PRE-SET CHOICES per field: chips to click + "snap" what was heard    */
  /* onto the standard wording. {} in a chip = where the cursor goes.     */
  /* A chip starting with + is added to what's there instead of replacing */
  /* ------------------------------------------------------------------ */
  const SIDE_FIX = [
    [/\s*,?\s*\b(?:on\s+)?both\s+sides\b|\s*,?\s*\bbilateral(?:ly)?\b|\s*,?\s*\bbilat\b/gi, ', both sides'],
    [/\s*,?\s*\b(?:on\s+)?the\s+right(?:\s+side)?\b|\s*,?\s*\bright\s+side\b/gi, ', right side'],
    [/\s*,?\s*\b(?:on\s+)?the\s+left(?:\s+side)?\b|\s*,?\s*\bleft\s+side\b/gi, ', left side']
  ];
  const CLASS_OPT = {
    chips: ['Class I', 'End-on Class II', 'Full step Class II', 'End-on Class III', 'Full step Class III', '+right side', '+left side', '+both sides'],
    chipVal: { 'Class I': 'I' },
    snap: [[/\s+and\s*,/gi, ','], [/\bside\s+(?=(?:Class|End-on|Full step|Slight)\b)/gi, 'side, '], [/\b(?:half|1\/2)\s+(?:a\s+)?(?:step|cusp)\b|\bend[- ]on\b/gi, 'End-on'], [/\bfull\s+(?:step|cusp|class)\b/gi, 'Full step']].concat(SIDE_FIX)
      .concat([[/^,\s*/, ''], [/\b(End-on|Full step)\s+(I{1,3})\b/g, '$1 Class $2'], [/^(?:Class\s+)?(I{1,3})\s*,\s*(right|left|both)/, '$1, $2']])
  };
  const ARCH_OPT = {
    chips: ['Adequate', 'Mild crowding', 'Moderate crowding', 'Severe crowding', 'Mild spacing', 'Moderate spacing', 'Severe spacing'],
    snap: [
      [/^(crowding|spacing)\s+(mild|moderate|severe|slight|minimal)\b/i, '$2 $1'],
      [/^(?:normal|adequate|wnl|well aligned|aligned|good|fine|no crowding|no spacing|no crowding or spacing)\b\.?$/i, 'Adequate'],
      [/\b(?:slight(?:ly)?|minimal|minor|mild(?:ly)?|a little)\s+(?:bit\s+of\s+)?(crowd\w*|spac\w*)/gi, (m, w) => 'mild ' + (/^crowd/i.test(w) ? 'crowding' : 'spacing')],
      [/\bmoderate(?:ly)?\s+(crowd\w*|spac\w*)/gi, (m, w) => 'moderate ' + (/^crowd/i.test(w) ? 'crowding' : 'spacing')],
      [/\b(?:severe(?:ly)?|significant(?:ly)?|extreme(?:ly)?|lots of|a lot of|very)\s+(crowd\w*|spac\w*)/gi, (m, w) => 'severe ' + (/^crowd/i.test(w) ? 'crowding' : 'spacing')],
      [/^(?:crowded)$/i, 'crowding'], [/^(?:spaced)$/i, 'spacing']
    ]
  };
  const MID_OPT = {
    chips: ['On', 'Off to right {}mm', 'Off to left {}mm'],
    snap: [
      [/^(?:on|centered|centred|coincident|coincides|on target|ok|okay|good|fine|straight)\b\.?$/i, 'On'],
      [/\b(?:is\s+)?(?:off\s+)?(?:to\s+)?(?:the\s+)?(right|left)\s+(?:by\s+)?(\d+(?:\.\d+)?)\s*mm\b/i, (m, sd, n) => 'Off to ' + sd.toLowerCase() + ' ' + n + 'mm'],
      [/\b(?:off\s+)?(?:by\s+)?(\d+(?:\.\d+)?)\s*mm\s+(?:off\s+)?(?:to\s+)?(?:the\s+)?(right|left)\b/i, (m, n, sd) => 'Off to ' + sd.toLowerCase() + ' ' + n + 'mm'],
      [/^(?:is\s+)?off\s+(?:to\s+)?(?:the\s+)?(right|left)\b/i, (m, sd) => 'Off to ' + sd.toLowerCase()],
      [/^(?:shifted|deviated)\s+(?:to\s+)?(?:the\s+)?(right|left)\b/i, (m, sd) => 'Off to ' + sd.toLowerCase()]
    ]
  };
  const SYMPTOM_SIDE = (word, canon) => [new RegExp('\\b(?:(right|left)(?:[- ]sided?)?\\s+)?' + word + '\\b(?:\\s+(?:on\\s+)?(?:the\\s+)?(right|left|both sides|bilateral(?:ly)?)(?:\\s+side)?)?', 'gi'),
    (m, a, b) => { let sd = (a || b || '').toLowerCase(); if (/^bilat/.test(sd)) sd = 'both sides'; return canon + (sd ? ' (' + sd + ')' : ''); }];
  const FIELD_OPTIONS = {
    cc: { multi: true, chips: ['Crowding', 'Spacing', 'Deep bite', 'Open bite', 'Overjet', 'Crossbite', 'Aesthetic concerns', 'Gummy smile', 'Missing tooth', 'Impacted tooth'],
      snap: [[/\bdeep\s?bite\b/gi, 'deep bite'], [/\bopen\s?bite\b/gi, 'open bite'], [/\bgum(?:my)?\s+smiles?\b/gi, 'gummy smile'],
        [/\b(?:a?esthetic\s+concerns?|a?esthetics|cosmetic(?:\s+concerns?)?|cosmetics|appearance)\b/gi, 'aesthetic concerns']] },
    skel: { chips: ['Class I', 'Class II', 'Class III', 'No ceph'], chipVal: { 'Class I': 'I', 'Class II': 'II', 'Class III': 'III' } },
    trans: { chips: ['Normal', 'Narrow maxilla', 'Narrow mandible'],
      snap: [[/^(?:normal|wnl|within normal limits|adequate|fine|good|ok)\b\.?$/i, 'Normal'],
        [/\b(?:narrow|constricted)\s+(?:upper\s+(?:arch|jaw)|maxillary\s+arch|maxilla|palate)\b|\bmaxillary\s+constriction\b/gi, 'narrow maxilla'],
        [/\b(?:narrow|constricted)\s+(?:lower\s+(?:arch|jaw)|mandibular\s+arch|mandible)\b/gi, 'narrow mandible']] },
    div: { chips: ['Normodivergent', 'Hypodivergent', 'Hyperdivergent'] },
    dentition: { chips: ['Permanent', 'Primary', 'Mixed ({})'] },
    angle: CLASS_OPT, canine: CLASS_OPT,
    xb: { multi: true, chips: ['None', 'Anterior crossbite ({})', 'Bilateral posterior crossbite', 'Right posterior crossbite', 'Left posterior crossbite', '+with functional shift', '+no functional shift'],
      snap: [
        [/^(?:none|no|no crossbites?|negative)\b\.?$/i, 'None'],
        [/\b(?:(?:on\s+)?both\s+sides\s+posterior(?:\s+crossbites?)?|bilateral\s+posterior(?:\s+crossbites?)?|posterior\s+crossbites?\s+(?:on\s+)?(?:both\s+sides|bilateral(?:ly)?)|bilateral\s+crossbites?)\b/gi, 'bilateral posterior crossbite'],
        [/\b(?:right(?:[- ]sided?)?\s+posterior(?:\s+crossbites?)?|posterior\s+crossbites?\s+(?:on\s+)?(?:the\s+)?right(?:\s+side)?)\b/gi, 'right posterior crossbite'],
        [/\b(?:left(?:[- ]sided?)?\s+posterior(?:\s+crossbites?)?|posterior\s+crossbites?\s+(?:on\s+)?(?:the\s+)?left(?:\s+side)?)\b/gi, 'left posterior crossbite'],
        [/\b(?:with|has|and)\s+(?:a\s+)?(?:(right|left)\s+)?functional\s+shift(?:\s+to\s+the\s+(right|left))?/gi, (m, a, b) => 'with functional shift' + ((a || b) ? ' (to the ' + (a || b).toLowerCase() + ')' : '')],
        [/\b(?:no|without\s+(?:a\s+)?|not\s+a)\s*functional\s+shift\b/gi, 'no functional shift'],
        [/\s*,?\s+(with|no)\s+functional\s+shift/gi, ', $1 functional shift'],
        [/\banterior(?:\s+crossbites?)?\s+(?:of|on|at)?\s*([UL][RL][1-8A-E](?:\s*(?:,|and|&)\s*[UL][RL][1-8A-E])*)/g, (m, t) => 'anterior crossbite (' + t.trim().replace(/\s*(?:,|and|&)\s*/g, ', ').replace(/,\s*$/, '') + ')']
      ] },
    ob: { chips: ['Normal', 'Mild', 'Moderate', 'Severe', 'Insufficient', 'Open bite'],
      snap: [[/^open(?:\s?bite)?\b/i, 'Open bite'], [/^(?:minimal|shallow|reduced|decreased)\b/i, 'Insufficient']] },
    oj: { chips: ['Normal', 'Mild', 'Moderate', 'Severe', 'Insufficient', 'Negative'],
      snap: [[/^(?:reverse|underjet|negative|anterior crossbite)\b/i, 'Negative'], [/^(?:minimal|reduced|decreased)\b/i, 'Insufficient']] },
    max: ARCH_OPT, mand: ARCH_OPT,
    umid: MID_OPT, lmid: MID_OPT,
    cos: { chips: ['Normal', 'Deep', 'Reverse'], snap: [[/^(?:flat|wnl)\b/i, 'Normal'], [/^reversed?\b/i, 'Reverse']] },
    missing: { chips: ['None'] }, impacted: { chips: ['None', 'Poss {}'] },
    oh: { chips: ['Good', 'Excellent', 'Fair', 'Poor'],
      snap: [[/^(?:great|very good|perfect)\b/i, 'Excellent'], [/^(?:okay|ok|decent|adequate)\b/i, 'Good'], [/^(?:so[- ]so|average|mediocre)\b/i, 'Fair'], [/^(?:bad|needs improvement|not good)\b/i, 'Poor']] },
    habits: { multi: true, chips: ['None', 'Finger sucking ({})', 'Tongue thrust', 'Lip chewing', 'Grinding'],
      snap: [[/\bthumb[- ]?suck(?:ing|er)?\b|\bsucks\s+(?:his|her|their)\s+thumb\b/gi, 'finger sucking (thumb)'], [/\b(?:finger|digit)[- ]?(?:sucking|habit)\b/gi, 'finger sucking'],
        [/\btongue[- ]?thrust(?:ing|er)?\b/gi, 'tongue thrust'], [/\blip\s+(?:chewing|biting|sucking)\b/gi, 'lip chewing'],
        [/\b(?:bruxism|bruxing|clenching|grinding(?:\s+(?:his|her|their)\s+teeth)?)\b/gi, 'grinding'], [/^(?:none|no habits?|no)\b\.?$/i, 'None']] },
    tmj: { multi: true, chips: ['Normal', 'None', 'Clicking ({})', 'Popping ({})', 'Pain ({})'],
      snap: [[/^(?:normal|wnl|fine)\b\.?$/i, 'Normal'], [/^(?:none|no|negative|no issues|no problems|no symptoms)\b\.?$/i, 'None'],
        SYMPTOM_SIDE('click(?:ing|s)?', 'clicking'), SYMPTOM_SIDE('pop(?:ping|s)?', 'popping'), SYMPTOM_SIDE('pain(?:ful)?', 'pain')] },
    sleep: { multi: true, chips: ['Normal', 'Snoring', 'Difficulty sleeping', 'Constant tiredness', 'Previous tx for sleep apnea ({})'],
      snap: [[/^(?:normal|fine|good|no issues|none|no problems)\b\.?$/i, 'Normal'], [/\bsnores\b/gi, 'snoring'],
        [/\b(?:trouble|difficulty|hard time|problems?)\s+(?:sleeping|falling asleep|with sleep|staying asleep)\b|\binsomnia\b/gi, 'difficulty sleeping'],
        [/\b(?:always|constantly|very|often)\s+tired\b|\btired all the time\b|\bconstant(?:ly)?\s+tired(?:ness)?\b|\bfatigue\b/gi, 'constant tiredness']] },
    tx: { chips: ['Comprehensive treatment', 'Phase I treatment', 'Spark', 'Habit appliance', 'Space maintenance'],
      snap: [[/^comprehensive(?:\s+(?:tx|treatment))?\b/i, 'Comprehensive treatment'], [/^(?:Ph\s+I|phase\s+(?:1|one|I))(?:\s+(?:tx|treatment))?(?!I)\b/i, 'Phase I treatment'],
        [/^spark(?:\s+aligners)?\b/i, 'Spark'], [/^transfer(?:\s+(?:tx|treatment))?\b/i, 'Transfer treatment'], [/^(\d+)\s*(?:mo|months?)\s+recall\b/i, '$1 month recall'], [/^habit\s+appliance\b/i, 'Habit appliance'], [/^space\s+(?:maintenance|maintainer)\b/i, 'Space maintenance']] },
    txp: { multi: true, chips: ['Braces', 'Spark', 'RPE', 'LLHA', 'MARA', 'Bite plate', 'Class II elastics', 'Class III elastics', 'CS Spring', 'Nance', 'Thumb crib', 'Bluegrass', 'E-arch', 'Occlusal guard', 'Bonded retainer ({})'],
      snap: [[/\bm\.?\s?a\.?\s?r\.?\s?a\b\.?|\bmar\s+a\b|\bmara\b/gi, 'MARA'], [/\bbite\s?plate\b/gi, 'bite plate'], [/\b(?:c\.?\s?s\.?|sea\s+s|see\s+s|cs)\s+spring\b/gi, 'CS Spring'],
        [/\bblue\s?grass\b/gi, 'Bluegrass'], [/\b(?:e|ee|easy|eat|the)[\s-]arch\b/gi, 'E-arch'], [/\b(?:occlusal|occlusive|night|nite)\s?(?:guard|splint|god)\b/gi, 'occlusal guard'],
        [/\b(?:bonded|fixed|permanent)\s+retainer(s?)\b/gi, 'bonded retainer$1']] },
    time: { chips: ['3-6 months', '6-12 months', '9-12 months', '12-18 months', '24 months', '24-30 months', '36 months'],
      snap: [[/\b(\d+)\s*(?:-|to|through)\s*(\d+)\s*(?:mo|months?)\b/gi, '$1-$2 months'], [/\b(\d+)\s*(?:mo|months?)\b/gi, '$1 months'],
        [/\b(?:a|1|one)\s+(?:yr|year)\s+and\s+(?:a\s+)?half\b|\b1\.5\s*yrs?\b/gi, '18 months'], [/\b(?:a|1|one)\s+(?:yr|year)\b/gi, '12 months'],
        [/\b2\s*yrs?\b|\btwo\s+years\b/gi, '24 months'], [/\b3\s*yrs?\b|\bthree\s+years\b/gi, '36 months']] },
    ext: { multi: true, chips: ['Upper 4s', 'Lower 4s', 'Upper 5s', 'Lower 5s', 'Primary teeth ({})', 'Other ({})'],
      snap: [[/\b(?:all\s+)?(?:4|four)\s+(?:4s|first\s+premolars|premolars|bicuspids)\b/gi, 'upper 4s, lower 4s'],
        [/\b(?:upper|U)\s*(?:and|&)\s*(?:lower|L)\s*([45])s\b/gi, 'upper $1s, lower $1s'],
        [/\b(?:upper|U)\s*([45])s\b/gi, 'Upper $1s'], [/\b(?:lower|L)\s*([45])s\b/gi, 'Lower $1s'], [/\b(?:primary|baby)\s+teeth\b/gi, 'primary teeth'],
        [/^(?:none|no extractions?)\b\.?$/i, 'None']] },
    ref: { multi: true, chips: ['Exposure ({})', 'Jaw surgery ({})', 'Speech therapy', 'Restorative ({})'],
      snap: [[/\b(?:surgical\s+)?(?:exposure|expose|exposing)\b/gi, 'exposure'], [/\b(?:jaw|orthognathic)\s+surgery\b|\borthognathic\b/gi, 'jaw surgery'],
        [/\bspeech\s+(?:therapy|therapist|pathologist|pathology)\b/gi, 'speech therapy'], [/\b(?:restorative|restorations?|fillings?|cavities|caries)\b/gi, 'restorative'],
        [/^(?:for|to)\s+/i, ''], [/\b(exposure|restorative)\s+(?:of|on|for)?\s*(?:the\s+)?([UL][RL][1-8A-E](?:\s*(?:,|and|&)\s*[UL][RL][1-8A-E])*)/gi, (m, w, t) => w + ' (' + t.trim().replace(/\s*(?:,|and|&)\s*/g, ', ').replace(/,\s*$/, '') + ')'],
        [/\)\s*(?:and\s+)?(?=[a-z])/gi, '), ']] }
  };
  function snapToOptions(key, text) {
    const o = FIELD_OPTIONS[key];
    if (!o || !o.snap || !text) return text;
    for (const [re, rep] of o.snap) { re.lastIndex = 0; text = text.replace(re, rep); }
    text = text.replace(/\s{2,}/g, ' ').replace(/\s+,/g, ',').replace(/,\s*,/g, ',').trim();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  /* LINE CHECK — what each consult line is expected to contain. Words that don't belong are reported
     so the panel can highlight the line. Nothing is changed or removed: a person decides. */
  const CK_TEETH = '[UL][RL]?[1-8A-E](?:-[1-8A-E])?s?(?:\\/(?:[A-E]|[UL][RL][1-8A-E]))?|(?:[UL]|all)?\\s?[CD]s?-Es|[UL]\\s[CDE]s|Es';
  const CK_SIDE = '[RL]\\s+side|(?:on\\s+)?(?:the\\s+)?(?:right|left)(?:\\s+side)?|both\\s+sides|bilateral(?:ly)?';
  const CK_DEG = 'normal|mild|mod|moderate|severe|slight(?:ly)?';
  const CK_CLASS = 'end-on|full\\s+step|1\\/[24]\\s+cusp|3\\/4\\s+cusp|slight(?:ly)?|class|cl|I{1,3}|div\\s+[12]|' + CK_SIDE;
  const CK_MID = 'on|off(?:\\s+to)?(?:\\s+the)?\\s+(?:right|left)|\\d+(?:\\.\\d+)?mm';
  const CK_BITE = CK_DEG + '|insufficient|\\d+(?:\\.\\d+)?(?:mm|%)';
  const CK_ARCH = 'adequate|mild|mod|moderate|severe|crowding|spacing|\\d+(?:\\.\\d+)?mm';
  const EXPECTED = {
    skel: 'class|cl|I{1,3}|(?:still\\s+)?(?:needs?|waiting(?:\\s+(?:on|for))?|pending)\\s+(?:a\\s+)?ceph|slight(?:ly)?|div\\s+[12]|no\\s+ceph',
    trans: 'normal|narrow(?:\\s+(?:maxilla|mandible))?',
    div: 'normal|(?:normo|hypo|hyper)divergent|slight(?:ly)?',
    dentition: 'early\\s+mixed|late\\s+mixed|mixed|permanent|perm|primary|adult|no\\s+primary\\s+teeth|retained|' + CK_TEETH,
    angle: CK_CLASS, canine: CK_CLASS,
    xb: 'none|no|anterior|posterior|crossbites?|bilateral|right|left|both\\s+sides|(?:with|no)?\\s*functional\\s+shift(?:\\s+\\(?to\\s+the\\s+(?:right|left)\\)?)?|' + CK_TEETH,
    ob: CK_BITE + '|open\\s+bite|deep|impinging', oj: CK_BITE + '|negative|-\\d+(?:\\.\\d+)?mm',
    max: CK_ARCH, mand: CK_ARCH, umid: CK_MID, lmid: CK_MID,
    cos: CK_DEG + '|deep|reverse',
    missing: 'none|no|with\\s+(?:an\\s+)?implants?|implants?|' + CK_TEETH,
    impacted: 'none|no|poss|although|ectopic|' + CK_TEETH,
    oh: 'good|excellent|fair|poor',
    time: '\\d+(?:-\\d+)?\\s+(?:months?|mo|yrs?|years?)'
  };
  // ordinary remarks that may follow the standard answer ("UL3, ULC is still in the mouth")
  const CK_REMARK = /(?<![\w/-])(?:pt|has|have|had|is|are|was|not|yet|still|already|although|but|except|for|close|buccal|crossbite|cxb|with|wear|on|off|of|in|at|all|both|side|tongue\s+thrust|shifts?|maxilla|mandible|right|left|erupt(?:ed|ing)|extracted|out|mouth|wisdom|teeth|tooth|present|space|monitor|until|ready|followed|by|then|eventual(?:ly)?|Ph\s+I{1,2}|a|an|the|so|couldn't\s+check|ceph)(?![\w/-])/gi;
  const CK_RE = {};
  Object.keys(EXPECTED).forEach(k => { CK_RE[k] = new RegExp('(?<![\\w/-])(?:' + EXPECTED[k] + ')(?![\\w/-])', 'gi'); });
  /* returns the words that don't belong on this line ('' = fine) */
  function oddWords(key, value) {
    if (!CK_RE[key] || !value) return '';
    CK_RE[key].lastIndex = 0;
    const text = value.replace(/([\w)])-(?=\s)/g, '$1 ');
    const rest = text.replace(CK_RE[key], ' ');
    if (rest === text) return value.trim(); // nothing standard on this line at all
    return rest.replace(new RegExp('(?<![\\w/-])(?:' + CK_TEETH + ')(?![\\w/-])', 'g'), ' ').replace(CK_REMARK, ' ').replace(/[(),.;:\n]/g, ' ').replace(/(^|\s)(?:and|to)(?=\s|$)/gi, ' ').replace(/\s+/g, ' ').trim();
  }
  /* {odd: [{key, label, words}], blank: [{key, label}]} — blank lines only once the dictation has moved past them */
  function checkNote(tpl, values, heard) {
    // Chrome has written "mod" for "mild": fine when typed, worth a look when it was heard
    const modHeard = /\bmod\b/i.test(heard || '');
    const out = { odd: [], blank: [] };
    if (!needsStart(tpl)) return out;
    let last = -1;
    tpl.fields.forEach((f, i) => { if ((values[f.key] || '').trim()) last = i; });
    const filled = tpl.fields.filter(f => (values[f.key] || '').trim()).length;
    tpl.fields.forEach((f, i) => {
      const v = (values[f.key] || '').trim();
      const words = oddWords(f.key, v) || (modHeard && ['ob', 'oj', 'max', 'mand', 'cos'].includes(f.key) && (v.match(/\bmod\b/i) || [''])[0]);
      if (words) out.odd.push({ key: f.key, label: f.label, words });
      if (!v && !f.optional && i < last && filled >= 5) out.blank.push({ key: f.key, label: f.label });
    });
    return out;
  }

  /* Build the final note text */
  function buildNote(tpl, values, includeEmpty, shortLabels) {
    const lines = [];
    tpl.fields.forEach(f => {
      const v = (values[f.key] || '').trim();
      if (!v && (f.optional || !includeEmpty)) return;
 if (!f.label) { if (v) lines.push(v); return; }
      const sep = f.sep !== undefined ? f.sep : ': ';
      lines.push(((shortLabels && f.short) || f.label) + (v ? sep + v : (sep.trim() ? sep.trim() : '')));
    });
    return lines.join('\n');
  }

  /* Phrases to bias on-device recognition (when the browser supports it) */
  const BIAS_PHRASES = ['NiTi', 'nickel titanium', 'stainless steel', 'TMA', 'sixteen by twenty-two', 'nineteen by twenty-five',
    'seventeen by twenty-five', 'power chain', 'open coil', 'closed coil', 'elastics', 'Class two elastics', 'box elastics',
    'triangle elastics', 'RPE', 'turns', 'separators', 'Herbst', 'Forsus', 'Nance', 'TPA', 'lower lingual holding arch',
    'Hawley', 'Essix', 'debond', 'bracket', 'broken bracket', 'overjet', 'overbite', 'crossbite', 'curve of Spee', 'midline',
    'upper right', 'upper left', 'lower right', 'lower left', 'canine class', 'skeletal class', 'divergence', 'transverse',
    'hyperdivergent', 'hypodivergent', 'dentition', 'mixed dentition', 'TMJ', 'IPR', 'TADs', 'ceph', 'pano', 'IO scan',
    'Ketac', 'Band-Lok', 'Transbond', 'chief complaint', 'last dental visit', 'phase one', 'phase two', 'next visit'];

  /* ------------------------------------------------------------------ */
  /* UI                                                                   */
  /* ------------------------------------------------------------------ */
  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif}
  .od{background:#fff;color:#1d2a33;border:1px solid #cfdbe2;border-radius:12px;box-shadow:0 10px 30px rgba(20,40,60,.18);display:flex;flex-direction:column;overflow:hidden;font-size:13px;height:100%}
  .hd{background:#0f5c6e;color:#fff;padding:8px 10px;display:flex;align-items:center;gap:8px;cursor:move;user-select:none}
  .hd b{font-size:14px;flex:1}
  .hd button{background:transparent;border:0;color:#fff;font-size:16px;cursor:pointer;padding:2px 6px;border-radius:6px}
  .hd button:hover{background:rgba(255,255,255,.15)}
  .tabs{display:flex;flex-wrap:wrap;gap:4px;padding:8px 10px;border-bottom:1px solid #e3ebef;background:#f5f9fb}
  .tabs button{border:1px solid #c6d6de;background:#fff;color:#0f5c6e;border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}
  .tabs button.on{background:#0f5c6e;color:#fff;border-color:#0f5c6e}
  .bar{display:flex;align-items:center;gap:8px;padding:8px 10px;border-bottom:1px solid #e3ebef}
  .mic{width:44px;height:44px;border-radius:50%;border:0;background:#0f5c6e;color:#fff;font-size:20px;cursor:pointer;flex:none}
  .mic.live{background:#d23c3c;animation:pulse 1.4s infinite}
  @keyframes pulse{0%{box-shadow:0 0 0 0 rgba(210,60,60,.5)}70%{box-shadow:0 0 0 10px rgba(210,60,60,0)}100%{box-shadow:0 0 0 0 rgba(210,60,60,0)}}
  .st{flex:1;min-width:0}
  .st .s1{font-weight:600}
  .st .s2{color:#6a7d88;font-style:italic;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  /* the boxes always keep room to type; the lower part scrolls instead, with the main buttons pinned */
  .hd,.tabs,.bar,.gate{flex:none}
  .body{flex:1 1 0;min-height:170px;overflow:auto;padding:6px 10px}
  .f{display:flex;gap:8px;align-items:flex-start;padding:3px 4px;border-radius:8px;border:1px solid transparent}
  .f.on{background:#e8f5f7;border-color:#7fc0cd}
  .f label{flex:none;width:104px;padding-top:6px;font-weight:600;color:#0f5c6e;cursor:pointer;font-size:12px}
  .f label small{display:block;font-weight:400;color:#8a9aa3;font-size:10px}
  .fv{flex:1;min-width:0;display:flex;flex-direction:column;gap:4px}
  .chips{display:none;flex-wrap:wrap;gap:4px}
  .f.on .chips{display:flex}
  .chip{border:1px solid #9cc9d3;background:#f2fafc;color:#0f5c6e;border-radius:999px;padding:2px 8px;font-size:11px;cursor:pointer}
  .chip:hover{background:#dff1f5}
  .f textarea{flex:1;resize:none;border:1px solid #d4e0e6;border-radius:6px;padding:5px 7px;font-size:13px;min-height:28px;line-height:1.35;color:#1d2a33;background:#fff}
  .f textarea:focus{outline:2px solid #7fc0cd;border-color:#7fc0cd}
  .out{flex:0 1 auto;min-height:60px;max-height:50%;overflow:auto;border-top:1px solid #e3ebef;padding:8px 10px;background:#f5f9fb}
  .out>.btns:not(.ai){position:sticky;bottom:-8px;background:#f5f9fb;padding:4px 0;z-index:1}
  .out pre{margin:0 0 8px;max-height:150px;overflow:auto;background:#fff;border:1px solid #d4e0e6;border-radius:6px;padding:7px;white-space:pre-wrap;font-family:ui-monospace,Consolas,monospace;font-size:12px;color:#1d2a33}
  .btns{display:flex;flex-wrap:wrap;gap:6px}
  .btns.ai{margin-top:6px}
  .btns.ai button{border-color:#7a5bb5;color:#5b3f96}
  .f.chk{box-shadow:inset 4px 0 0 #e0a020}
  .checks{margin:6px 0;padding:6px 8px;border:1px solid #e0b040;background:#fff7dd;color:#5c4300;border-radius:6px;font-size:12px;max-height:66px;overflow:auto}
  .checks button{border:0;background:none;color:#5c4300;text-decoration:underline;cursor:pointer;padding:0 2px;font:inherit}
  .edhint{font-size:11px;color:#5b7480;margin:0 0 3px}
  .note{cursor:text}
  .note:focus{outline:2px solid #0f5c6e}
  .gate{margin:6px 10px;padding:8px;border:1px solid #e0b040;background:#fff7dd;color:#5c4300;border-radius:6px;font-size:12px}
  .paste{margin-top:8px}
  .paste textarea{width:100%;min-height:120px;border:1px solid #b9a6dd;border-radius:6px;padding:6px;font-family:ui-monospace,Consolas,monospace;font-size:12px}
  .btns button{border:1px solid #0f5c6e;background:#fff;color:#0f5c6e;border-radius:7px;padding:6px 10px;font-size:12px;cursor:pointer;font-weight:600}
  .btns button.pri{background:#0f5c6e;color:#fff}
  .btns button:hover{filter:brightness(.95)}
  .toast{color:#1d7a43;font-size:12px;margin-top:6px;min-height:15px}
  .set{padding:10px;overflow:auto;flex:1;display:none}
  .set.show{display:block}
  .set h4{margin:12px 0 4px;color:#0f5c6e;font-size:12px;text-transform:uppercase;letter-spacing:.04em}
  .set label{display:flex;gap:6px;align-items:center;margin:4px 0}
  .set textarea{width:100%;min-height:110px;font-family:ui-monospace,Consolas,monospace;font-size:12px;border:1px solid #d4e0e6;border-radius:6px;padding:6px}
  .set select{padding:4px;border-radius:6px;border:1px solid #c6d6de}
  .help{color:#55707d;font-size:12px;line-height:1.45}
  .help code{background:#eef4f7;padding:0 4px;border-radius:4px}
  .hide{display:none!important}
  `;

  const DEFAULT_CUSTOM = [
    '# heard => write   (one per line; edit freely)',
    'nighty => NiTi',
    '# power chain => PC',
    '# open coil spring => OCS',
    '# remove the # at the start of a line to turn it on'
  ].join('\n');

  function loadSettings() {
    const d = { lang: 'en-US', shortLabels: false, midSentence: true, includeEmpty: true, commaJoin: false, onDevice: false, custom: DEFAULT_CUSTOM, templatesJSON: '', waitStart: true, autoTidy: false };
    try { return Object.assign(d, JSON.parse(localStorage.getItem('orthoDictate.settings') || '{}')); } catch (e) { return d; }
  }
  function saveSettings(s) { try { localStorage.setItem('orthoDictate.settings', JSON.stringify(s)); } catch (e) {} }

  function mount(host, opts) {
    opts = opts || {};
    const mode = opts.mode || 'standalone';
    const root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
    const settings = loadSettings();
    let templates = DEFAULT_TEMPLATES;
    if (settings.templatesJSON) { try { templates = JSON.parse(settings.templatesJSON); } catch (e) { templates = DEFAULT_TEMPLATES; } }

    const state = { tpl: null, compiled: null, values: {}, active: null, history: [], want: false, rec: null, waiting: false, skipped: [], heard: [] }; // heard: raw phrases for "Copy transcript", memory only

    root.innerHTML = `<style>${CSS}</style>
    <div class="od">
      <div class="hd" data-drag><b>🦷 Ortho Dictate <small style="font-weight:400;opacity:.75">v${VERSION}</small></b>
        <button data-act="settings" title="Settings & help">⚙</button>
        ${mode === 'userscript' ? '<button data-act="min" title="Hide (Alt+O)">–</button>' : ''}
      </div>
      <div class="main">
        <div class="tabs"></div>
        <div class="bar">
          <button class="mic" data-act="mic" title="Start/stop dictation (Alt+D)">🎙</button>
          <div class="st"><div class="s1">Ready</div><div class="s2">Pick a template, click Mic, say a field name, then dictate.</div></div>
        </div>
      </div>
      <div class="gate hide">
        <div><b>Not writing yet.</b> Starts at “chief complaint”, “last dental visit” or “skeletal class”.</div>
        <div class="btns"><button data-act="startnow">▶ Start now</button><button data-act="useskipped" class="hide" title="If the start words were missed, this puts everything heard so far into the note">↩ Use what was skipped</button></div>
      </div>
      <div class="body main"></div>
      <div class="out main">
        <div class="checks hide"></div>
        <div class="edhint">✏ You can edit the note here or in the boxes above</div>
        <pre class="note" contenteditable="plaintext-only" spellcheck="false" role="textbox" aria-multiline="true" aria-label="Note"></pre>
        <div class="btns">
          ${mode === 'userscript' ? '<button class="pri" data-act="insert" title="Alt+I">⤵ Insert into Smilecloud</button>' : ''}
          <button class="${mode === 'userscript' ? '' : 'pri'}" data-act="copy" title="Alt+C">📋 Copy note</button>
          <button data-act="save">💾 Save .txt</button>
          <button data-act="new">✚ New note</button>
        </div>
        <div class="btns ai">
          <button data-act="tidy" class="hide" title="Uses the AI built into Chrome on this computer — nothing is sent anywhere">✨ Tidy up (on this computer)</button>
          <button data-act="aicopy" title="Copies the note with instructions; paste into Claude.ai or another AI chat">🤖 Copy for AI</button>
          <button data-act="aipaste" title="Bring the AI's cleaned-up note back into the fields">📥 Paste AI result</button>
          <button data-act="transcript" title="Copies exactly what Chrome heard, plus the note, so mistakes can be fixed. Kept in memory only until the next new note">📝 Copy transcript</button>
          <button data-act="undo" title="Undo the last dictated phrase or AI tidy-up">↶ Undo</button>
        </div>
        <div class="paste hide">
          <textarea placeholder="Paste the AI's answer here (Ctrl+V)"></textarea>
          <div class="btns"><button class="pri" data-act="aiapply">Apply to note</button><button data-act="aicancel">Cancel</button></div>
        </div>
        <div class="toast"></div>
      </div>
      <div class="set"></div>
    </div>`;

    const $ = sel => root.querySelector(sel);
    const tabsEl = $('.tabs'), bodyEl = $('.body'), noteEl = $('.note'), toastEl = $('.toast');
    const s1 = $('.s1'), s2 = $('.s2'), micBtn = $('.mic'), setEl = $('.set');

    function toast(msg, bad) { toastEl.textContent = msg; toastEl.style.color = bad ? '#b23030' : '#1d7a43'; clearTimeout(toast.t); toast.t = setTimeout(() => (toastEl.textContent = ''), 5000); }

    function renderTabs() {
      tabsEl.innerHTML = templates.map(t => `<button data-tpl="${t.id}" class="${state.tpl && state.tpl.id === t.id ? 'on' : ''}">${t.name}</button>`).join('');
    }
    function selectTemplate(id, keepValues) {
      const t = templates.find(x => x.id === id) || templates[0];
      state.tpl = t; state.compiled = compileTemplate(t);
      if (!keepValues) {
        state.values = {}; state.history = [];
        t.fields.forEach(f => { if (f.def) state.values[f.key] = f.def; });
      }
      state.active = (t.fields.find(f => !f.def) || t.fields[0]).key;
      if (!keepValues) { state.heard = []; state.skipped = []; state.waiting = settings.waitStart && needsStart(t); }
      else if (!needsStart(t) || !settings.waitStart) state.waiting = false;
      renderGate();
      renderTabs(); renderFields(); renderNote();
    }
    function renderFields() {
      bodyEl.innerHTML = state.tpl.fields.map(f => `
        <div class="f ${state.active === f.key ? 'on' : ''}" data-key="${f.key}">
          <label data-key="${f.key}">${f.label || 'Text'}<small>say “${(f.aliases || []).find(x => typeof x === 'string') || ''}”</small></label>
          <div class="fv"><textarea data-key="${f.key}" rows="1"></textarea>
          ${FIELD_OPTIONS[f.key] && FIELD_OPTIONS[f.key].chips ? '<div class="chips">' + FIELD_OPTIONS[f.key].chips.map(c => '<button class="chip" data-chip="' + c.replace(/"/g, '&quot;') + '" data-ck="' + f.key + '">' + c.replace(/^\+/, '+ ').replace('{}', '…') + '</button>').join('') + '</div>' : ''}</div>
        </div>`).join('');
      bodyEl.querySelectorAll('textarea').forEach(ta => { ta.value = state.values[ta.dataset.key] || ''; autosize(ta); });
    }
    function autosize(ta) { ta.style.height = 'auto'; ta.style.height = Math.max(28, ta.scrollHeight + 2) + 'px'; }
    function setActive(key) {
      state.active = key;
      bodyEl.querySelectorAll('.f').forEach(el => el.classList.toggle('on', el.dataset.key === key));
      const el = bodyEl.querySelector(`.f[data-key="${key}"]`);
      if (el) el.scrollIntoView({ block: 'nearest' });
    }
    function updateField(key) {
      const ta = bodyEl.querySelector(`textarea[data-key="${key}"]`);
      if (ta) { ta.value = state.values[key] || ''; autosize(ta); }
      renderNote();
    }
    function renderNote() { noteEl.textContent = buildNote(state.tpl, state.values, settings.includeEmpty, settings.shortLabels); renderChecks(); }
    function renderChecks() {
      const c = checkNote(state.tpl, state.values, state.heard.filter(h => !h.skipped).map(h => h.text).join(' ')), odd = new Set(c.odd.map(o => o.key));
      bodyEl.querySelectorAll('.f').forEach(el => el.classList.toggle('chk', odd.has(el.dataset.key)));
      const link = (x, extra) => '<button data-go="' + escapeHtml(x.key) + '">' + escapeHtml(x.label) + '</button>' + (extra ? ' (“' + escapeHtml(extra) + '”)' : '');
      const box = $('.checks');
      box.innerHTML = [c.odd.length ? '<b>Please check:</b> ' + c.odd.map(o => link(o, o.words)).join(', ') : '', c.blank.length ? '<b>Still blank:</b> ' + c.blank.map(b => link(b)).join(', ') : ''].filter(Boolean).join('<br>');
      box.classList.toggle('hide', !box.innerHTML);
    }
    function noteText() { return buildNote(state.tpl, state.values, settings.includeEmpty, settings.shortLabels); }

    function applyChip(key, chip) {
      const fo = FIELD_OPTIONS[key] || {};
      const add = chip.startsWith('+');
      let v = chip.replace(/^\+/, '');
      v = (fo.chipVal && fo.chipVal[v]) || v;
      const prev = (state.values[key] || '').trim();
      state.history.push({ values: Object.assign({}, state.values), active: state.active });
      let next;
      if ((add || fo.multi) && prev && !/^none$/i.test(prev) && /^[A-Z][a-z]/.test(v)) v = v.charAt(0).toLowerCase() + v.slice(1);
      if (add) next = prev ? prev.replace(/[,.;]\s*$/, '') + ', ' + v : v;
      else if (fo.multi && prev && !/^none$/i.test(prev) && !/^none$/i.test(v)) next = prev.replace(/[,.;]\s*$/, '') + ', ' + v;
      else next = v;
      const cur = next.indexOf('{}');
      state.values[key] = next.replace('{}', '');
      state.active = key; refreshAll();
      const ta = bodyEl.querySelector('textarea[data-key="' + key + '"]');
      if (ta) { ta.focus(); const pos = cur >= 0 ? cur : ta.value.length; ta.setSelectionRange(pos, pos); }
    }

    function refreshAll() {
      bodyEl.querySelectorAll('textarea[data-key]').forEach(ta => { ta.value = state.values[ta.dataset.key] || ''; autosize(ta); });
      setActive(state.active); renderNote();
    }
    function renderGate() {
      $('.gate').classList.toggle('hide', !state.waiting);
      $('[data-act="useskipped"]').classList.toggle('hide', !state.skipped.length);
    }
    function listenHint() { return state.waiting ? 'Waiting for “chief complaint”, “last dental visit” or “skeletal class”.' : 'Say a field name (e.g. “overjet”), then dictate. “Next” moves on.'; }
    function openGate(useSkipped) {
      const held = state.skipped; state.waiting = false;
      if (useSkipped) state.heard.forEach(h => { h.skipped = false; }); state.skipped = []; renderGate();
      if (useSkipped) held.forEach(handleSegment);
      if (state.want) status('Listening…', listenHint());
    }
    function handleSegment(raw) {
      const custom = parseCustom(settings.custom).filter(p => !p[0].startsWith('#'));
      if (state.waiting) {
        if (CMD.stop.test(raw.trim())) return stopListening();
        const from = findStart(raw, custom, state.skipped[state.skipped.length - 1]);
        if (from === null) { state.skipped.push(raw); renderGate(); return; } // kept in memory only, until the note starts
        openGate(false); raw = from;
      }
      const effects = applySegment(raw, state.tpl, state.compiled, state,
        { midSentence: settings.midSentence, commaJoin: settings.commaJoin, custom });
      refreshAll();
      for (const e of effects) {
        if (e === 'undo') toast('Removed last phrase');
        else if (e === 'stop') stopListening();
        else if (e === 'copy') doCopy();
        else if (e === 'insert') doInsert();
      }
    }

    /* ---- speech ---- */
    const SR = global.SpeechRecognition || global.webkitSpeechRecognition;
    function status(a, b) { s1.textContent = a; if (b !== undefined) s2.textContent = b; }
    /* keep the screen on while dictating (phones/laptops sleep otherwise, which stops the mic) */
    let wakeLock = null, lastHeard = 0, silenceTimer = null, silenceShown = false;
    async function keepAwake() {
      try { if (navigator.wakeLock && !wakeLock) { wakeLock = await navigator.wakeLock.request('screen'); wakeLock.addEventListener('release', () => { wakeLock = null; }); } } catch (e) {}
    }
    function letSleep() { try { if (wakeLock) wakeLock.release(); } catch (e) {} wakeLock = null; }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible' && state.want) { keepAwake(); if (!micBtn.classList.contains('live')) try { spawn(); } catch (e) {} }
    });
    /* warn when the mic is on but nothing at all is coming through */
    function startSilenceWatch() {
      lastHeard = Date.now(); silenceShown = false; clearInterval(silenceTimer);
      silenceTimer = setInterval(() => {
        if (!state.want) return clearInterval(silenceTimer);
        if (!silenceShown && Date.now() - lastHeard > 10000) {
          silenceShown = true;
          status('Not hearing anything', 'Check the mic is on and not muted or blocked (phone: swipe down → Microphone access; computer: the input device in Sound settings).');
        }
      }, 2000);
    }
    function heard() { lastHeard = Date.now(); if (silenceShown) { silenceShown = false; status('Listening…', listenHint()); } }

    async function startListening() {
      if (SR) { keepAwake(); startSilenceWatch(); }
      if (!SR) { status('Not supported', 'Use Google Chrome or Microsoft Edge for dictation.'); return; }
      state.want = true;
      if (settings.onDevice && SR.available) {
        try {
          const o = { langs: [settings.lang], processLocally: true };
          const av = await SR.available(o);
          if (av === 'downloadable' || av === 'downloading') { status('Downloading on-device model…', 'One-time download; keep this open.'); await SR.install(o); }
          else if (av === 'unavailable') { toast('On-device speech not available for ' + settings.lang + ' — using standard recognition.', true); }
        } catch (e) { /* fall back silently */ }
      }
      spawn();
    }
    function spawn() {
      const rec = new SR();
      rec.lang = settings.lang; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
      if (settings.onDevice && 'processLocally' in rec) {
        try { rec.processLocally = true; } catch (e) {}
        if (global.SpeechRecognitionPhrase) { try { rec.phrases = BIAS_PHRASES.map(p => new global.SpeechRecognitionPhrase(p, 3.0)); } catch (e) {} }
      }
      rec.onstart = () => { micBtn.classList.add('live'); if (!silenceShown) status('Listening…', listenHint()); };
      rec.onresult = e => {
        heard();
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const r = e.results[i];
          if (r.isFinal) {
            const h = { text: r[0].transcript.trim() }; // logged before it is handled, so nothing is missed
            if (h.text) state.heard.push(h);
            const waited = state.waiting;
            handleSegment(r[0].transcript);
            h.skipped = waited && state.waiting;
          } else interim += r[0].transcript;
        }
        s2.textContent = state.waiting ? (interim ? '(not written) … ' + interim : listenHint()) : interim ? '… ' + interim : 'Listening…';
      };
      rec.onerror = e => {
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') { state.want = false; status('Microphone blocked', 'Allow microphone access for this site (lock icon in address bar).'); }
        else if (e.error === 'language-not-supported' && settings.onDevice) { settings.onDevice = false; saveSettings(settings); toast('On-device model not available; switched to standard recognition.', true); }
        else if (e.error === 'network') status('Network error', 'Standard recognition needs internet. Retrying…');
        else if (e.error !== 'no-speech' && e.error !== 'aborted') status('Error: ' + e.error);
      };
      rec.onend = () => {
        if (state.want) setTimeout(() => { if (state.want) try { spawn(); } catch (e) {} }, 250);
        else { micBtn.classList.remove('live'); status('Stopped', 'Click the mic (or Alt+D) to continue.'); if (settings.autoTidy && aiStatus === 'available') doTidy(true); }
      };
      state.rec = rec;
      try { rec.start(); } catch (e) { status('Could not start', String(e.message || e)); }
    }
    function stopListening() { state.want = false; clearInterval(silenceTimer); letSleep(); if (state.rec) try { state.rec.stop(); } catch (e) {} micBtn.classList.remove('live'); status('Stopped', 'Click the mic (or Alt+D) to continue.'); }
    function toggleMic() { state.want ? stopListening() : startListening(); }

    /* ---- output ---- */
    async function copyText(t) {
      try { await navigator.clipboard.writeText(t); return true; } catch (e) {
        const ta = document.createElement('textarea'); ta.dataset.odTemp = '1'; ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy'); } catch (_) {}
        ta.remove(); return ok;
      }
    }
    async function doTranscript() {
      if (!state.heard.length) return toast('Nothing dictated yet in this note', true);
      const t = 'ORTHO DICTATE v' + VERSION + ' (' + state.tpl.name + ')\n\nWHAT CHROME HEARD (one line per pause):\n' +
        state.heard.map(h => '- ' + (h.skipped ? '[before start, not written] ' : '') + h.text).join('\n') + '\n\nNOTE AS IT IS NOW:\n' + noteText();
      const ok = await copyText(t);
      toast(ok ? 'Transcript and note copied. Remove any names before sharing it.' : 'Copy failed', !ok);
    }
    async function doCopy() { const ok = await copyText(noteText()); toast(ok ? 'Note copied — paste with Ctrl+V' : 'Copy failed — select the preview text and copy manually', !ok); }
    async function doInsert() {
      const t = noteText();
      if (!opts.insert) return doCopy();
      const r = opts.insert(t);
      await copyText(t);
      if (r === true) toast('Inserted into note ✔ (also copied to clipboard)');
      else toast(r || 'Click inside the Smilecloud note box first, then press Insert. (Note is on your clipboard — Ctrl+V works too.)', true);
    }
    /* ---- AI tidy-up ---- */
    const pasteBox = $('.paste'), pasteTa = $('.paste textarea'), tidyBtn = $('[data-act="tidy"]');
    const AI_OPTS = { expectedInputs: [{ type: 'text', languages: ['en'] }], expectedOutputs: [{ type: 'text', languages: ['en'] }] };
    let aiStatus = 'unavailable';
    (async () => {
      try {
        if (!global.LanguageModel) return;
        const a = await global.LanguageModel.availability(AI_OPTS);
        aiStatus = a || 'unavailable';
        if (a && a !== 'unavailable') tidyBtn.classList.remove('hide');
      } catch (e) {}
    })();
    function applyTidied(text) {
      const filled = state.tpl.fields.filter(f => (state.values[f.key] || '').trim()).length;
      const { values, found } = parseNote(state.tpl, text);
      if (!found || found < Math.ceil(filled * 0.5)) { toast('The AI answer didn\'t keep the note\'s labels, so nothing was changed.', true); return false; }
      state.history.push({ values: Object.assign({}, state.values), active: state.active });
      state.tpl.fields.forEach(f => { if (f.key in values) state.values[f.key] = values[f.key]; });
      refreshAll();
      toast('Tidied ✔ — please read it over. ↶ Undo goes back.');
      return true;
    }
    /* Chrome's own AI, on this computer. Only the free-text lines, one at a time; a line whose teeth, numbers,
       sides, options or appliances would change is left exactly as dictated. */
    async function doTidy(auto) {
      if (!global.LanguageModel || tidyBtn.disabled) return;
      const todo = state.tpl.fields.filter(f => TIDY_KEYS.includes(f.key) && (state.values[f.key] || '').trim().split(/\s+/).length > 5).map(f => ({ key: f.key, label: f.label, text: state.values[f.key] }));
      if (!todo.length) { if (!auto) toast('Nothing to tidy: the longer lines are already short.'); return; }
      const heard = state.heard;
      tidyBtn.disabled = true; const label = tidyBtn.textContent; tidyBtn.textContent = '✨ Tidying…';
      try {
        const session = await global.LanguageModel.create(Object.assign({
          initialPrompts: [{ role: 'system', content: TIDY_PROMPT }],
          monitor(m) { m.addEventListener('downloadprogress', e => toast('Downloading Chrome\'s AI model (one time)… ' + Math.round((e.loaded || 0) * 100) + '%')); }
        }, AI_OPTS));
        aiStatus = 'available';
        const before = { values: Object.assign({}, state.values), active: state.active }, done = [], kept = [];
        for (const l of todo) {
          const one = session.clone ? await session.clone() : session; // each line on its own
          const out = safeTidy(l.text, await one.prompt(l.label + ': ' + l.text).then(t => t.replace(new RegExp('^\\s*' + escapeRe(l.label) + '\\s*:\\s*', 'i'), '')));
          if (one !== session) try { one.destroy(); } catch (e) {}
          if (state.heard !== heard) return; // a new note was started meanwhile
          if (state.values[l.key] !== l.text) continue; // edited or dictated meanwhile
          if (out) { state.values[l.key] = out; done.push(l.label); } else kept.push(l.label);
        }
        try { session.destroy(); } catch (e) {}
        if (done.length) { state.history.push(before); refreshAll(); toast('Tidied: ' + done.join(', ') + '. Please read it over. ↶ Undo goes back.'); }
        else if (!auto) toast('Left as dictated: ' + (kept.join(', ') || 'nothing to change') + '.');
      } catch (e) {
        if (!auto) toast('Chrome\'s built-in AI could not run here (' + (e.message || e) + '). Use 🤖 Copy for AI instead.', true);
      } finally { tidyBtn.disabled = false; tidyBtn.textContent = label; }
    }
    async function doAiCopy() {
      const ok = await copyText(AI_PROMPT + '\n\nNOTE:\n' + noteText());
      toast(ok ? 'Copied. Paste it into Claude.ai (or another AI chat), copy its answer, then click 📥 Paste AI result.' : 'Copy failed', !ok);
    }
    async function doAiPaste() {
      pasteBox.classList.remove('hide');
      pasteTa.value = '';
      try { const t = await navigator.clipboard.readText(); if (t && /:/.test(t)) pasteTa.value = t; } catch (e) {}
      pasteTa.focus();
    }
    function doUndo() {
      const h = state.history.pop();
      if (!h) return toast('Nothing to undo', true);
      state.values = h.values; state.active = h.active; refreshAll(); toast('Undone');
    }

    function doSave() {
      const blob = new Blob([noteText()], { type: 'text/plain' });
      const a = document.createElement('a');
      const d = new Date();
      a.href = URL.createObjectURL(blob);
      a.download = `${state.tpl.name.replace(/\s+/g, '_')}_${d.toISOString().slice(0, 16).replace(/[:T]/g, '-')}.txt`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    }

    /* ---- settings ---- */
    function renderSettings() {
      setEl.innerHTML = `
        <h4>Recognition</h4>
        <label>Language/accent <select data-s="lang">
          ${[['en-US', 'English (US)'], ['en-GB', 'English (UK)'], ['en-CA', 'English (Canada)'], ['en-AU', 'English (Australia)'], ['en-ZA', 'English (S. Africa)'], ['en-IN', 'English (India)'], ['en-IL', 'English (Israel)']]
            .map(([v, n]) => `<option value="${v}" ${settings.lang === v ? 'selected' : ''}>${n}</option>`).join('')}
        </select></label>
        <label><input type="checkbox" data-s="onDevice" ${settings.onDevice ? 'checked' : ''}> On-device recognition when available (audio stays on this computer; Chrome downloads a model once; best with English US)</label>
        <label><input type="checkbox" data-s="midSentence" ${settings.midSentence ? 'checked' : ''}> Recognize field names without pausing, in any order (the note is always printed in template order)</label>
        <label><input type="checkbox" data-s="commaJoin" ${settings.commaJoin ? 'checked' : ''}> Put a comma between phrases (each pause = new phrase)</label>
        <label><input type="checkbox" data-s="waitStart" ${settings.waitStart ? 'checked' : ''}> Consult: don't write anything until I say “chief complaint”, “last dental visit” or “skeletal class”</label>
        <h4>Automatic cleanup</h4>
        <label><input type="checkbox" data-s="autoTidy" ${settings.autoTidy ? 'checked' : ''} ${aiStatus === 'unavailable' ? 'disabled' : ''}> Tidy the longer lines by itself when I stop the mic (Chief Complaint, Treatment Plan, Next Visit, Notes)</label>
        <div class="help">${aiStatus === 'unavailable' ? 'Not available: this computer or this version of Chrome does not have the built-in AI.' : aiStatus === 'available' ? 'Ready on this computer. Nothing leaves it.' : 'Available after a one-time download: click ✨ Tidy up once with a note open.'}</div>
        <h4>Note</h4>
        <label><input type="checkbox" data-s="shortLabels" ${settings.shortLabels ? 'checked' : ''}> Short headings in the note (CC, LDV, OB, OJ, U Midline, OH, Tx, TxP, NV, E, BB, U, L)</label>
        <label><input type="checkbox" data-s="includeEmpty" ${settings.includeEmpty ? 'checked' : ''}> Keep empty fields as blank labels (e.g. “Crossbite:”)</label>
        <h4>Custom words  <span style="text-transform:none;font-weight:400">— <code>heard =&gt; write</code></span></h4>
        <textarea data-s="custom">${escapeHtml(settings.custom)}</textarea>
        <h4>Templates (advanced)</h4>
        <div class="help">Edit labels, spoken names, or add a template. Leave blank to use the built-in set.</div>
        <textarea data-s="templatesJSON" placeholder="(built-in templates)">${escapeHtml(settings.templatesJSON)}</textarea>
        <div class="btns" style="margin-top:6px"><button data-act="loadtpl">Load built-in templates to edit</button><button data-act="resettpl">Reset templates</button></div>
        <h4>Voice commands</h4>
        <div class="help">
          <b>Field name</b> at the start of a phrase jumps there (pause briefly first): “overjet … 3 millimeters”.<br>
          <code>next</code> / <code>previous</code> · <code>scratch that</code> · <code>clear field</code> · <code>new line</code> · <code>period</code> · <code>comma</code> · <code>copy note</code> · <code>insert note</code> · <code>stop listening</code><br>
          <b>Teeth:</b> “upper right two” → UR2 · “lower left primary second molar” → LLE · “upper six to six” → U6-6 · “upper and lower seven to seven” → U/L 7-7<br>
          <b>Wires:</b> “sixteen by twenty-two NiTi” → .016x.022 NiTi · “oh one four nitinol” → .014 NiTi · “nineteen by twenty-five stainless” → .019x.025 SS<br>
          <b>Elastics:</b> “class two elastics quarter inch three and a half ounce” → Class II elastics 1/4" 3.5 oz<br>
          <b>Other:</b> “three millimeters” → 3mm · “fifty percent” → 50% · “six weeks” → 6 wks · “half cusp” → 1/2 cusp · “phase one” → Ph I<br>
          <b>Shortcuts:</b> Alt+D mic · Alt+C copy ${mode === 'userscript' ? '· Alt+I insert · Alt+O show/hide' : ''}
        </div>
        <div class="btns" style="margin-top:10px"><button class="pri" data-act="settings">Done</button></div>`;
    }
    function escapeHtml(s) { return String(s || '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])); }
    function toggleSettings() {
      const show = !setEl.classList.contains('show');
      if (show) renderSettings();
      else {
        // apply template JSON if changed
        let t = DEFAULT_TEMPLATES;
        if (settings.templatesJSON.trim()) { try { t = JSON.parse(settings.templatesJSON); } catch (e) { toast('Template JSON has an error — using built-in templates', true); } }
        templates = t; selectTemplate(state.tpl.id, true);
      }
      setEl.classList.toggle('show', show);
      root.querySelectorAll('.main').forEach(el => el.classList.toggle('hide', show));
      if (show) $('.gate').classList.add('hide'); else renderGate();
    }

    /* ---- events ---- */
    root.addEventListener('click', e => {
      const chip = e.target.closest('[data-chip]');
      if (chip) { applyChip(chip.dataset.ck, chip.dataset.chip); return; }
      const go = e.target.closest('[data-go]');
      if (go) { const ta = bodyEl.querySelector('textarea[data-key="' + go.dataset.go + '"]'); if (ta) { setActive(go.dataset.go); ta.focus(); } return; }
      const el = e.target.closest('[data-act],[data-tpl],label[data-key]');
      if (!el) return;
      if (el.dataset.tpl) {
        const hasText = Object.entries(state.values).some(([k, v]) => v && !(state.tpl.fields.find(f => f.key === k) || {}).def);
        if (hasText && !confirm('Switch template? The current note will be cleared (copy it first if needed).')) return;
        return selectTemplate(el.dataset.tpl);
      }
      if (el.dataset.key) return setActive(el.dataset.key);
      const act = el.dataset.act;
      if (act === 'mic') toggleMic();
      else if (act === 'startnow') openGate(false);
      else if (act === 'useskipped') openGate(true);
      else if (act === 'copy') doCopy();
      else if (act === 'transcript') doTranscript();
      else if (act === 'insert') doInsert();
      else if (act === 'save') doSave();
      else if (act === 'tidy') doTidy();
      else if (act === 'aicopy') doAiCopy();
      else if (act === 'aipaste') doAiPaste();
      else if (act === 'aiapply') { if (applyTidied(pasteTa.value)) pasteBox.classList.add('hide'); }
      else if (act === 'aicancel') pasteBox.classList.add('hide');
      else if (act === 'undo') doUndo();
      else if (act === 'new') { if (confirm('Start a new note? Current text will be cleared.')) selectTemplate(state.tpl.id); }
      else if (act === 'settings') toggleSettings();
      else if (act === 'min' && opts.onMinimize) opts.onMinimize();
      else if (act === 'loadtpl') { settings.templatesJSON = JSON.stringify(DEFAULT_TEMPLATES, null, 1); saveSettings(settings); renderSettings(); }
      else if (act === 'resettpl') { settings.templatesJSON = ''; saveSettings(settings); renderSettings(); }
    });
    const focusField = el => { const k = el && el.dataset && el.dataset.key; if (k && el.tagName === 'TEXTAREA') setActive(k); };
    root.addEventListener('focusin', e => focusField(e.target));
    /* typing straight into the finished note updates the boxes above */
    let noteEdited = false;
    noteEl.addEventListener('input', () => {
      if (!noteEdited) { state.history.push({ values: Object.assign({}, state.values), active: state.active }); noteEdited = true; }
      state.values = readEditedNote(state.tpl, noteEl.textContent);
      bodyEl.querySelectorAll('textarea[data-key]').forEach(ta => { ta.value = state.values[ta.dataset.key] || ''; autosize(ta); });
      renderChecks();
    });
    noteEl.addEventListener('blur', () => { if (noteEdited) { noteEdited = false; renderNote(); } });
    root.addEventListener('input', e => {
      const t = e.target;
      if (t.tagName === 'TEXTAREA' && t.dataset.key) { state.values[t.dataset.key] = t.value; autosize(t); renderNote(); }
    });
    root.addEventListener('change', e => {
      const ft = e.target;
      if (ft.tagName === 'TEXTAREA' && ft.dataset.key && ft.value.trim()) {
        const f = state.tpl.fields.find(x => x.key === ft.dataset.key);
        const custom = parseCustom(settings.custom).filter(p => !p[0].startsWith('#'));
        let v = ft.value.split('\n').map(line => line.trim() ? normalize(preFix(line, custom), custom) : line).join('\n');
        v = snapToOptions(ft.dataset.key, postField(f, v));
        if (v && v !== ft.value) { state.values[ft.dataset.key] = v; ft.value = v; autosize(ft); renderNote(); }
        return;
      }
      const t = e.target, k = t.dataset && t.dataset.s;
      if (!k) return;
      settings[k] = t.type === 'checkbox' ? t.checked : t.value;
      saveSettings(settings);
      if (k === 'includeEmpty' || k === 'shortLabels') renderNote();
      if ((k === 'lang' || k === 'onDevice') && state.want) { stopListening(); setTimeout(startListening, 300); }
    });
    global.addEventListener('keydown', e => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return;
      const k = e.key.toLowerCase();
      if (k === 'd') { e.preventDefault(); toggleMic(); }
      else if (k === 'c') { e.preventDefault(); doCopy(); }
      else if (k === 'i' && mode === 'userscript') { e.preventDefault(); doInsert(); }
    }, true);

    selectTemplate(templates[0].id);
    return { root, focusField, toggleMic, getNote: noteText, selectTemplate };
  }

  global.OrthoDictate = { FIELD_OPTIONS, snapToOptions, mount, normalize, postField, applySegment, preFix, oddWords, checkNote, findStart, needsStart, parseNote, readEditedNote, factsOf, safeTidy, AI_PROMPT, routeSegment, compileTemplate, buildNote, DEFAULT_TEMPLATES, parseCustom };
})(typeof window !== 'undefined' ? window : globalThis);
(function () {
  'use strict';
  if (window.__orthoDictateLoaded) return; window.__orthoDictateLoaded = true;
  let lastTarget = null, lastRange = null;
  const isEditable = el => el && !(el.dataset && el.dataset.odTemp) && (el.tagName === 'TEXTAREA' ||
    (el.tagName === 'INPUT' && /^(text|search|)$/i.test(el.type || '')) || el.isContentEditable);

  const host = document.createElement('div');
  host.id = 'ortho-dictate-host';
  Object.assign(host.style, { position: 'fixed', right: '16px', bottom: '16px', width: '430px', height: '820px',
    maxHeight: 'calc(100vh - 32px)', zIndex: 2147483646, pointerEvents: 'auto' });
  const launcher = document.createElement('button');
  launcher.textContent = '🦷 Dictate';
  Object.assign(launcher.style, { position: 'fixed', right: '16px', bottom: '16px', zIndex: 2147483646, display: 'none',
    background: '#0f5c6e', color: '#fff', border: '0', borderRadius: '999px', padding: '10px 16px', font: '600 14px Segoe UI,Arial,sans-serif',
    boxShadow: '0 6px 18px rgba(0,0,0,.25)', cursor: 'pointer' });
  document.body.appendChild(host); document.body.appendChild(launcher);

  const show = v => { host.style.display = v ? 'block' : 'none'; launcher.style.display = v ? 'none' : 'block'; try { localStorage.setItem('orthoDictate.hidden', v ? '0' : '1'); } catch (e) {} };
  launcher.onclick = () => show(true);

  // remember the last note box the user clicked in Smilecloud
  document.addEventListener('focusin', e => {
    const el = (e.composedPath && e.composedPath()[0]) || e.target;
    if (el === host || host.contains(el) || (e.composedPath && e.composedPath().includes(host))) return;
    if (isEditable(el)) lastTarget = el;
  }, true);
  document.addEventListener('selectionchange', () => {
    const sel = document.getSelection();
    if (!sel || !sel.rangeCount || !lastTarget || !lastTarget.isContentEditable) return;
    if (lastTarget.contains(sel.anchorNode)) lastRange = sel.getRangeAt(0).cloneRange();
  });

  function insert(text) {
    const el = lastTarget;
    if (!el || !document.contains(el)) return false;
    el.focus();
    if (el.isContentEditable) {
      const sel = document.getSelection();
      if (lastRange) { sel.removeAllRanges(); sel.addRange(lastRange); }
      else { const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); sel.removeAllRanges(); sel.addRange(r); }
      let ok = false;
      try { ok = document.execCommand('insertText', false, text); } catch (e) {}
      if (!ok) { el.dispatchEvent(new InputEvent('beforeinput', { inputType: 'insertFromPaste', data: text, bubbles: true, cancelable: true })); return 'Could not type into this box — the note is on your clipboard, press Ctrl+V.'; }
      return true;
    }
    const start = el.selectionStart ?? el.value.length, end = el.selectionEnd ?? el.value.length;
    try { el.setSelectionRange(start, end); } catch (e) {}
    let ok = false;
    try { ok = document.execCommand('insertText', false, text); } catch (e) {}
    if (!ok) {
      const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
      const setter = Object.getOwnPropertyDescriptor(proto, 'value').set;
      setter.call(el, el.value.slice(0, start) + text + el.value.slice(end));
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
    }
    return true;
  }

  const app = window.OrthoDictate.mount(host, { mode: 'userscript', insert, onMinimize: () => show(false) });

  // Typing and clicks inside the panel stay inside it. Otherwise page shortcuts can swallow letters, and an
  // open pop-up can pull the cursor back. (mousemove/mouseup are left alone: dragging needs them.)
  ['keydown', 'keypress', 'keyup', 'beforeinput', 'input', 'paste', 'copy', 'cut', 'pointerdown', 'mousedown', 'touchstart', 'click', 'focusin']
    .forEach(t => host.addEventListener(t, e => e.stopPropagation()));
  window.addEventListener('focusin', e => {
    const p = e.composedPath ? e.composedPath() : [];
    if (p.includes(host)) { e.stopImmediatePropagation(); app.focusField(p[0]); }
  }, true);

  // drag by header
  const hd = app.root.querySelector('[data-drag]');
  hd.addEventListener('mousedown', e => {
    if (e.target.closest('button')) return;
    const r = host.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
    const mv = ev => { host.style.left = Math.max(0, ev.clientX - dx) + 'px'; host.style.top = Math.max(0, ev.clientY - dy) + 'px'; host.style.right = 'auto'; host.style.bottom = 'auto'; };
    const up = () => { document.removeEventListener('mousemove', mv); document.removeEventListener('mouseup', up); };
    document.addEventListener('mousemove', mv); document.addEventListener('mouseup', up);
  });
  window.addEventListener('keydown', e => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'o') { e.preventDefault(); show(host.style.display === 'none'); }
  }, true);
  let hidden = false; try { hidden = localStorage.getItem('orthoDictate.hidden') === '1'; } catch (e) {}
  show(!hidden);
})();
