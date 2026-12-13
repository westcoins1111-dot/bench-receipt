import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {exampleSignature as sig,exampleRecipient as wallet,signatureFrom,recipientFrom,invoiceCents,parsePayment,priorQuote,compare,explorerLink} from '../receipt.mjs';
const sample = JSON.parse(readFileSync(new URL('../data/example.json',import.meta.url)));
const good = () => structuredClone(sample.tx);
const pay = parsePayment(good(),sig,wallet);
const quote = priorQuote(sample.prices,pay.blockTime);

test('finalized public transfer and as-of price reproduce all example amounts',() => {
  assert.equal(pay.lamports,700346219);
  assert.equal(pay.blockTime * 1000 - quote.timestamp,38000);
  assert.deepEqual(compare(pay,quote,4000),{valueCents:4021,dueCents:4000,difference:21});
  assert.equal(compare(pay,quote,4250).difference,-229);
  assert.equal(compare(pay,quote,4021).difference,0);
});
test('mainnet links, signatures, addresses and dollar input',() => {
  for (const input of [sig,explorerLink(sig),'https://solscan.io/tx/'+sig]) assert.equal(signatureFrom(input),sig);
  for (const input of ['abc','1'.repeat(63),explorerLink(sig)+'?cluster=devnet','https://other.example/tx/'+sig]) assert.throws(()=>signatureFrom(input));
  assert.equal(recipientFrom(wallet),wallet);
  assert.throws(()=>recipientFrom(sig));
  assert.equal(invoiceCents('001.01'),101);
  for (const value of ['0','-2','1.999','1e2','Infinity','']) assert.throws(()=>invoiceCents(value));
});
test('irrelevant, unfinalized, failed, complex and self transfers cannot cover the invoice',() => {
  assert.throws(()=>parsePayment(good(),sig,pay.source),/mismatch/);
  assert.throws(()=>parsePayment(null,sig,wallet),/finalized/);
  for (const change of [
    t=>{t.meta.err={InstructionError:[0,'failed']};},t=>{t.transaction.signatures[0]='wrong';},
    t=>{t.transaction.message.instructions.push({programId:'other'});},
    t=>{t.meta.innerInstructions=[{instructions:[{}]}];},t=>{t.transaction.message.accountKeys[0].pubkey=wallet;},
    t=>{t.transaction.message.instructions.find(x=>x.program==='system').parsed.info.source=wallet;}
  ]) {const t=good();change(t);assert.throws(()=>parsePayment(t,sig,wallet));}
});
test('valuation excludes future, stale, invalid and unavailable quotes',()=>{
  const t=pay.blockTime*1000;
  assert.equal(priorQuote([[t+1,1],[t-25,4],[t-50,3],[t,0]],pay.blockTime).usdPerSol,4);
  for(const rows of [[],[[t+1,1]],[[t-65*60000-1,1]],[[t,Infinity]]]) assert.throws(()=>priorQuote(rows,pay.blockTime));
  assert.equal(compare({...pay,lamports:1000000000},{usdPerSol:1.005},100).valueCents,101);
});
