import {signatureFrom,recipientFrom,invoiceCents,exampleSignature,exampleRecipient,fetchTransaction,fetchPrices,parsePayment,priorQuote,compare,explorerLink,priceUrl} from './receipt.mjs';

const $ = id => document.getElementById(id);
const money = cents => (cents/100).toLocaleString('en-US',{style:'currency',currency:'USD'});
const utc = time => new Date(time).toISOString().replace('T',' ').replace('.000Z',' UTC');
const sampleRequest = fetch('./data/example.json').then(r => r.ok ? r.json() : null).catch(() => null);
let revision = 0;
let exampleMode = true;
const workshopCase = new URLSearchParams(location.search).get('case') === 'workshop';

function status(title, message, attention=false) {
  const h = document.createElement('h3'), p = document.createElement('p');
  h.textContent = title;
  p.textContent = message;
  $('status').replaceChildren(h,p);
  $('ticket').dataset.tone = attention ? 'attention' : 'normal';
}
function clearResult() {
  $('receiptBody').hidden = $('evidencePanel').hidden = true;
  $('evidenceKind').textContent = 'MAINNET';
}
function result(payment, quote, due, saved) {
  const {valueCents,difference} = compare(payment,quote,due);
  status(difference >= 0 ? 'Transfer value covers entered amount' : 'Transfer value is short', 'Finalized SOL transfer to the expected wallet.', difference < 0);
  $('evidenceKind').textContent = saved ? 'SAVED EXAMPLE' : 'LIVE CHECK';
  $('value').textContent = money(valueCents);
  $('total').textContent = money(due);
  $('differenceLabel').textContent = difference < 0 ? 'Still due' : difference === 0 ? 'Remaining' : 'Above invoice';
  $('difference').textContent = money(Math.abs(difference));
  $('sol').textContent = (payment.lamports/1e9).toLocaleString('en-US',{maximumFractionDigits:9}) + ' SOL';
  $('receiptSource').textContent = saved ? 'FICTIONAL INVOICE · REAL TRANSFER' : 'USD ESTIMATE · COINGECKO';
  $('mode').textContent = saved ? 'SAVED PROVIDER RESPONSES' : 'LIVE PROVIDER RESPONSES';
  $('chainTime').textContent = utc(payment.blockTime*1000) + ' · block slot ' + payment.slot.toLocaleString('en-US');
  $('fullWallet').textContent = 'Recipient · ' + payment.recipient;
  $('explorer').href = explorerLink(payment.signature);
  $('printSignature').textContent = 'Transaction · ' + payment.signature;
  $('rate').textContent = '$' + quote.usdPerSol.toLocaleString('en-US',{maximumFractionDigits:6}) + ' per SOL · ' + utc(quote.timestamp);
  const seconds = Math.round((payment.blockTime*1000-quote.timestamp)/1000);
  $('age').textContent = 'Price sampled ' + (seconds < 60 ? seconds + ' seconds' : Math.floor(seconds/60) + 'm ' + seconds%60 + 's') + ' before the transfer. USD value rounded to cents.';
  $('prices').href = priceUrl(payment.blockTime);
  $('receiptBody').hidden = $('evidencePanel').hidden = false;
}
async function check() {
  const id = ++revision;
  clearResult();
  $('check').disabled = true;
  $('ticket').setAttribute('aria-busy','true');
  status('Checking receipt…','Looking up the transfer and its price observation.');
  try {
    const due = invoiceCents($('amount').value.trim());
    const recipient = recipientFrom($('recipient').value);
    const signature = signatureFrom($('signature').value);
    const saved = exampleMode && signature === exampleSignature ? await sampleRequest : null;
    const tx = saved ? saved.tx : (await fetchTransaction(signature)).tx;
    const payment = parsePayment(tx,signature,recipient);
    const prices = saved ? saved.prices : await fetchPrices(payment.blockTime);
    const quote = priorQuote(prices,payment.blockTime);
    if (id === revision) result(payment,quote,due,Boolean(saved));
  } catch (error) {
    if (id === revision) status('Needs review',error.message,true);
  } finally {
    if (id === revision) {
      $('check').disabled = false;
      $('ticket').setAttribute('aria-busy','false');
    }
  }
}
function loadExample() {
  exampleMode = true;
  $('amount').value = workshopCase ? '42.50' : '40.00';
  $('recipient').value = exampleRecipient;
  $('signature').value = explorerLink(exampleSignature);
  return check();
}
async function checkLive() {
  exampleMode = false;
  await check();
}
$('checkForm').addEventListener('submit',event => {event.preventDefault(); void check();});
$('checkForm').addEventListener('input',event => {
  revision++;
  if (event.target.id === 'signature') exampleMode = false;
  $('check').disabled = false;
  $('ticket').setAttribute('aria-busy','false');
  clearResult();
  status('Ready to check','Check the updated details to see a receipt.');
});
$('example').addEventListener('click',loadExample);
$('refresh').addEventListener('click',checkLive);
$('print').addEventListener('click',() => window.print());
if (workshopCase) {
  document.querySelector('.intro h1').textContent = 'Would you mark this paid?';
  document.querySelector('.deck').textContent = 'A piano workshop invoiced $42.50 for a service deposit. Read the receipt below. How much is still due, and what would you tell the customer?';
}
void loadExample();
