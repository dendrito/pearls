#!/usr/bin/env python3
"""Write www/zohar-daf.js: the Zohar by volume and page ("Zohar II 63b"), as Sefaria's own "Daf" map in its
Zohar index gives it (api/v2/raw/index/Zohar, alt_structs.Daf). Volume -> page -> the place in Sefaria's parasha
numbering, without the leading "Zohar, ". Where a page appears in more than one map (the main text and a Tosefta
or Sitrei Torah printed on the same page), the main text wins.

Also the 70 tikkunim of Tikkunei Zohar (its "Tikkunim" map), so "Tikkunei Zohar 22" opens Tikkun 22.

    python3 tools/make_zohar_daf.py                     # fetches both indexes from Sefaria
    python3 tools/make_zohar_daf.py zohar.json tz.json  # or reads saved copies
"""
import json, sys, urllib.request, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent


def load(i, title):
    if len(sys.argv) > i:
        return json.load(open(sys.argv[i]))
    req = urllib.request.Request('https://www.sefaria.org/api/v2/raw/index/' + title, headers={'User-Agent': 'Mozilla/5.0'})
    return json.load(urllib.request.urlopen(req, timeout=60))


def num(addr):   # "2a" -> 3, "2b" -> 4 (Sefaria's Talmud addresses)
    return int(addr[:-1]) * 2 - (1 if addr[-1] == 'a' else 0)


def page(n):
    return '%d%s' % ((n + 1) // 2, 'a' if n % 2 else 'b')


def leaves(node):
    if 'refs' in node:
        yield node
    for c in node.get('nodes', []):
        yield from leaves(c)


def main():
    idx = load(1, 'Zohar')
    out = {}
    for vol, top in enumerate(idx['alt_structs']['Daf']['nodes'], 1):
        main_, extra = {}, {}
        for leaf in leaves(top):
            into = main_ if leaf.get('default') or not leaf.get('match_templates') else extra
            if 'addresses' in leaf:
                addrs = leaf['addresses']
            else:
                skip, n, addrs = set(leaf.get('skipped_addresses', [])), num(leaf['startingAddress']), []
                while len(addrs) < len(leaf['refs']):
                    if n not in skip:
                        addrs.append(n)
                    n += 1
            for n, ref in zip(addrs, leaf['refs']):
                if ref:
                    into.setdefault(page(n), ref.replace('Zohar, ', '', 1))
        for k, v in extra.items():
            main_.setdefault(k, v)
        out[str(vol)] = dict(sorted(main_.items(), key=lambda kv: num(kv[0])))
    tz = load(2, 'Tikkunei_Zohar')
    tik = next(n for n in tz['alt_structs']['Tikkunim']['nodes'] if n.get('sectionNames') == ['Tikkun'])
    tikkun = [r.replace('Tikkunei Zohar ', '', 1) for r in tik['refs']]
    head = ('/* The Zohar by volume and page ("Zohar II 63b"), as Sefaria\'s own "Daf" map in its Zohar index gives it\n'
            '   (api/v2/raw/index/Zohar, alt_structs.Daf): volume -> page -> the place in Sefaria\'s parasha numbering,\n'
            '   without the leading "Zohar, "; tikkun: Tikkunei Zohar\'s tikkunim 1-70 as Sefaria places them. Made by tools/make_zohar_daf.py. */\n')
    body = 'window.PEARLS_ZOHAR = ' + json.dumps({'page': out, 'tikkun': tikkun}, ensure_ascii=False, separators=(',', ':')) + ';\n'
    (ROOT / 'www' / 'zohar-daf.js').write_text(head + body)
    print({k: len(v) for k, v in out.items()})


main()
