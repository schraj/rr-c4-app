# Agreement of N1 (design) with legacy on answers made only of printable ASCII,
# and of ASCII plus Latin-1 letters. Usage: python3 -I latin_check.py results/results.csv
import csv, re, sys
N1 = 'N1 trim+toUpperCase (design)'
def raw(s): return re.sub(r'<U\+([0-9A-F]{4,5})>', lambda m: chr(int(m.group(1), 16)), s)
def ok_ascii(t): return all(0x20 <= ord(c) < 0x7f for c in t)
def ok_l1(t): return all((0x20 <= ord(c) < 0x7f) or (0xa0 <= ord(c) <= 0xff) for c in t)
n = d = l = ld = 0
for r in csv.DictReader(open(sys.argv[1], encoding='utf-8')):
    a, b = raw(r['stored']), raw(r['typed'])
    if ok_ascii(a + b): n += 1; d += r[N1] != r['legacy']
    if ok_l1(a + b):
        l += 1
        if r[N1] != r['legacy']: ld += 1; print(r['set'], repr(a), repr(b), r['legacy'], r[N1])
print('printable ASCII rows', n, 'disagree', d, '; ASCII+Latin-1 rows', l, 'disagree', ld)
