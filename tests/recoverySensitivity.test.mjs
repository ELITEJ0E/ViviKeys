import test from 'node:test';
import assert from 'node:assert/strict';
import {allowRecoveryCandidate,PROFILES,ANALYSIS_VERSION} from '../src/transcription.js';
const candidate=(overrides={})=>({start:0,end:.2,onsetConfidence:.72,frameSupport:.62,...overrides});
test('weak or inferred model events cannot be recovered in precision profiles',()=>{
 for(const profile of ['balanced','clean']){
  for(const n of [candidate({onsetConfidence:.30}),candidate({onsetConfidence:undefined}),candidate({frameSupport:.19}),candidate({frameSupport:undefined}),candidate({onsetConfidence:.51,frameSupport:.33})])
   assert.equal(allowRecoveryCandidate(n,profile),false);
 }
});
test('supported quiet notes and genuine short attacks survive recovery gate',()=>{
 assert.equal(allowRecoveryCandidate(candidate({velocity:.06}),'balanced'),true);
 assert.equal(allowRecoveryCandidate(candidate({end:.065,onsetConfidence:.93,frameSupport:.65}),'balanced'),true);
 assert.equal(allowRecoveryCandidate(candidate({end:.065,onsetConfidence:.66,frameSupport:.62}),'balanced'),false);
 assert.equal(allowRecoveryCandidate(candidate({retrigger:true,onsetConfidence:.65}),'balanced'),false);
 assert.equal(allowRecoveryCandidate(candidate({retrigger:true,onsetConfidence:.91}),'balanced'),true);
});
test('profile thresholds remain ordered and analysis version invalidates old results',()=>{
 assert.ok(PROFILES.clean.onset>PROFILES.balanced.onset&&PROFILES.balanced.onset>PROFILES.detailed.onset);
 assert.equal(ANALYSIS_VERSION,14);
});
