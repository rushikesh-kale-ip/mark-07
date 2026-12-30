import test from 'node:test'
import assert from 'node:assert/strict'
import {pages,personalPages,primaryNavigation} from '../src/config/navigation.js'
test('primary navigation uses Configuration',()=>assert.deepEqual(primaryNavigation.map(item=>item.label),['Home','Configuration','Progress','Calendar','Rewards']))
test('health, journal, tasks and skill configuration remain reachable; economic tab removed',()=>{for(const path of ['/today','/journal','/tasks','/skills'])assert.ok(Object.hasOwn(pages,path));assert.equal(Object.hasOwn(pages,'/finance'),false);for(const path of [...Object.keys(personalPages),...primaryNavigation.map(i=>i.to)])assert.ok(Object.hasOwn(pages,path))})

test('Today’s Day retains the existing route',()=>assert.equal(pages['/today'],'Today’s Day'))
