import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {migrateContent,projectLegacy,validateActivities,trashActivity,restoreActivity,purgeActivity,publicContent} from '../frontend/src/contentModel.mjs'
const seed=JSON.parse(fs.readFileSync(new URL('../backend/content/default.json',import.meta.url)))
test('migration preserves editions, organisations and feedback without modifying input',()=>{const before=JSON.stringify(seed),c=migrateContent(seed);validateActivities(c);assert.equal(JSON.stringify(seed),before);assert.deepEqual(migrateContent(c),c);assert.deepEqual(projectLegacy(c).journey2027.days,seed.journey2027.days);assert.equal(projectLegacy(c).feedback.length,seed.feedback.length)})
test('activities support additional years and flexible duration with draft validation',()=>{const c=migrateContent(seed),a=structuredClone(c.activities[0]);Object.assign(a,{id:'future-trip',year:2030,visibility:'draft',days:[],feedback:[],organisations:[]});c.activities.push(a);validateActivities(c);a.days=[{day:1,date:'',zh:'',theme:'',cn:'',programme:'',city:'',location:''}];validateActivities(c);a.visibility='public';assert.throws(()=>validateActivities(c))})
test('reject duplicate activity identifiers and dangling organisation references',()=>{const c=migrateContent(seed);c.activities.push(structuredClone(c.activities[0]));assert.throws(()=>validateActivities(c));c.activities.pop();c.activities[0].organisations.push({organisationId:'missing',roleZh:'参访',roleEn:'Visit'});assert.throws(()=>validateActivities(c))})
test('two activities in one year retain separate feedback ownership',()=>{const c=migrateContent(seed),a=structuredClone(c.activities[1]);a.id='another-2026';a.feedback=[{name:'Test',text:'Test fixture',approved:false}];c.activities.push(a);const projected=projectLegacy(c);assert.equal(projected.feedback.filter(f=>f.activityId==='journey-2026').length,seed.feedback.length);assert.equal(projected.feedback.filter(f=>f.activityId==='another-2026').length,1)})

test('trash and restore preserve content, remove legacy output, and never auto-publish',()=>{
 const c=migrateContent(seed),before=structuredClone(c.activities[1]);
 assert.equal(trashActivity(c,before.id),true);validateActivities(c);
 const projected=projectLegacy(c);assert.equal(projected.journey2026,undefined);assert.equal(projected.feedback.some(f=>f.activityId===before.id),false);
 const saved=JSON.parse(JSON.stringify(c));assert.equal(saved.activities[1].visibility,'draft');
 assert.equal(restoreActivity(saved,before.id),true);validateActivities(saved);
 assert.deepEqual(saved.activities[1],{...before,visibility:'draft'});
 assert.equal(trashActivity(c,'missing'),false);
})

test('permanent deletion removes only trashed activity and keeps shared institutions',()=>{
 const c=migrateContent(seed),id=c.activities[1].id,orgs=structuredClone(c.organisationLibrary)
 assert.throws(()=>purgeActivity(c,id))
 trashActivity(c,id);purgeActivity(c,id);validateActivities(c)
 assert.equal(c.activities.some(a=>a.id===id),false)
 assert.deepEqual(c.organisationLibrary,orgs)
 assert.equal(restoreActivity(c,id),false)
 assert.equal(projectLegacy(c).journey2026,undefined)
 assert.equal(projectLegacy(c).feedback.some(f=>f.activityId===id),false)
})

test('public content excludes drafts and trash including feedback and legacy fields',()=>{
 const c=migrateContent(seed);c.activities[1].visibility='draft';
 const x=structuredClone(c.activities[0]);x.id='hidden-copy';x.visibility='draft';c.activities.push(x)
 const result=publicContent(c)
 assert.deepEqual(result.activities.map(a=>a.id),['journey-2027'])
 assert.equal(result.journey2026,undefined)
 assert.equal(result.feedback.length,0)
 assert.equal(result.organisations.some(o=>o.activityId==='journey-2026'),false)
 assert.equal(c.activities.length,3)
 trashActivity(c,'journey-2027');assert.equal(publicContent(c).activities.length,0)
})

test('only explicitly approved feedback reaches either public representation',()=>{
 const draft=migrateContent(seed)
 draft.activities[0].feedback=[{name:'fixture',text:'visible',approved:true},
  {name:'fixture',text:'private-one',approved:false},{name:'fixture',text:'private-two'}]
 const result=publicContent(draft)
 assert.equal(JSON.stringify(result).includes('private-'),false)
 assert.equal(result.activities[0].feedback.length,1)
 assert.ok(result.feedback.some(f=>f.text==='visible'))
 assert.equal(draft.activities[0].feedback.length,3)
})
