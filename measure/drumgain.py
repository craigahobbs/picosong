# Scale measured drum sounds' gains in lib/synth.js by dB: python3 drumgain.py drumName=dB ...
import re, sys
p = '/Users/craighobbs/src/plunk/lib/synth.js'; s = open(p).read()
for arg in sys.argv[1:]:
    name, db = arg.split('='); db = float(db)
    m = re.search(r"'%s': \{'drum': '\w+', 'gain': ([0-9.]+)," % name, s)
    old = float(m.group(1)); new = round(old * 10 ** (db / 20), 2)
    s = s[:m.start(1)] + str(new) + s[m.end(1):]
    print(name, old, '->', new)
open(p, 'w').write(s)
