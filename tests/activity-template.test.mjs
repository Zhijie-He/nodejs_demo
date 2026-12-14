import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {migrateContent,validateActivities} from '../frontend/src/contentModel.mjs'
import {renderActivity} from '../frontend/src/pages/public/activityTemplate.mjs'
const seed=JSON.parse(fs.readFileSync(new URL('../backend/content/default.json',import.meta.url)))
test('both editions retain existing visual section structure and bilingual content',()=>{
 const c=migrateContent(seed);validateActivities(c);assert.deepEqual(migrateContent(c),c)
 for(const a of c.activities)for(const english of [true,false]){const html=renderActivity(a,c.activities,{english});assert(!html.includes('undefined'));assert.equal((html.match(/class="day-index"/g)||[]).length,9);assert(html.includes('section edition-overview'));assert(html.includes('class="day-list"'))}
 const previous=renderActivity(c.activities[1],c.activities);assert(previous.includes('recap-grid'));assert(previous.includes('scenery-grid'))
 const upcoming=renderActivity(c.activities[0],c.activities);for(const cls of ['chapter-grid','technology-grid','salon-agenda','info-table'])assert(upcoming.includes(cls))
})
test('copied activity renders edited data and scoped relationships with the same template',()=>{
 const c=migrateContent(seed),a=structuredClone(c.activities[0]);a.id='activity-new';a.year=2030;a.presentation.hero.headingEn='Updated title';a.presentation.hero.descriptionEn='<script>bad</script>';a.days[0].programme='Updated day';a.included='Updated inclusions';let org,feedback
 const html=renderActivity(a,[a],{english:true,organisations:id=>{org=id;return ''},feedback:id=>{feedback=id;return ''}})
 for(const text of ['Updated title','Updated day','Updated inclusions','&lt;script&gt;'])assert(html.includes(text));assert.equal(org,a.id);assert.equal(feedback,a.id)
 a.presentation.blocks.find(b=>b.layout==='technology').enabled=false;assert(!renderActivity(a,[a]).includes('technology-grid'))
})
test('migration preserves existing content overrides and rejects unsafe block links',()=>{
 const original=structuredClone(seed);original.copy.push({key:'上海与杭州：科技与文化之旅',zh:'定制标题',en:'Edited title'});const c=migrateContent(original);assert.equal(c.activities[0].presentation.hero.headingEn,'Edited title')
 c.activities[0].presentation.blocks.find(b=>b.layout==='technology').items[0].url='javascript:alert(1)';assert.throws(()=>validateActivities(c))
})
