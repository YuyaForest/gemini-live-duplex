from pathlib import Path
from PIL import Image,ImageDraw
import base64,json,os
root=Path(__file__).resolve().parent
os.chdir(root)
Path("parts").mkdir(exist_ok=True)
art=Image.open('../01_base_character/char_transparent.png')
parts={}
def uri(p):return 'data:image/png;base64,'+base64.b64encode(Path(p).read_bytes()).decode()
def cut(name,points,mirror=False):
 if mirror: points=[(756-x,y) for x,y in points]
 mask=Image.new("L",art.size)
 ImageDraw.Draw(mask).polygon([(2*x,2*y) for x,y in points],255)
 piece=Image.new("RGBA",art.size)
 piece.paste(art,mask=mask)
 box=piece.getbbox()
 p='parts/'+name+'.png'
 piece.crop(box).save(p)
 parts[name]=[box[0]/2,box[1]/2,uri(p)]
def center(name,left):
 cut(name,left+[(756-x,y) for x,y in left[::-1]])
center('neck',[(341,253),(343,276),(346,298),(337,310),(378,316)])
center('dress',[(347,293),(325,303),(302,296),(264,295),(251,316),(251,357),(256,400),(264,425),(275,460),(291,462),(300,492),(306,526),(300,554),(299,562)])
center('skirt',[(305,551),(282,556),(266,564),(269,577),(257,570),(249,597),(238,611),(234,630),(235,645),(229,667),(231,693),(206,697),(146,768),(129,816),(241,859),(278,862),(310,870),(341,872),(360,874),(378,871)])
center('tie',[(375,300),(341,310),(339,335),(349,365),(376,367)])
for side,m in [('L',False),('R',True)]:
 def pair(n,points):cut(n+side,points,m)
 pair('leg',[(272,853),(323,862),(364,863),(378,1329),(235,1339)])
 pair('hair',[(303,208),(307,224),(300,293),(267,294),(252,315),(249,353),(235,394),(222,417),(238,448),(215,517),(197,563),(163,609),(117,617),(105,320),(265,290),(279,260)])
 pair('lock',[(301,246),(313,247),(326,259),(325,314),(319,339),(321,356),(332,384),(344,394),(327,388),(319,380),(326,410),(344,432),(319,429),(299,404),(294,367)])
 pair('upper',[(248,381),(253,391),(261,421),(274,456),(289,461),(273,529),(264,545),(222,538),(217,520),(231,486),(239,449),(221,430),(220,410),(237,391)])
 pair('fore',[(220,517),(236,501),(269,507),(273,514),(259,558),(245,598),(234,629),(218,659),(187,695),(166,688),(144,670),(156,642),(156,625),(165,628),(166,604),(186,581),(202,546),(215,532)])
 pair('hand',[(149,678),(163,688),(178,695),(167,725),(141,760),(80,768),(78,724)])
head=Path('../04_head_rig_prototype/head_editor_v2.html').read_text(encoding='utf8')
engine=head.split('<script>')[1].split('const el=')[0]
base=uri('../04_head_rig_prototype/head_layers_512/head_base_512.png')
html=Path('studio.template').read_text(encoding='utf8').replace('/*ENGINE*/',engine).replace('/*PARTS*/',json.dumps(dict(parts,head=[0,0,base]))).replace('/*RIG*/',Path('body.js').read_text(encoding='utf8'))
Path('index.html').write_text(html.replace('ORIGINAL_ART',uri('../01_base_character/char_transparent.png')),encoding='utf8')

