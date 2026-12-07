import json, sys
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import RecordingPen
src, out, chars = sys.argv[1], sys.argv[2], sys.argv[3]
f = TTFont(src); gs = f.getGlyphSet(); cmap = f.getBestCmap(); upm = f['head'].unitsPerEm
G = {}
for ch in chars:
    gn = cmap[ord(ch)]; p = RecordingPen(); gs[gn].draw(p)
    contours = []; cur = None; segs = []; start = None
    for op, pts in p.value:
        if op == 'moveTo': start = cur = pts[0]; segs = []
        elif op == 'lineTo': segs.append(('l', cur, [], pts[0])); cur = pts[0]
        elif op == 'curveTo': segs.append(('b', cur, [pts[0], pts[1]], pts[2])); cur = pts[2]
        elif op == 'qCurveTo':
            ctrl = list(pts[:-1]); end = pts[-1]
            for k, cp in enumerate(ctrl):
                nx = ((cp[0] + ctrl[k + 1][0]) / 2, (cp[1] + ctrl[k + 1][1]) / 2) if k < len(ctrl) - 1 else end
                segs.append(('q', cur, [cp], nx)); cur = nx
        elif op in ('closePath', 'endPath'):
            if cur != start: segs.append(('l', cur, [], start))
            contours.append((start, segs))
    o = []
    for start, segs in contours:   # reversed winding
        o += ['m', start[0], start[1]]
        for typ, A, c, B in reversed(segs):
            if typ == 'l': o += ['l', A[0], A[1]]
            elif typ == 'q': o += ['q', A[0], A[1], c[0][0], c[0][1]]
            else: o += ['b', A[0], A[1], c[1][0], c[1][1], c[0][0], c[0][1]]
        o += ['z']
    xs = [v for i, v in enumerate(o) if isinstance(v, (int, float))]
    G[ch] = {'ha': gs[gn].width, 'x_min': 0, 'x_max': gs[gn].width, 'o': ' '.join(str(round(v, 2)) if not isinstance(v, str) else v for v in o)}
hh = f['hhea']
J = {'glyphs': G, 'familyName': 'InterDisplay', 'ascender': hh.ascent, 'descender': hh.descent, 'underlinePosition': -100, 'underlineThickness': 50,
     'boundingBox': {'yMin': hh.descent, 'xMin': 0, 'yMax': hh.ascent, 'xMax': upm}, 'resolution': upm, 'original_font_information': {}}
json.dump(J, open(out, 'w')); print('ok', upm, list(G))
