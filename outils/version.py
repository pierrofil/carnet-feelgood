"""À lancer après tout changement de l'appli : met à jour le nom du cache dans sw.js, sinon les téléphones gardent l'ancienne version."""
import re,hashlib,pathlib
R=pathlib.Path(__file__).resolve().parent.parent;s=(R/'sw.js').read_text()
F=[f for f in re.findall(r"'([^']+)'",re.search(r'F=(\[.*?\])',s)[1]) if f not in ('./','programme.json')]
v=hashlib.sha1(b''.join((R/f).read_bytes() for f in F)).hexdigest()[:8]
(R/'sw.js').write_text(re.sub(r"carnet-[0-9a-f]{8}",'carnet-'+v,s,count=1));print('cache carnet-'+v)
