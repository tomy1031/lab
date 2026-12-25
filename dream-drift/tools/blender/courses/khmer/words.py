#!/usr/bin/env python3
# tools/blender/courses/khmer/words.py — the Khmer strings of docs/cambodia/*.md → js/courses/khmer/words.js, character for character.
# Nobody types Khmer by hand: a string gets a key here and is read out of the checked tables. Then run fonts.py (new letters).
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parents[4]
DOCS = ROOT / 'docs/cambodia'
KH = re.compile('[\u1780-\u17ff][\u1780-\u17ff\u200b\u00a0 .·-]*[\u1780-\u17ff។៖]|[\u1780-\u17ff]+')
# file: [(row begins with, key, Latin line on the sign)]; a row is found by a piece of its text after the Khmer cell
WANT = {
 'life': [('| 1 |', 'stop', 'STOP'), ('| 2 |', 'noEntry', 'NO ENTRY'), ('| 3 |', 'caution', 'CAUTION'), ('| 4 |', 'slow', 'SLOW DOWN'), ('| 5 |', 'detour', 'DETOUR'), ('| 6 |', 'endWorks', 'END ROADWORK'),
  ('| 7 |', 'street11', 'STREET No 11'), ('| 8 |', 'phnompenh', 'PHNOM PENH'), ('| 9 |', 'siemreap', 'SIEM REAP'), ('| 10 |', 'battambang', 'BATTAMBANG'), ('| 11 |', 'kampot', 'KAMPOT'), ('| 12 |', 'bokor', 'BOKOR'),
  ('| 13 |', 'angkorwat', 'ANGKOR WAT'), ('| 14 |', 'in', 'IN'), ('| 15 |', 'out', 'OUT'), ('| 16 |', 'welcome', 'WELCOME'), ('| 17 |', 'hello', 'HELLO'), ('| 18 |', 'helloPolite', 'HELLO'), ('| 19 |', 'thanks', 'THANK YOU'),
  ('| 20 |', 'market', 'MARKET'), ('| 21 |', 'pharmacy', 'PHARMACY'), ('| 22 |', 'cafe', 'CAFE'), ('| 23 |', 'eatery', 'FOOD'), ('| 24 |', 'barber', 'HAIRCUT'), ('| 25 |', 'gold', 'GOLD & DIAMOND'), ('| 26 |', 'guesthouse', 'GUESTHOUSE'),
  ('| 27 |', 'restaurant', 'RESTAURANT'), ('| 28 |', 'school', 'SCHOOL'), ('| 29 |', 'repair', 'REPAIRS'), ('| 30 |', 'chicken', 'HONEY CHICKEN'), ('| 31 |', 'cane', 'SUGAR CANE JUICE'), ('| 32 |', 'coconut', 'COCONUT'), ('| 33 |', 'coffee', 'COFFEE'),
  ('| 34 |', 'noodles', 'NOODLE SOUP'), ('| 35 |', 'banhchok', 'RICE NOODLES'), ('| 36 |', 'ice', 'ICE'), ('| 37 |', 'bread', 'BREAD'), ('| 38 |', 'petrol', 'PETROL'), ('| 39 |', 'palmSugar', 'PALM SUGAR'), ('| 40 |', 'newYear', 'HAPPY NEW YEAR'),
  ('| 41 |', 'waterFestival', 'WATER FESTIVAL'), ('| 42 |', 'pchumBen', 'PCHUM BEN'), ('| 43 |', 'ambok', 'AMBOK'), ('| 44 |', 'wedding', ''), ('| 45 |', 'pumping', ''), ('| 46 |', 'helmet', 'PLEASE WEAR A HELMET')],
 'angkor': [('| Round blue sign [33]', 'angkor', 'ANGKOR'), ('ideal as the course', 'smallCircuit', 'SMALL CIRCUIT'), ('| Grand circuit', 'grandCircuit', 'GRAND CIRCUIT'), ('| Angkor Wat temple |', 'angkorWatTemple', 'ANGKOR WAT'), ('| Angkor Thom |', 'angkorThom', 'ANGKOR THOM'),
  ('| Bayon temple |', 'bayon', 'BAYON TEMPLE'), ('| Ta Keo |', 'takeo', 'TA KEO'), ('| Ta Prohm temple |', 'taprohm', 'TA PROHM TEMPLE'), ('| Srah Srang |', 'srahsrang', 'SRAH SRANG'), ('| Preah Khan |', 'preahkhan', 'PREAH KHAN'), ('| Baksei Chamkrong temple |', 'baksei', 'BAKSEI CHAMKRONG'),
  ('| Phnom Bakheng temple |', 'bakheng', 'PHNOM BAKHENG'), ('| Tonle Om gate (South Gate) |', 'southGate', 'TONLE OM GATE'), ('| Victory Gate |', 'victoryGate', 'VICTORY GATE'), ('| Terrace of the Elephants |', 'elephantTerrace', 'TERRACE OF THE ELEPHANTS'), ('| Prasat Suor Prat |', 'suorprat', 'PRASAT SUOR PRAT'),
  ('| Banteay Kdei temple |', 'banteaykdei', 'BANTEAY KDEI'), ('| Thommanon temple |', 'thommanon', 'THOMMANON'), ('| Chau Say Tevoda temple |', 'chausay', 'CHAU SAY TEVODA'), ('| Terrace of the Leper King |', 'leperKing', 'TERRACE OF THE LEPER KING'), ('| Stone bridge (Spean Thma) |', 'speanthma', 'SPEAN THMA'),
  ('| Trapeang Seh pond |', 'trapeangseh', 'TRAPEANG SEH'), ('| Mind your head |', 'mindHead', 'MIND YOUR HEAD'), ('| Keep off the grass', 'keepOffGrass', 'NO PASSING'), ('| Quiet please |', 'quiet', 'QUIET PLEASE')],
 'phnompenh': [('| Phnom Penh Capital |', 'capital', 'PHNOM PENH CAPITAL'), ('| Central Market (New', 'centralMarket', 'CENTRAL MARKET'), ('| Independence Monument |', 'independence', 'Independence Monument'), ('| Preah Norodom Blvd.', 'norodom', 'Preah Norodom Blvd.'), ('| Preah Norodom Boulevard, in full', 'norodomLong', 'PREAH NORODOM BLVD'),
  ('| Preah Sisowath Quay |', 'sisowath', 'PREAH SISOWATH QUAY'), ('| Municipal Post Office |', 'postOffice', 'Municipal Post Office'), ('| Cambodia Post |', 'post', 'CAMBODIA POST'), ('| National Bank |', 'bank', 'National Bank'), ('| Wat Phnom |', 'watphnom', 'WAT PHNOM'), ('| Wat Phnom Historical Site |', 'watphnomSite', 'WAT PHNOM HISTORICAL SITE'),
  ('| Chroy Changvar Bridge |', 'chroyBridge', 'CHROY CHANGVAR BRIDGE'), ('Friendship Bridge |', 'friendship', 'CAMBODIA-JAPAN FRIENDSHIP BRIDGE'), ('| Chroy Changvar (district) |', 'chroy', 'CHROY CHANGVAR'), ('| Doun Penh (district) |', 'daunpenh', 'DOUN PENH'), ('| Daun Penh Ave (92) |', 'daunpenhAve', 'Daun Penh Ave (92)'),
  ('| National Museum |', 'museum', 'NATIONAL MUSEUM'), ('| Wat Ounalom |', 'ounalom', 'WAT OUNALOM'), ('| Statue of Daun Penh |', 'daunpenhStatue', 'STATUE OF DAUN PENH'), ('| Preah Sihanouk Boulevard |', 'sihanouk', 'PREAH SIHANOUK BLVD'), ('| Night Market |', 'nightMarket', 'NIGHT MARKET'), ('| Royal Palace |', 'palace', 'ROYAL PALACE')],
 'bokor': [('| Bokor Mountain |', 'bokorMountain', 'BOKOR MOUNTAIN'), ('| Preah Monivong Bokor National Park |', 'bokorPark', 'PREAH MONIVONG BOKOR NATIONAL PARK'), ('| No littering in public areas |', 'noLitter', 'NO LITTERING'), ('| Please put litter in the bin |', 'useBin', ''), ('| Kampot province |', 'kampotProvince', 'KAMPOT PROVINCE'),
  ('| Kampot pepper |', 'pepper', 'KAMPOT PEPPER'), ('| Kampot durian |', 'durian', 'KAMPOT DURIAN'), ('| Wat Sampov Pram |', 'sampovpram', 'WAT SAMPOV PRAM'), ('| Popokvil |', 'popokvil', 'POPOKVIL'), ('| Lok Yeay Mao |', 'yeaymao', 'LOK YEAY MAO'), ('| Black Palace |', 'blackPalace', 'BLACK PALACE')],
 'battambang': [('| Battambang Province |', 'battambangProvince', 'BATTAMBANG PROVINCE'), ('| Battambang city |', 'battambangCity', 'BATTAMBANG'), ('| Battambang railway station |', 'station', 'BATTAMBANG STATION'), ('| norry, bamboo train |', 'norry', 'NORRY'), ('| Sangker river |', 'sangker', 'SANGKER RIVER'), ('| Phnom Sampov |', 'phnomSampov', 'PHNOM SAMPOV'),
  ('| Phnom Banan |', 'phnomBanan', 'PHNOM BANAN'), ('| Wat Ek Phnom |', 'ekphnom', 'WAT EK PHNOM'), ('| Chrey (place) |', 'chrey', 'CHREY'), ('| hotel |', 'hotel', 'HOTEL'), ('| pomelo |', 'pomelo', 'POMELO'), ('| kralan, rice', 'kralan', 'KRALAN')],
}
out, seen = {}, {}
for f, rows in WANT.items():
    lines = (DOCS / f'{f}.md').read_text(encoding='utf8').splitlines()
    for mark, key, en in rows:
        hit = [l for l in lines if (l.startswith(mark) if re.match(r'\| \d+ \|$', mark) else mark in l) and KH.search(l)]
        if len(hit) < 1: sys.exit(f'{f}: no row for {mark}')
        km = KH.search(hit[0]).group(0).strip()
        assert key not in out, key
        out[key] = [km, en]
out['km'] = ['គម', 'km']; assert 'គម' in (DOCS / 'life.md').read_text(encoding='utf8')
js = ['// js/courses/khmer/words.js — made by tools/blender/courses/khmer/words.py from the checked tables of docs/cambodia/*.md. Do not edit or add by hand.',
      '// key: [Khmer, the Latin line that goes under it]', 'export const WORDS = {']
js += [f'  {k}: {json.dumps(v, ensure_ascii=False)},' for k, v in out.items()] + ['};']
(ROOT / 'js/courses/khmer/words.js').write_text('\n'.join(js) + '\n', encoding='utf8')
print(len(out), 'words')
