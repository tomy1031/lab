// One set phrase that does not belong to the situation, mixed in among the example answers now and then, so the
// learner has to think. Each belongs to one clear moment of the day; choosing it brings a kind word about when
// people really say it. places / times / words: scenes where it would fit after all, so it stays out of them.
export const MISFITS = [
  { ja: 'いただきます。', whyJa: 'たべる まえに いう ことば', whyEn: 'say it just before you eat', places: ['cafe', 'izakaya', 'home', 'park'], words: /たべ|のみ|のむ|いただ|ごはん|べんとう|食|飲/ },
  { ja: 'ごちそうさまでした。', whyJa: 'たべた あとに いう ことば', whyEn: 'say it after a meal', places: ['cafe', 'izakaya', 'home', 'park'], words: /たべ|のみ|のむ|ごちそう|ごはん|べんとう|食|飲/ },
  { ja: 'おだいじに。', whyJa: 'びょうきの ひとに いう ことば', whyEn: 'say it to someone who is ill', places: ['clinic'], words: /びょう|くすり|だいじ|ねつ|のど|かぜ|いた[いく]|病|薬|熱|痛/ },
  { ja: 'ただいま。', whyJa: 'うちに かえった ときに いう ことば', whyEn: 'say it when you come home', places: ['home', 'apartment'], words: /ただいま|おかえり|かえ[りる]|帰|戻/ },
  { ja: 'おやすみなさい。', whyJa: 'ねる まえに いう ことば', whyEn: 'say it before going to sleep', times: ['evening', 'night'], words: /おやすみ|ね[まる]|寝|こんばん/ },
  { ja: 'いらっしゃいませ。', whyJa: 'おみせの ひとが いう ことば', whyEn: 'shop staff say it to customers', places: ['konbini', 'depato', 'cafe', 'izakaya', 'home', 'interview'], words: /いらっしゃい/ },
  { ja: 'もしもし。', whyJa: 'でんわで いう ことば', whyEn: 'say it on the phone', words: /もしもし|でんわ|電話/ },
  { ja: 'おじゃまします。', whyJa: 'ひとの うちに はいる ときに いう ことば', whyEn: "say it when you enter someone's home", places: ['home', 'apartment'], words: /じゃま|はい[りっ]|入/ },
];

/** The phrases that are surely out of place in this scenario. */
export function misfitsFor(variant) {
  const text = JSON.stringify([variant.nodes, variant.missionsEn]);
  return MISFITS.filter((m) => !m.places?.includes(variant.scene) && !m.times?.includes(variant.setup?.time) && !(variant.call && m.ja === 'もしもし。') && !m.words?.test(text));
}
