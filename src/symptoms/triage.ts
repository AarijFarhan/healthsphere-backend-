// A rule-based safety check on keywords. It is not AI, not a diagnosis and not a
// disease prediction. It errs on the side of "urgent", so "no chest pain" also matches.
// A "routine" result only means that no listed keyword was found.

const RED_FLAGS: RegExp[] = [
  /chest\s+(pain|pressure|tightness)/,
  /short(ness)?\s+of\s+breath|breathless/,
  /(trouble|difficulty|hard|struggling)\s+(in\s+|with\s+|to\s+)?breath/,
  /(can'?t|cannot|can\s+not)\s+breathe/,
  /(severe|worst|sudden)\s+(\w+\s+)?headache/,
  /confus(ed|ion)/,
  /one[\s-]sided\s+(weakness|numbness)|(weakness|numbness)\s+(on|in)\s+one\s+side/,
  /face\s+droop|facial\s+droop|slurred\s+speech|paralysis/,
  /\bstroke\b/,
  /bleeding|(coughing|vomiting|throwing)\s+(up\s+)?blood|blood\s+in\s+(the\s+|my\s+)?(stool|urine|vomit)/,
  /faint(ed|ing)|passed\s+out|unconscious|seizure/,
  /suicid|want\s+to\s+die|kill\s+myself/,
  /anaphylaxis|throat\s+(is\s+)?swell|swelling\s+of\s+(the\s+)?throat/,
  // Roman Urdu
  /(seene|seenay|sine)\s+(mein|me|main)\s+dard/,
  /(saans|sans)\s+(nahi|nahin|nhi|(lene\s+(mein|me|main)\s+)?(dushwari|takleef|mushkil))/,
  /(shadeed|shadid|bohat\s+tez)\s+sar\s*dard/,
  /be\s?hosh/,
  /khoon\s+(beh|behna|nikal|aa)/,
  /khud\s*kushi/,
  // Urdu
  /سینے\s+میں\s+درد/,
  /سانس\s+(نہیں|لینے\s+میں\s+(دشواری|تکلیف|مشکل))/,
  /شدید\s+سر\s*درد/,
  /بے\s*ہوش/,
  /خون\s+(بہ|نکل|آ)/,
  /فالج|خود\s*کشی/,
];

const ADVICE = {
  urgent: 'A warning sign was found. Seek medical care now: call your local emergency services or go to the nearest emergency room. This is not a diagnosis.',
  routine: 'No red-flag keywords were found. This is not a diagnosis. See a doctor if your symptoms continue or get worse, and get urgent care if you feel seriously unwell.',
};

const TRIAGE_TEXT = {
  urgent: 'Rule-based check: seek urgent care',
  routine: 'Rule-based check: no red-flag keywords found. This is not a diagnosis.',
};

export function triageSymptoms(symptoms: string[], notes = '') {
  const text = [...symptoms, notes].join(' | ').toLowerCase().replace(/[’‘]/g, "'");
  const level: 'urgent' | 'routine' = RED_FLAGS.some((pattern) => pattern.test(text)) ? 'urgent' : 'routine';
  return { level, advice: ADVICE[level], basis: 'rule-based' as const, summary: TRIAGE_TEXT[level] };
}
