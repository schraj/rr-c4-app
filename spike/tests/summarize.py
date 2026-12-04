import json, sys, collections
d = json.load(open(sys.argv[1]))
agg = collections.defaultdict(collections.Counter); fails = collections.defaultdict(list)
def walk(s):
    for sp in s.get('specs', []):
        for t in sp['tests']:
            for r in t['results']:
                agg[t['projectName']][r['status']] += 1
                for a in r.get('annotations', []):
                    if a['type'] == 'path-taken': agg[t['projectName']][a['description']] += 1
                if r['status'] != 'passed': fails[t['projectName']].append((r.get('error') or {}).get('message', '')[:400])
    for c in s.get('suites', []): walk(c)
for s in d['suites']: walk(s)
for k, v in agg.items(): print(k, dict(v))
for k, v in fails.items(): print('FAIL', k, len(v)); print(v[0])
print(d['stats'])
