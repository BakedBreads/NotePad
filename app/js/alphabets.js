// The alphabets the photo reader knows. Each one has its own small AI model, so
// only the ones a person needs are ever downloaded.
//   label      how it is offered when the phone has to ask
//   own        a letter that belongs to it
//   languages  phones set to these languages expect it
//   zones      and so do phones in these places
export const ALPHABETS = {
  latin: { label: 'A B C', own: /\p{Script=Latin}/u },
  // Reads Latin letters just as well, so phones in these places need no other model.
  cjk: { label: '中文 日本語', own: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, languages: ['zh', 'ja'],
    zones: ['Asia/Shanghai', 'Asia/Urumqi', 'Asia/Chongqing', 'Asia/Harbin', 'Asia/Kashgar', 'PRC', 'Asia/Hong_Kong', 'Asia/Macau', 'Asia/Macao', 'Asia/Taipei', 'Asia/Tokyo'] },
  korean: { label: '한국어', own: /\p{Script=Hangul}/u, languages: ['ko'], zones: ['Asia/Seoul', 'Asia/Pyongyang'] },
  arabic: { label: 'العربية', own: /\p{Script=Arabic}/u, languages: ['ar', 'fa', 'ur', 'ps', 'ckb', 'ug'],
    zones: ['Asia/Riyadh', 'Asia/Dubai', 'Asia/Qatar', 'Asia/Bahrain', 'Asia/Kuwait', 'Asia/Muscat', 'Asia/Aden', 'Asia/Baghdad', 'Asia/Amman', 'Asia/Beirut', 'Asia/Damascus', 'Asia/Gaza', 'Asia/Hebron', 'Asia/Tehran', 'Asia/Kabul', 'Asia/Karachi',
      'Africa/Cairo', 'Africa/Tripoli', 'Africa/Tunis', 'Africa/Algiers', 'Africa/Casablanca', 'Africa/Khartoum'] },
  cyrillic: { label: 'Русский', own: /\p{Script=Cyrillic}/u, languages: ['ru', 'uk', 'be', 'bg', 'sr', 'mk', 'kk', 'ky', 'tg', 'mn', 'tt', 'ba'],
    zones: ['Europe/Moscow', 'Europe/Samara', 'Europe/Volgograd', 'Europe/Kiev', 'Europe/Kyiv', 'Europe/Minsk', 'Europe/Sofia', 'Europe/Skopje', 'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Vladivostok', 'Asia/Almaty', 'Asia/Bishkek', 'Asia/Dushanbe', 'Asia/Ulaanbaatar'] },
  thai: { label: 'ไทย', own: /\p{Script=Thai}/u, languages: ['th'], zones: ['Asia/Bangkok'] },
  greek: { label: 'Ελληνικά', own: /\p{Script=Greek}/u, languages: ['el'], zones: ['Europe/Athens', 'Asia/Nicosia'] },
};

/** Which other alphabets to expect on food packs, best guess first. */
export function likelyAlphabets({ languages = [], zone = '', last = '' }) {
  const spoken = languages.map((language) => language.toLowerCase().split('-')[0]);
  const names = Object.keys(ALPHABETS);
  const found = [
    ...names.filter((name) => name === last && name !== 'latin'),
    ...spoken.flatMap((language) => names.filter((name) => ALPHABETS[name].languages?.includes(language))),
    ...names.filter((name) => ALPHABETS[name].zones?.includes(zone)),
  ];
  return [...new Set(found)];
}
