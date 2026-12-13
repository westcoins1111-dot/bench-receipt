const alphabet = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const systemProgram = '11111111111111111111111111111111';
const computeBudget = 'ComputeBudget111111111111111111111111111111';
const memoPrograms = new Set(['MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr', 'Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo']);
export const exampleSignature = '4WuFTJXzKSCxwfpSuADRcWHEHe2MszFEYQZwdD2Ndzhvasev3Dnqynvc4qCdvb4YD2BBfukC4XXcsWmbcfzxaTvh';
export const exampleRecipient = 'HgZxjkMYrTTuVAfrVbaiMm9Vwe2zH2SSCEAJ7Ezpn5sz';
export const explorerLink = signature => 'https://explorer.solana.com/tx/' + signature;

function base58(value, bytes, field) {
  if (!value || value.length > bytes * 1.4 || [...value].some(c => !alphabet.includes(c))) throw Error('Enter a valid ' + field + '.');
  let decoded = 0n;
  for (const c of value) decoded = decoded * 58n + BigInt(alphabet.indexOf(c));
  const leading = value.match(/^1*/)[0].length;
  const size = leading + (decoded ? Math.ceil(decoded.toString(16).length / 2) : 0);
  if (size !== bytes) throw Error('Enter a valid ' + field + '.');
  return value;
}

export function signatureFrom(input) {
  let value = input.trim();
  if (/^https?:/i.test(value)) {
    const url = new URL(value);
    const allowed = ['explorer.solana.com','solscan.io'].includes(url.hostname);
    if (!allowed || url.protocol !== 'https:' || url.port || url.username || url.password || !/^\/tx\/[^/]+\/?$/.test(url.pathname)) throw Error('Paste a Solana Explorer or Solscan transaction link, or its signature.');
    if (url.searchParams.has('cluster') && !['mainnet-beta','mainnet'].includes(url.searchParams.get('cluster'))) throw Error('Only mainnet payments can be checked.');
    value = url.pathname.split('/')[2];
  }
  return base58(value, 64, 'mainnet transaction signature');
}

export const recipientFrom = value => base58(value.trim(), 32, 'recipient wallet address');
export function invoiceCents(value) {
  if (!/^\d{1,9}(\.\d{1,2})?$/.test(value) || Number(value) === 0) throw Error('Enter a positive USD amount with up to two decimal places.');
  const [dollars, cents = ''] = value.split('.');
  return Number(dollars) * 100 + Number(cents.padEnd(2,'0'));
}

export function parsePayment(tx, signature, recipient) {
  if (!tx) throw Error('No finalized mainnet transaction was found. Check the link or try again after finalization.');
  if (!tx.meta || tx.meta.err !== null) throw Error('The transaction failed or its result is unavailable. No receipt can be issued.');
  if (tx.transaction?.signatures?.[0] !== signature || !Number.isSafeInteger(tx.blockTime) || tx.blockTime <= 0) throw Error('The RPC response is missing a matching signature or payment time.');
  const msg = tx.transaction.message;
  const relevant = msg.instructions.filter(ix => ix.programId !== computeBudget && !memoPrograms.has(ix.programId));
  if (relevant.length !== 1 || relevant[0].programId !== systemProgram || relevant[0].parsed?.type !== 'transfer' || tx.meta.innerInstructions?.some(group => group.instructions?.length)) throw Error('This receipt supports one direct native SOL transfer. Token payments, swaps and batches need separate review.');
  const {source,destination,lamports} = relevant[0].parsed.info;
  if (source === destination || msg.accountKeys?.[0]?.pubkey === destination) throw Error('Self-payments and recipient-paid fees need separate review.');
  if (destination !== recipient) throw Error('Recipient mismatch. This transfer went to a different wallet.');
  if (!Number.isSafeInteger(lamports) || lamports <= 0) throw Error('The transfer amount cannot be verified.');
  return {signature,recipient,source,lamports,blockTime:tx.blockTime,slot:tx.slot};
}

export function priceUrl(blockTime) {
  return 'https://api.coingecko.com/api/v3/coins/solana/market_chart/range?vs_currency=usd&from=' + (blockTime - 7200) + '&to=' + blockTime;
}
export function priorQuote(prices, blockTime) {
  const time = blockTime * 1000;
  const eligible = (prices ?? []).filter(([stamp,rate]) => Number.isSafeInteger(stamp) && stamp <= time && stamp >= time - 65*60000 && Number.isFinite(rate) && rate > 0);
  eligible.sort((a,b) => b[0]-a[0]);
  if (!eligible.length) throw Error('No CoinGecko price was available in the 65 minutes before this payment. Its USD value is unverified.');
  const [timestamp, usdPerSol] = eligible[0];
  return {timestamp, usdPerSol};
}
export function compare(payment, quote, dueCents) {
  const [whole, fraction=''] = String(quote.usdPerSol).split('.');
  if (!/^\d+$/.test(whole) || !/^\d*$/.test(fraction)) throw Error('Unsupported price precision.');
  const denominator = 1000000000n * (10n ** BigInt(fraction.length));
  const numerator = BigInt(payment.lamports) * BigInt(whole + fraction) * 100n;
  const valueCents = Number((numerator + denominator / 2n) / denominator);
  if (!Number.isSafeInteger(valueCents)) throw Error('USD estimate is too large.');
  return {valueCents, dueCents, difference:valueCents - dueCents};
}

const rpcHosts = ['https://solana-rpc.publicnode.com','https://api.mainnet-beta.solana.com'];
export async function fetchTransaction(signature) {
  for (const endpoint of rpcHosts) {
    try {
      const response = await fetch(endpoint, {method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(8000),
        body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getTransaction',params:[signature,{encoding:'jsonParsed',commitment:'finalized',maxSupportedTransactionVersion:1}]})});
      if (!response.ok) continue;
      const json = await response.json();
      if ('result' in json) return {tx:json.result, endpoint};
    } catch { /* Try the alternate public RPC. */ }
  }
  throw Error('The Solana RPC services could not return this transaction. Please retry shortly.');
}
export async function fetchPrices(blockTime) {
  const url = priceUrl(blockTime);
  try {
    const response = await fetch(url, {signal:AbortSignal.timeout(12000)});
    if (!response.ok) throw Error();
    const {prices} = await response.json();
    if (!Array.isArray(prices)) throw Error();
    return prices;
  } catch { throw Error('CoinGecko could not provide a historical price. No dollar coverage decision was made. Please retry later.'); }
}
