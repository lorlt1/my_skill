'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const example=fs.readFileSync(path.join(root,'rain-corner/world.json'),'utf8');
const published=fs.readFileSync(path.join(root,'rain-corner/RainCorner.html'),'utf8');
function build(t,world){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'my-rain-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  const src=path.join(dir,'world.json'),file=path.join(dir,'scene.html');
  fs.writeFileSync(src,JSON.stringify(world));
  const {status,stderr}=spawnSync('python',[path.join(root,'my/scripts/build_v05.py'),src,file],{encoding:'utf8'});
  if(status===null)throw Error('Python unavailable');
  return {status,stderr,html:fs.existsSync(file)?fs.readFileSync(file,'utf8'):''};
}
test('V0.5 example builds exactly and has no remote dependency',t=>{
  const {status,stderr,html}=build(t,JSON.parse(example));
  assert.equal(status,0,stderr);
  assert.equal(html.replaceAll('\r\n','\n'),published.replaceAll('\r\n','\n'));
  assert.doesNotMatch(html,/https?:\/\/|<script[^>]+src=|fetch\(/i);
});
test('V0.5 preserves alternate stories without active markup or fixed red labels',t=>{
  const world=JSON.parse(example);
  world.umbrella='#125533';
  world.story.forEach(s=>Object.keys(s).forEach(k=>s[k]=s[k].replaceAll('红伞','绿伞')));
  world.story[0].text='</script><script>unexpected()</script>';
  const {status,html}=build(t,world);
  assert.equal(status,0);
  assert.doesNotMatch(html,/红伞|<script>unexpected/);
  assert.deepEqual(JSON.parse(html.match(/id="world">([^]*?)<\/script>/)[1]),world);
});
test('V0.5 rejects incomplete stories, invalid rain and private extra fields',t=>{
  for(const change of [{story:[]},{rain:3},{raw_diary:'not for sharing'},{shop:''}]){
    const {status,html,stderr}=build(t,{...JSON.parse(example),...change});
    assert.notEqual(status,0);assert.match(stderr,/invalid field/);assert.equal(html,'');
  }
});
