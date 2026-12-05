const assert=require('node:assert/strict');
const test=require('node:test');
const {spawnSync}=require('node:child_process');
const {mkdtempSync,writeFileSync,rmSync}=require('node:fs');
const {tmpdir}=require('node:os');
const {join}=require('node:path');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const s=readFileSync(require.resolve('./revision'),'utf8');
const start=s.indexOf("const { docx, esc } = ");
const end=s.indexOf("\nconst PORTAL=",start);
const {docx}=vm.runInNewContext(s.slice(start,end)+'\n({docx})',{Buffer});
test('Word oficial usa Arial, negrita selectiva, numeración editable y XML válido',()=>{
 const dir=mkdtempSync(join(tmpdir(),'preludio-word-'));
 try{
  const p=join(dir,'oficio.docx'),a=join(dir,'analisis.docx');
  const x='Señora Ana <Prueba>\nASUNTO: Consulta & respuesta\n\n1. Primero\n\n2. Segundo\n\nSeparador\n4) Cuarto';
  writeFileSync(p,docx(x,{official:true}));writeFileSync(a,docx(x));
  const r=spawnSync('python',['-c',`
from zipfile import ZipFile
import xml.etree.ElementTree as E
import sys
p,a=sys.argv[1:]
w='{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
with ZipFile(p) as z:
 assert z.testzip() is None
 for n in z.namelist():
  E.fromstring(z.read(n))
 d=E.fromstring(z.read('word/document.xml'))
 assert all(f.attrib[w+'ascii']=='Arial' for f in d.iter(w+'rFonts'))
 assert [r.find(w+'t').text for r in d.iter(w+'r') if r.find(w+'rPr/'+w+'b') is not None]==['ASUNTO:']
 assert [n.attrib[w+'val'] for n in d.iter(w+'numId')]==['1','1','2']
 assert [n.attrib[w+'val'] for n in E.fromstring(z.read('word/numbering.xml')).iter(w+'startOverride')]==['1','4']
 assert b'Consulta &amp; respuesta' in z.read('word/document.xml')
with ZipFile(a) as z:
 assert 'word/numbering.xml' not in z.namelist()
 assert b'1. Primero' in z.read('word/document.xml')
`,p,a],{encoding:'utf8'});
  assert.equal(r.status,0,r.stderr);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
