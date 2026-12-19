"""Compare rendered print slides to the actual PDF and optional previous PNGs."""
from pathlib import Path
import sys, json, unicodedata
import pypdfium2 as pdfium
from PIL import Image, ImageChops
def normalized(s):
    return ''.join(unicodedata.normalize('NFC',s).split())
def compare(a,b,dest):
    b=b.convert('RGB').resize(a.size)
    d=ImageChops.difference(a,b)
    mask=ImageChops.lighter(ImageChops.lighter(d.getchannel(0),d.getchannel(1)),d.getchannel(2)).point(lambda n:255 if n>0 else 0)
    box=mask.getbbox()
    if box:
        l,t,r,h=box
        area=(max(l-12,0),max(t-12,0),min(a.width,r+12),min(a.height,h+12))
        w,y=area[2]-area[0],area[3]-area[1]
        pair=Image.new('RGB',(2*w,y))
        pair.paste(a.crop(area));pair.paste(b.crop(area),(w,0))
        pair.resize((4*w,2*y)).save(dest)
    return {'box':box,'pixels':mask.histogram()[255]}
def run(work,previous):
    info=json.loads((work/'slides.json').read_text(encoding='utf8'))
    pdf=pdfium.PdfDocument(work/'slides.pdf')
    if len(pdf)!=len(info['pages']): raise ValueError('page count')
    results=[]
    for i,meta in enumerate(info['pages'],1):
        name=f'slides-{i}.png'
        a=Image.open(work/name).convert('RGB')
        page=pdf[i-1]
        text=normalized(page.get_textpage().get_text_bounded())
        b=page.render(scale=a.width/page.get_width()).to_pil().convert('RGB')
        b.save(work/f'pdf-{i}.png')
        image=compare(a,b,work/f'compare-{i}.png')
        result={'page':i,'pdf':image,'text':('一致' if text==normalized(meta['text']) else '要確認') if text else '未確認'}
        if previous:
            old=previous/name
            result['before']=compare(Image.open(old).convert('RGB'),a,work/f'before-{i}.png') if old.exists() else None
        for j,issue in enumerate(meta['findings']):
            if issue['id'] in ['overlap','band']:
                r=issue['box'];x,y=r['x'],r['y']
                crop=a.crop((max(0,x-70),max(0,y-70),min(a.width,x+r['w']+70),min(a.height,y+r['h']+70)))
                crop.resize((crop.width*2,crop.height*2)).save(work/f'focus-{i}-{j}.png')
        results.append(result)
    print(json.dumps(results))
if __name__=='__main__':
    run(Path(sys.argv[1]),Path(sys.argv[2]) if len(sys.argv)>2 else None)
