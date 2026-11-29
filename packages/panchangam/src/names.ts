// Names in English transliteration and Malayalam. The Malayalam spellings are drafts that have
// not had native-speaker review (see the project's methodology disclosure).

export const MALAYALAM_MONTHS = [
  { en: 'Chingam', ml: 'ചിങ്ങം' }, { en: 'Kanni', ml: 'കന്നി' }, { en: 'Thulam', ml: 'തുലാം' },
  { en: 'Vrischikam', ml: 'വൃശ്ചികം' }, { en: 'Dhanu', ml: 'ധനു' }, { en: 'Makaram', ml: 'മകരം' },
  { en: 'Kumbham', ml: 'കുംഭം' }, { en: 'Meenam', ml: 'മീനം' }, { en: 'Medam', ml: 'മേടം' },
  { en: 'Edavam', ml: 'ഇടവം' }, { en: 'Mithunam', ml: 'മിഥുനം' }, { en: 'Karkidakam', ml: 'കർക്കടകം' },
] as const;

export const NAKSHATRAS = [
  { en: 'Ashwathi', ml: 'അശ്വതി' }, { en: 'Bharani', ml: 'ഭരണി' }, { en: 'Karthika', ml: 'കാർത്തിക' },
  { en: 'Rohini', ml: 'രോഹിണി' }, { en: 'Makayiram', ml: 'മകയിരം' }, { en: 'Thiruvathira', ml: 'തിരുവാതിര' },
  { en: 'Punartham', ml: 'പുണർതം' }, { en: 'Pooyam', ml: 'പൂയം' }, { en: 'Ayilyam', ml: 'ആയില്യം' },
  { en: 'Makam', ml: 'മകം' }, { en: 'Pooram', ml: 'പൂരം' }, { en: 'Uthram', ml: 'ഉത്രം' },
  { en: 'Atham', ml: 'അത്തം' }, { en: 'Chithira', ml: 'ചിത്തിര' }, { en: 'Chothi', ml: 'ചോതി' },
  { en: 'Vishakham', ml: 'വിശാഖം' }, { en: 'Anizham', ml: 'അനിഴം' }, { en: 'Thrikketta', ml: 'തൃക്കേട്ട' },
  { en: 'Moolam', ml: 'മൂലം' }, { en: 'Pooradam', ml: 'പൂരാടം' }, { en: 'Uthradam', ml: 'ഉത്രാടം' },
  { en: 'Thiruvonam', ml: 'തിരുവോണം' }, { en: 'Avittam', ml: 'അവിട്ടം' }, { en: 'Chathayam', ml: 'ചതയം' },
  { en: 'Pooruruttathi', ml: 'പൂരുരുട്ടാതി' }, { en: 'Uthruttathi', ml: 'ഉത്രട്ടാതി' }, { en: 'Revathi', ml: 'രേവതി' },
] as const;

const TITHI_BASE = [
  { en: 'Prathama', ml: 'പ്രഥമ' }, { en: 'Dwitiya', ml: 'ദ്വിതീയ' }, { en: 'Tritiya', ml: 'തൃതീയ' },
  { en: 'Chaturthi', ml: 'ചതുർത്ഥി' }, { en: 'Panchami', ml: 'പഞ്ചമി' }, { en: 'Shashti', ml: 'ഷഷ്ഠി' },
  { en: 'Saptami', ml: 'സപ്തമി' }, { en: 'Ashtami', ml: 'അഷ്ടമി' }, { en: 'Navami', ml: 'നവമി' },
  { en: 'Dashami', ml: 'ദശമി' }, { en: 'Ekadashi', ml: 'ഏകാദശി' }, { en: 'Dwadashi', ml: 'ദ്വാദശി' },
  { en: 'Trayodashi', ml: 'ത്രയോദശി' }, { en: 'Chaturdashi', ml: 'ചതുർദശി' },
] as const;

export function tithiName(n: number): { en: string; ml: string; paksha: 'shukla' | 'krishna' } {
  if (n === 15) return { en: 'Pournami', ml: 'പൗർണ്ണമി', paksha: 'shukla' };
  if (n === 30) return { en: 'Amavasya', ml: 'അമാവാസി', paksha: 'krishna' };
  const base = TITHI_BASE[(n - 1) % 15];
  return { ...base, paksha: n < 15 ? 'shukla' : 'krishna' };
}

export const YOGAS = [
  'Vishkambha', 'Priti', 'Ayushman', 'Saubhagya', 'Shobhana', 'Atiganda', 'Sukarma', 'Dhriti', 'Shula',
  'Ganda', 'Vriddhi', 'Dhruva', 'Vyaghata', 'Harshana', 'Vajra', 'Siddhi', 'Vyatipata', 'Variyan',
  'Parigha', 'Shiva', 'Siddha', 'Sadhya', 'Shubha', 'Shukla', 'Brahma', 'Indra', 'Vaidhriti',
] as const;

/** Karana name for position 1-60 in the lunar month (1 = first half of Shukla Prathama). */
export function karanaName(n: number): string {
  if (n === 1) return 'Kimstughna';
  if (n === 58) return 'Shakuni';
  if (n === 59) return 'Chatushpada';
  if (n === 60) return 'Naga';
  return ['Bava', 'Balava', 'Kaulava', 'Taitila', 'Gara', 'Vanija', 'Vishti'][(n - 2) % 7];
}

export const WEEKDAYS = [
  { en: 'Sunday', ml: 'ഞായർ' }, { en: 'Monday', ml: 'തിങ്കൾ' }, { en: 'Tuesday', ml: 'ചൊവ്വ' },
  { en: 'Wednesday', ml: 'ബുധൻ' }, { en: 'Thursday', ml: 'വ്യാഴം' }, { en: 'Friday', ml: 'വെള്ളി' },
  { en: 'Saturday', ml: 'ശനി' },
] as const;
