import test from 'node:test'
import assert from 'node:assert/strict'
import {landingPage, memberPage} from '../frontend/src/pages/management/destination.mjs'

test('staff land directly in the studio and can still open the account page',()=>{
  for (const role of ['owner','admin','editor','viewer']) {
    assert.equal(landingPage(role),'manage')
    for (const route of ['register','login','manage']) assert.equal(memberPage(route,role),'manage')
    assert.equal(memberPage('account',role),'account')
  }
})
test('ordinary and unknown roles never land in the studio',()=>{
  for (const role of ['user',undefined,'other']) {
    assert.equal(landingPage(role),'account')
    for (const route of ['login','register','manage','content','legacy-events']) assert.equal(memberPage(route,role),'account')
    assert.equal(memberPage('account',role),'account')
  }
})

test('saved journeys are available from the account menu for members and staff',()=>{
  for(const role of ['user','owner']) assert.equal(memberPage('saved',role),'saved')
})
