# Breaks the N1 (design) disagreements of the sweeps down by Unicode general
# category and script range, so that characters nobody types can be told from
# letters an applicant might type.
# Usage: python3 -I analyse.py results/results.csv > results/n1-breakdown.txt
import csv, sys, re, unicodedata, collections
rows = list(csv.DictReader(open(sys.argv[1], encoding='utf-8')))
N1 = 'N1 trim+toUpperCase (design)'
RANGES = [(0x0000, 0x024F, 'Latin (Basic..Ext-B)'), (0x0250, 0x036F, 'IPA/modifiers/combining'),
          (0x0370, 0x03FF, 'Greek'), (0x0400, 0x052F, 'Cyrillic'), (0x1E00, 0x1FFF, 'Latin Ext Add./Greek Ext'),
          (0x2000, 0x2BFF, 'Punctuation/symbols'), (0x3000, 0x30FF, 'CJK punct/kana'),
          (0x3400, 0x4DBF, 'CJK Ext A'), (0x4E00, 0x9FFF, 'CJK Unified'), (0xAC00, 0xD7AF, 'Hangul syllables'),
          (0xE000, 0xF8FF, 'Private use'), (0xFF00, 0xFFEF, 'Half/full-width forms')]
def rng(cp):
    for a, b, n in RANGES:
        if a <= cp <= b: return n
    return 'other scripts'
for st in ['ignorable', 'trim-ends', 'case-upper', 'case-lower', 'nfkc', 'accent-strip']:
    by = collections.Counter(); ex = collections.defaultdict(list)
    tot = 0
    for r in rows:
        if r['set'] != st or r[N1] == r['legacy']: continue
        tot += 1
        cp = int(re.search(r'U\+([0-9A-F]{4})(?!>)', r['label']).group(1), 16)
        key = (rng(cp), unicodedata.category(chr(cp)), r['legacy'], r[N1])
        by[key] += 1
        if len(ex[key]) < 8: ex[key].append(f"U+{cp:04X} {chr(cp) if unicodedata.category(chr(cp))[0] in 'LNSP' else ''}".strip())
    print(f"\n## {st}: {tot} disagreements with N1")
    for k, v in sorted(by.items(), key=lambda kv: (RANGES.index(next(x for x in RANGES if x[2]==kv[0][0])) if kv[0][0] in [x[2] for x in RANGES] else 99, -kv[1])):
        print(f"  {k[0]:28} {k[1]}  legacy={k[2]:7} new={k[3]:7} {v:6}  e.g. {', '.join(ex[k])}")
print('\n(python unicodedata', unicodedata.unidata_version + ')')
