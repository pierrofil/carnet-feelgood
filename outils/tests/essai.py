"""Rejoue un mois d’utilisation dans Chrome. Usage : python3 outils/tests/essai.py ; captures dans /tmp/vues/ (clair, sombre, 360 et 390 px)."""
import sys,threading,http.server,functools,json,os
from playwright.sync_api import sync_playwright
D=os.path.abspath(os.path.join(os.path.dirname(__file__),'../..'))
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(H,directory=D));threading.Thread(target=srv.serve_forever,daemon=True).start()
U=f'http://127.0.0.1:{srv.server_port}/';O='/tmp/vues/';os.makedirs(O,exist_ok=True)
C=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'programme-essai.json')))
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox'])
    c=b.new_context(viewport={'width':390,'height':844},device_scale_factor=1.5,locale='fr-FR',timezone_id='Europe/Paris');g=c.new_page();err=[]
    g.on('pageerror',lambda e:err.append(str(e)));g.on('console',lambda m:m.type=='error' and err.append(m.text))
    pub={'k':[0]}
    g.route('**/programme.json',lambda r:r.fulfill(body=json.dumps({'maj':'x','semaines':[C['semaines'][i] for i in pub['k']]}),content_type='application/json'))
    h1=lambda:g.inner_text('h1');vue=lambda:g.inner_text('main');db=lambda:json.loads(g.evaluate("localStorage.getItem('carnet-feelgood')"))
    def shot(n,full=True):g.wait_for_timeout(80);g.screenshot(path=O+n+'.png',full_page=full)
    def jour(j,k):
        pub['k']=k;g.clock.set_fixed_time(j+'T20:30:00+01:00');g.goto(U+'?'+j);g.wait_for_selector('.sem');g.wait_for_timeout(200)
    def ouvre(d):
        if not g.query_selector('.cartes'):g.click('nav [data-v=semaine]')
        g.click(f'.cartes [data-v="{d}"]');g.wait_for_selector('.bas')
    def noter(d):ouvre(d);g.click('.bas [data-v=noter]');g.wait_for_selector('#enreg')
    def gagnes():
        g.click('nav [data-v=trophees]');g.wait_for_timeout(100);n=vue().split(' ')[0];r=g.evaluate("[...document.querySelectorAll('.tr .ok b')].map(x=>x.textContent)");g.click('nav [data-v=semaine]');g.wait_for_selector('.sem');return int(n.split()[0]),r
    def fin(n=None,maj=False):
        g.click('#enreg');g.wait_for_selector('.fete');assert (g.query_selector('[data-a=majRecord]') is not None)==maj
        if maj:shot('maj',False);g.click('[data-a=majRecord]');assert 'Noté dans tes records' in g.inner_text('dialog') and not g.query_selector('[data-a=majRecord]');shot('maj2',False)
        if n:g.wait_for_timeout(1000);shot(n,False)
        t=g.inner_text('dialog');g.click('[data-a=fini]');g.wait_for_selector('.cartes');return t.replace('\n',' | ')
    g.clock.set_fixed_time('2026-12-31T11:30:00+01:00')
    g.goto(U);g.wait_for_selector('dialog[open]');shot('0',False);x=g.inner_text('dialog');assert 'Homme' in x and 'Femme' in x and 'kg' not in x;g.click('[data-a=ref][data-v=h]')
    # avant le jour même : rien, pas même un titre ; même en forçant l'adresse
    for m in('Renfo','Back squat','HYROX','Deadlift'):assert m not in vue(),m
    assert 'Pas de séance' in vue() and 'Prochaine séance : lundi' in vue();shot('1');g.evaluate("location.hash='plan'");g.wait_for_timeout(100);assert 'Pas de séance' in vue()
    # records d'abord : les pourcentages donnent la charge
    g.click('.mot [data-v=records]');g.wait_for_selector('[data-m="Back squat"]')
    R=lambda mv,k,r=None:(g.fill(f'[data-m="{mv}"][id$=k]',k),r and g.fill(f'[data-m="{mv}"][id$=r]',r))
    R('Back squat','100');R('Strict press','45','3');shot('records');assert round(db()['max']['Strict press']['kg'],1)==48.6,db()['max'];R('Deadlift','120');R('Deadlift','');assert 'Deadlift' not in db()['max']
    g.click('[data-a=aller][data-v=semaine].bt');g.wait_for_selector('.rien');assert 'Note tes records' not in vue()
    jour('2027-01-04',[0]);assert 'Renfo' in vue() and 'Back squat' not in vue();shot('lundi');noter('2027-01-04');g.fill('#c-s0','6');g.fill('#c-s0s','5');assert g.input_value('#c-w0_3r')=='72'
    g.fill('#c-f5k','16');g.fill('#c-f5r','10');shot('3');t=fin();print('LUN',t);assert '2\u202f544' in t   # 72*22 + 16*10*3 tours*2 côtés
    # deux valeurs : hommes / femmes, pour les poids et les calories ; 70 % de 48,6 kg = 34 kg, arrondi proposé à 35
    jour('2027-01-05',[0]);g.click('[data-a=reglages]');g.click('[data-a=ref][data-v=b]');shot('reglages',False);g.click('dialog [data-a=fermer]')
    ouvre('2027-01-05');assert '9 Cal ergo' in vue() and '34\u00a0kg' in vue() and 'ou 35' in vue() and '12/9' not in vue();g.click('.bas [data-v=noter]');g.wait_for_selector('#enreg');assert g.input_value('#c-f4k')=='34';shot('kilo');g.click('.puce:has-text("Arrondir à 35")');assert g.input_value('#c-f4k')=='35' and 'Mettre 34' in vue();g.click('.puce:has-text("Mettre 34")');assert g.input_value('#c-f4k')=='34'
    g.click('nav [data-v=semaine]');g.wait_for_selector('.cartes');g.click('[data-a=reglages]');g.click('[data-a=ref][data-v=h]');g.click('dialog [data-a=fermer]')
    # mercredi : la charge est écrite toute seule (75 % de 100)
    jour('2027-01-06',[0]);ouvre('2027-01-06');assert h1()=='Back squat' and '75\u00a0kg' in vue() and '22\u00a0kg' in vue();shot('2');g.click('.bas [data-v=noter]');g.wait_for_selector('#enreg');assert g.input_value('#c-f4k')=='75';shot('auto')
    # oubli rappelé le lendemain
    jour('2027-01-07',[0]);assert 'Mercredi, tu y étais' in vue();shot('4');g.click('[data-a=noterJour]');g.wait_for_selector('#enreg')
    g.fill('#c-s0','4');t=fin('5');print('MER',t);assert '3\u202f275' in t and 'Record' not in t
    # la charge notée ne bouge plus si le record change
    g.click('nav [data-v=charges]');g.click('[data-v=records]');g.wait_for_selector('[data-m="Back squat"]');R('Back squat','110');g.click('nav [data-v=semaine]');g.wait_for_selector('.cartes')
    ouvre('2027-01-06');g.click('.bas [data-v=noter]');g.wait_for_selector('#enreg');assert g.input_value('#c-f4k')=='75';g.fill('#c-f4r','4');assert '2\u202f900' in fin();noter('2027-01-06');g.fill('#c-f4r','5');fin()
    # récup notée pour mardi et aujourd'hui
    g.click('[data-a=fRecup]');shot('6',False);assert g.is_disabled('[data-a=recupDlg][data-v="2027-01-06"]')
    g.click('[data-a=recupDlg][data-v="2027-01-05"]');g.click('[data-a=recupDlg][data-v="2027-01-07"]');g.click('[data-a=finRecup]');t=g.inner_text('dialog');print('RECUP',t.replace('\n',' | '));assert 'Premier repos' in t and 'équilibrée' in t;g.click('[data-a=fini]');shot('7')
    # vendredi : pas de record au deadlift, l'appli propose de le noter
    jour('2027-01-08',[0]);ouvre('2027-01-08');assert 'Note ton record au deadlift' in vue();shot('sans');g.click('.bas [data-v=noter]');g.wait_for_selector('#enreg');g.fill('#c-f4k','90');fin()
    # le week-end reste sur la semaine en cours ; la suivante n'est pas visible
    jour('2027-01-09',[0,1]);assert g.is_disabled('[aria-label="Semaine suivante"]') and 'lundi' in vue() and 'Deadlift' in vue()
    jour('2027-01-11',[0,1]);noter('2027-01-11');g.fill('#c-s0','9');g.fill('#c-s0s','41');g.fill('#c-w0_4k','30');assert '9:41' in fin()
    jour('2027-01-12',[0,1]);noter('2027-01-12');g.click('[data-a=detail]');g.fill('#c-f4k0','30');g.fill('#c-f4k1','32,5');fin()
    jour('2027-01-13',[0,1]);ouvre('2027-01-13');assert '88\u00a0kg' in vue();g.click('.bas [data-v=noter]');g.wait_for_selector('#enreg');g.fill('#c-f4k','112,5');shot('8');t=fin(maj=True);print('MER2',t);assert 'Record' in t and 'avant 110' in t and '3 jours de suite' in t
    # le record battu passe dans « Mes records » en un geste, et le trophée gagné reste, même en effaçant puis retapant la case
    m=db()['max']['Back squat'];assert (m['k'],m['r'])==(112.5,6),m
    n,T=gagnes();assert 'Premier record' in T
    g.click('nav [data-v=charges]');g.click('[data-v=records]');g.wait_for_selector('[data-m="Back squat"]');assert g.input_value('[data-m="Back squat"][id$=k]')=='112,5'
    R('Back squat','');g.locator('[data-m="Back squat"][id$=k]').press_sequentially('115');g.click('nav [data-v=semaine]');g.wait_for_selector('.sem');assert gagnes()==(n,T)
    # un record corrigé à la baisse (faute de frappe) ne bloque pas les suivants
    g.click('nav [data-v=charges]');g.click('[data-v=records]');g.wait_for_selector('[data-m="Back squat"]');R('Back squat','1125');R('Back squat','112,5','6');g.click('nav [data-v=semaine]');g.wait_for_selector('.sem');assert gagnes()==(n,T)
    # un téléphone resté sur l'ancienne version (records sans historique) garde aussi son trophée
    s=db();a=json.loads(json.dumps(s));a.pop('histo');a['max']['Back squat']={'k':110,'r':1,'kg':110,'d':'2027-01-07','d0':'2026-12-31'};ecrire=lambda o:(g.evaluate("o=>localStorage.setItem('carnet-feelgood',JSON.stringify(o))",o),g.reload(),g.wait_for_selector('.sem'))
    ecrire(a);assert gagnes()==(n,T);g.click('nav [data-v=charges]');g.click('[data-v=records]');g.wait_for_selector('[data-m="Back squat"]');R('Back squat','112,5');g.click('nav [data-v=semaine]');g.wait_for_selector('.sem');assert gagnes()==(n,T);ecrire(s)
    # sans record : conseil d'après la dernière fois (90 kg à 70 %)
    jour('2027-01-14',[0,1]);assert '3 jours de suite' in vue();shot('9',False);g.click('.mot [data-a=recup]');g.click('[data-a=fini]');assert 'Jour de récup' in vue()
    jour('2027-01-15',[0,1]);noter('2027-01-15');assert 'Mettre 90' in vue()
    jour('2027-01-22',[2]);noter('2027-01-22');assert 'Comme la dernière fois : 30' in vue();shot('derniere');g.click('.puce:has-text("Comme la dernière")');assert '30' in [g.input_value(f'#{e.get_attribute("id")}') for e in g.query_selector_all('main input[id$=k]')]
    jour('2027-01-26',[2,3]);noter('2027-01-26');shot('10');g.fill('#c-f3k','50');g.fill('#c-f6r','9');g.fill('#c-s0','4');g.fill('#c-s0s','30');t=fin();print('GRACE',t);assert 'Max estimé au strict press : 54' in t
    g.click('nav [data-v=charges]');g.click('[data-v=records]');g.wait_for_selector('[data-m="Back squat"]');assert 'max estimé 54' in vue();g.click('nav [data-v=semaine]')
    jour('2027-01-28',[2,3]);noter('2027-01-28');shot('11');g.check('#c-s0c');fin()
    for d in('18','11','4'):g.click('[aria-label="Semaine précédente"]');assert 'Semaine du '+d in h1(),h1()
    ouvre('2027-01-08');g.click('.bas [data-v=noter]');assert g.input_value('#c-f4k')=='90'
    for o in('charges','trophees'):g.click(f'nav [data-v={o}]');g.wait_for_timeout(100);shot(o)
    g.click('nav [data-v=charges]');g.click('[data-v="Back squat"]');shot('mv',False);g.click('dialog [data-a=fermer]')
    g.click('[data-a=ajouter]');g.fill('#a-mv','back squat');g.fill('#a-kg','100');g.fill('#a-r','3');g.click('[data-a=garderAjout]')
    # le coach change une séance déjà notée (gardée telle quelle) et une pas encore notée
    F='Front squat\n\nx 4 sets\n\n6 Reps @60%';C['semaines'][1]['jours'][2]['force']=F;C['semaines'][1]['jours'][4]['force']=F
    jour('2027-01-15',[0,1]);noter('2027-01-13');assert g.input_value('#c-f4k')=='112,5';ouvre('2027-01-15');assert h1()=='Front squat'
    # sauvegarde, effacement, reprise
    s=db();g.click('[data-a=reglages]')
    with g.expect_download() as dl:g.click('[data-a=fichier]')
    dl.value.save_as('/tmp/s.json');g.click('[data-a=toutEffacer]');g.click('[data-a=toutOui]');g.click('[data-a=ref][data-v=b]')
    g.click('[data-a=reglages]');g.click('[data-a=restaurer]');g.set_input_files('#r-f','/tmp/s.json');g.click('[data-a=restaurerOui]');g.wait_for_timeout(200)
    assert len(db()['seances'])==len(s['seances']) and db()['recup']==s['recup'] and db()['max']==s['max'] and db()['histo']==s['histo']
    ouvre('2027-01-13');g.click('.bas [data-v=noter]');g.click('[data-a=effacer]');g.click('[data-a=effacerOui]');g.wait_for_timeout(100);assert '2027-01-13' not in db()['seances']
    # petit écran, beaucoup de trophées d'un coup : « Continuer » est visible sans faire défiler
    s=db();g.set_viewport_size({'width':360,'height':640});g.evaluate("localStorage.setItem('carnet-feelgood',JSON.stringify({ref:'h'}))");jour('2027-01-04',[0]);noter('2027-01-04');g.fill('#c-s0','6');g.click('#enreg');g.wait_for_selector('.gagnes');g.wait_for_timeout(1000)
    z=g.evaluate("(()=>{const r=document.querySelector('[data-a=fini]').getBoundingClientRect(),d=document.querySelector('dialog');return [r.top,r.bottom,innerHeight,d.scrollHeight>d.clientHeight]})()");assert z[3] and z[0]>0 and z[1]<=z[2],z;shot('petit',False);g.click('[data-a=fini]');ecrire(s)
    # tout l'affichage en 360 px, clair et sombre
    for th in('light','dark'):
        g.emulate_media(color_scheme=th);g.set_viewport_size({'width':360,'height':740})
        for k in range(4):
            js=[x['d'] for x in C['semaines'][k]['jours']];jour(js[4],[k])
            for e in js:
                noter(e);w=g.evaluate('document.documentElement.scrollWidth');assert w<=360,(e,w)
                g.click('nav [data-v=semaine]');g.wait_for_selector('.cartes')
        g.screenshot(path=O+th+'.png')
    print('ERREURS',err);assert not [e for e in err if '404' not in e]
    b.close()
