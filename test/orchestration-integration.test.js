import test from "node:test";
import assert from "node:assert/strict";
import {prepareSystemRequest} from "../src/orchestration/system-orchestrator.js";
import {registerBuiltInTools} from "../src/tools/register-tools.js";
import {invokeTool,listTools} from "../src/orchestration/tool-registry.js";
import {checkQuota} from "../src/governance/quota-manager.js";
import {resolveLearningConsent} from "../src/governance/consent-manager.js";
import {evaluatePolicy} from "../src/governance/policy-engine.js";
import {createCircuitBreaker} from "../src/resilience/circuit-breaker.js";
import {scoreBenchmark} from "../src/testing/benchmark-engine.js";
import {runUnitChecks} from "../src/testing/unit-test-runner.js";

test("system orchestrator prepares a routed task and plan",()=>{const r=prepareSystemRequest({message:"Tolong debug kode JavaScript"});assert.equal(r.identity,"NEILTzy Core");assert.equal(r.task.category,"coding");assert.ok(r.plan.steps.length>0);});
test("built-in tool registry invokes static code engine",async()=>{registerBuiltInTools();assert.ok(listTools().some(t=>t.name==="code_analysis"));const r=await invokeTool("code_analysis",{source:"const x = 1;"},{allowedTools:["code_analysis"]});assert.equal(r.status,"completed");assert.equal(r.result.executed,false);});
test("tool registry enforces allow-list",async()=>{registerBuiltInTools();const r=await invokeTool("document",{text:"hello"},{allowedTools:["calculator"]});assert.equal(r.status,"rejected");});
test("governance requires consent and approval for sensitive actions",()=>{assert.equal(resolveLearningConsent({explicitConsent:false,retainRequested:true}).allowed,false);assert.equal(checkQuota({used:9,limit:10,requested:2}).allowed,false);assert.equal(evaluatePolicy({action:"production_deploy"}).allowed,false);});
test("circuit breaker opens after threshold",()=>{const b=createCircuitBreaker({failureThreshold:2,now:()=>1000});b.failure();b.failure();assert.equal(b.state().status,"open");assert.equal(b.canRequest(),false);});
test("benchmark and unit runner report measured outcomes",async()=>{assert.equal(scoreBenchmark([{id:"a",expected:2,actual:2},{id:"b",expected:1,actual:0}]).score,50);const r=await runUnitChecks([{name:"ok",run:()=>true},{name:"bad",run:()=>false}]);assert.equal(r.status,"failed");});