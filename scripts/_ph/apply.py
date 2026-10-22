import re,json,glob,os,sys
here=os.path.dirname(os.path.abspath(__file__))
icons={}
for f in glob.glob(os.path.join(here,'*.svg')):
    s=open(f,encoding='utf-8').read()
    ds=[re.search(r'\bd="([^"]+)"',p).group(1) for p in re.findall(r'<path\b[^>]*>',s)]
    icons[os.path.splitext(os.path.basename(f))[0]]=''.join(f'<path d="{d}"></path>' for d in ds)
MAP={0:'File',1:'X',2:'Plus',3:'Minus',4:'CaretLeft',5:'CaretRight',6:'Bookmark',7:'File',8:'BookOpen',9:'Check',10:'MagnifyingGlass',11:'CaretUp',12:'CaretDown',13:'LockSimple',14:'Signature',15:'Moon',16:'Sun',17:'Notebook',18:'File',19:'SquaresFour',20:'ListBullets',21:'Bookmark',22:'FolderOpen',23:'FloppyDisk',24:'File',25:'DownloadSimple',26:'ArrowUUpLeft',27:'ArrowUUpRight',29:'Plus',30:'Cursor',31:'Highlighter',32:'CaretDown',33:'Check',34:'PenNib',35:'Eraser',36:'Note',37:'TextT',38:'ArrowUUpLeft',39:'ArrowUUpRight',40:'Trash'}
def run(path, sigmap=None):
    s=open(path,encoding='utf-8').read()
    groups=[]
    def key(inner): return inner.strip()
    out=[];last=0;seen={};n=0
    for m in re.finditer(r'<svg\b([^>]*)>(.*?)</svg>',s,re.S):
        inner=key(m.group(2))
        if sigmap is None:
            if inner not in seen: seen[inner]=len(seen)
            name=MAP.get(seen[inner])
        else:
            name=sigmap.get(inner)
        if not name or '<sc-for' in inner: continue
        attrs=m.group(1)
        w=re.search(r'width="([^"]+)"',attrs); h=re.search(r'height="([^"]+)"',attrs); st=re.search(r'style="([^"]*)"',attrs)
        style=st.group(1) if st else ''
        style=';'.join(x for x in style.split(';') if x.strip() and not re.match(r'\s*(fill|stroke|stroke-width|stroke-linecap|stroke-linejoin)\s*:',x))
        style=(style+';' if style else '')+'fill:currentColor;stroke:none'
        new=f'<svg width="{w.group(1) if w else 20}" height="{h.group(1) if h else 20}" viewBox="0 0 32 32" style="{style}">{icons[name]}</svg>'
        out.append(s[last:m.start()]); out.append(new); last=m.end(); n+=1
        if sigmap is None: seen.setdefault(inner,len(seen))
    out.append(s[last:])
    open(path,'w',encoding='utf-8').write(''.join(out)); return n,seen
if __name__=='__main__':
    n,seen=run(sys.argv[1]); print('replaced',n)
    json.dump({k:MAP[v] for k,v in seen.items() if v in MAP and '<sc-for' not in k},open(os.path.join(here,'sigmap.json'),'w'))
