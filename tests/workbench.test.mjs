import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {contentSignature,migrateContent} from '../frontend/src/contentModel.mjs'
import {copyCatalog} from '../frontend/src/copyCatalog.mjs'
const seed=JSON.parse(fs.readFileSync(new URL('../backend/content/default.json',import.meta.url)))
test('publication status compares migrated content instead of internal save numbers',()=>{
 const c=migrateContent(seed);assert.equal(contentSignature(seed),contentSignature(c));const changed=structuredClone(c);changed.settings.email='team@example.com';assert.notEqual(contentSignature(changed),contentSignature(c));changed.settings.email=c.settings.email;assert.equal(contentSignature(changed),contentSignature(c))
})
test('copy catalogue contains only currently rendered keys and page locations',()=>{
 const source=fs.readFileSync(new URL('../frontend/src/pages/public/portalPage.js',import.meta.url),'utf8');for(const [key,places] of Object.entries(copyCatalog)){assert(source.includes(key));assert(seed.copy.some(x=>x.key===key));assert(places.length);for(const p of places){assert(['home','travel','incubation','about','shared'].includes(p.page));assert(p.location)}}
 assert(copyCatalog['关于 China Tech Trip'].some(p=>p.page==='about'));assert.equal(copyCatalog['上海与杭州：科技与文化之旅'],undefined)
})
