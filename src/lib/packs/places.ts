/* The countries and languages the packs page offers, as codes. Their names
   come from the browser's own Intl data in the page's language, so nothing
   here needs translating. A pack's key is its country code in lower case. */

/** ISO 3166-1 alpha-2, plus XK for Kosovo. */
export const COUNTRIES = (
  'AD AE AF AG AI AL AM AO AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BW BY BZ CA CC CD CF CG ' +
  'CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH ' +
  'GI GL GM GN GP GQ GR GT GU GW GY HK HN HR HT HU ID IE IL IM IN IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ ' +
  'LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI ' +
  'NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN ' +
  'SO SR SS ST SV SX SY SZ TC TD TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VG VI VN VU WF WS XK YE YT ' +
  'ZA ZM ZW'
).split(' ');

/** ISO 639-1 languages a pack is likely to be written in. A country's own
    likely language is added to the list when it is missing. */
export const LANGUAGES = (
  'af am ar az be bg bn bs ca cs cy da de el en es et eu fa fi fr ga gl gu he hi hr hu hy id is it ja ka kk km kn ko ky ' +
  'lb lo lt lv mk ml mn mr ms mt my nb ne nl nn pa pl ps pt ro ru si sk sl so sq sr sv sw ta te tg th tk tl tr uk ur uz vi ' +
  'xh yo zh zu'
).split(' ');

/** The language most people in a country write, by the browser's likely
    subtags, or English when it has none. */
export function likelyLanguage(country: string): string {
  try {
    return new Intl.Locale('und', { region: country.toUpperCase() }).maximize().language;
  } catch {
    return 'en';
  }
}

const named = (locale: string, type: 'region' | 'language', code: string) => {
  try {
    return new Intl.DisplayNames([locale], { type, fallback: 'code' }).of(code) ?? code;
  } catch {
    return code;
  }
};

/** A country's name in a language. */
export const countryName = (locale: string, cc: string) => named(locale, 'region', cc.toUpperCase());
/** A language's name in a language, capitalised as a menu item. */
export const languageName = (locale: string, code: string) => {
  const name = named(locale, 'language', code);
  return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
};
