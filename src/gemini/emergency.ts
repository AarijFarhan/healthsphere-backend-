// A fixed safety net that does not depend on the AI noticing an emergency.
// It errs on the side of showing the note, so "no chest pain" also matches.
const RED_FLAGS: RegExp[] = [
  /chest\s+pain/,
  /(can'?t|cannot|can\s+not)\s+breathe/,
  /(trouble|difficulty)\s+breathing/,
  /\bstroke\b/,
  /suicid/,
  /want\s+to\s+die/,
  /kill\s+myself/,
  /severe\s+bleeding/,
  // Roman Urdu
  /(seene|seenay|sine)\s+(mein|me|main)\s+dard/,
  /(saans|sans)\s+(nahi|nahin|nhi)/,
  /khud\s*kushi/,
  // Urdu
  /سینے\s+میں\s+درد/,
  /سانس\s+نہیں/,
  /خود\s*کشی/,
];

export const EMERGENCY_NOTE = `⚠️ **This may be an emergency.** Call your local emergency services now or go to the nearest emergency room. If you are thinking about harming yourself, contact emergency services immediately and stay with someone you trust. Do not wait for a reply from this app.

⚠️ **یہ ہنگامی صورتحال ہو سکتی ہے۔** فوراً اپنی مقامی ایمرجنسی سروس کو کال کریں یا قریبی ایمرجنسی روم جائیں۔ اگر آپ خود کو نقصان پہنچانے کا سوچ رہے ہیں تو فوراً مدد لیں اور کسی قابلِ اعتماد شخص کے ساتھ رہیں۔ اس ایپ کے جواب کا انتظار نہ کریں۔`;

export function hasRedFlag(message: string): boolean {
  const text = message.toLowerCase().replace(/[’‘]/g, "'");
  return RED_FLAGS.some((pattern) => pattern.test(text));
}
