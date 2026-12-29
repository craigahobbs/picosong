import sys, os, urllib.parse, urllib.request, concurrent.futures
d = sys.argv[1]
os.makedirs(os.path.join(d, 'dl'), exist_ok=True)
urls = [u.strip() for u in open(os.path.join(d, 'urls.txt')) if u.strip()]
def get(u):
    f = os.path.join(d, 'dl', urllib.parse.unquote(u.rsplit('/', 1)[1]))
    if not os.path.exists(f):
        urllib.request.urlretrieve(u, f)
    return f
with concurrent.futures.ThreadPoolExecutor(8) as ex:
    for f in ex.map(get, urls): pass
print(d, len(os.listdir(os.path.join(d, 'dl'))))
