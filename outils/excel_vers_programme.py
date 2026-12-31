#!/usr/bin/env python3
"""Transforme le classeur du programme WOD en programme.json pour l'appli.
Usage : excel_vers_programme.py classeur.xlsx programme.json [AAAA-MM-JJ]
Avec une date, n'exporte que la semaine de cette date et la précédente : les suivantes ne sont pas mises en ligne.
Le timing et les notes coach ne sont PAS exportés : ils restent dans l'Excel."""
import sys,re,json,datetime
from openpyxl import load_workbook
MOIS={'janv':1,'févr':2,'fevr':2,'mars':3,'avr':4,'mai':5,'juin':6,'juil':7,'août':8,'aout':8,'sept':9,'oct':10,'nov':11,'déc':12,'dec':12}
def mois(m):
    m=m.lower().strip('. ')
    return next((v for k,v in MOIS.items() if m.startswith(k)),None)
def txt(v): return '\n'.join(l.strip() for l in str(v).replace('\r','').split('\n')).strip() if v not in (None,'') else ''
def convertir(path):
    wb=load_workbook(path,data_only=True);out=[]
    for ws in wb:
        m=re.match(r"^\s*(\S+)\s+(\d{2})\s*$",ws.title)
        if not m or not mois(m[1]): continue
        an,mo=2000+int(m[2]),mois(m[1])
        for r in range(1,ws.max_row+1):
            t=txt(ws.cell(r,1).value)
            if not t.lower().startswith('semaine'): continue
            rows={}
            for k in range(r+1,min(r+8,ws.max_row+1)):
                l=txt(ws.cell(k,1).value).lower()
                if l.startswith('semaine'): break
                for cle in ('activation','strength','wod'):
                    if l.startswith(cle): rows[cle]=k
            L=t.split('\n');sem={'nom':L[0],'theme':L[1] if len(L)>2 else '','jours':[]}
            for c in range(2,9):
                h=txt(ws.cell(r,c).value).split('\n')
                d=re.match(r"(\d+)\S*\s+(\S+)",h[1]) if len(h)>1 else None
                if not d or not mois(d[2]): continue
                mm=mois(d[2]);y=an+(1 if mm<mo-6 else 0)
                j={'d':datetime.date(y,mm,int(d[1])).isoformat(),'hyrox':'hyrox' in h[0].lower()}
                a,f,w=(txt(ws.cell(rows[k],c).value) if k in rows else '' for k in ('activation','strength','wod'))
                if j['hyrox'] and not f and not w: f,a=a,''   # case fusionnée
                if j['hyrox'] and not w:
                    p=re.split(r"(?m)^(?=WORKOUT)",f,maxsplit=1)
                    if len(p)==2: a,w=p[0].strip(),p[1].strip()
                    else: w=f
                    f=''
                j.update(act=a,force=f,wod=w)
                if a or f or w: sem['jours'].append(j)
            if sem['jours']: out.append(sem)
    out.sort(key=lambda s:s['jours'][0]['d'])
    return {'maj':datetime.date.today().isoformat(),'semaines':out}
if __name__=='__main__':
    p=convertir(sys.argv[1])
    if len(sys.argv)>3:
        d=datetime.date.fromisoformat(sys.argv[3]);l=d-datetime.timedelta(d.weekday())
        p['semaines']=[s for s in p['semaines'] if l-datetime.timedelta(7)<=datetime.date.fromisoformat(s['jours'][0]['d'])<l+datetime.timedelta(7)]
    json.dump(p,open(sys.argv[2],'w'),ensure_ascii=False,indent=1)
    print(len(p['semaines']),'semaines,',sum(len(s['jours']) for s in p['semaines']),'séances')
