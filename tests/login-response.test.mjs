import test from 'node:test'
import assert from 'node:assert/strict'
import {readApiResponse} from '../frontend/src/api/readApiResponse.mjs'

test('login handles gateway failures, empty or truncated JSON and real API errors',async()=>{
 for(const [status,body] of [[502,''],[503,'<html>'],[200,'{'],[200,''],[200,'null']]){
  await assert.rejects(readApiResponse(new Response(body,{status})),new RegExp('HTTP '+status))
 }
 await assert.rejects(readApiResponse(Response.json({error:'账号或密码错误'},{status:401})),/账号或密码错误/)
 assert.deepEqual(await readApiResponse(Response.json({user:{role:'owner'}})),{user:{role:'owner'}})
 assert.deepEqual(await readApiResponse(Response.json([])),[])
})
