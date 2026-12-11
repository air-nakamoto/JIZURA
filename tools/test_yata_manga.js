#!/usr/bin/env node
// Manga family smoke tests: use synthetic text only.
const assert = require('node:assert/strict'), fs = require('fs'), vm = require('vm'), path = require('path');
const J={}, window={J};
const ctx=vm.createContext({J,window,console,Intl,performance:{now:()=>0},document:{createElement:()=>({style:{},getContext:()=>({measureText:s=>({width:[...String(s)].length*10})})}),getElementById:()=>null},Image:class{},Path2D:class{},OffscreenCanvas:class{},HTMLCanvasElement:class{},AudioContext:class{},navigator:{language:'ja'},location:{href:'http://localhost/',search:''},localStorage:{getItem:()=>null},requestAnimationFrame:()=>0,cancelAnimationFrame:()=>{}});
const root=path.join(__dirname,'..','src');
for(const f of fs.readdirSync(root).filter(f=>f.endsWith('.js')&&f!=='12_ui.js').sort()) vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
const ids=J.STYLES.yata.families.mangaPanels;
assert.equal(ids.length,6);
for(const id of ids){
 const d=J.LAYOUTS[id]; assert.ok(d.mangaFamily); assert.equal(d.render,J.LAYOUTS.panels.render);
 const txt='あっ、時計が止まった！';
 const p=d.plan(J.rng(42),{text:txt,n:J.glyphCount(txt)},J.STYLES.yata);
 assert.equal(p.chunks.join(''),txt);
 if(id==='mangaPanelPunch') assert.equal(p.chunks[0],'あっ、');
}
const lyrics=ids.map((id,i)=>'[00:'+String(i*4).padStart(2,'0')+'.00]ヒマリ@'+id+'：あっ、時計が止まった！').join('\n');
const project=Object.assign(J.defaultProject(),{style:'yata',lyrics,seed:42});
const plan=J.plan(project,null);
assert.deepEqual(Array.from(plan.cuts.filter(c=>c.speaker==='ヒマリ'),c=>c.layout),Array.from(ids));
assert.equal(plan.hud,false);
console.log('Manga family smoke test passed');
