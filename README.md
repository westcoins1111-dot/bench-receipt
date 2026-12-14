# Bench Receipt

A repair shop quotes its work in dollars. A customer sends SOL and gives the shop a transaction link. Bench Receipt checks the expected recipient and values the transfer using the last available CoinGecko price before the payment.

[Open the app](https://westcoins1111-dot.github.io/bench-receipt/)

### Workshop usability trial

Give someone unfamiliar with crypto [the $42.50 workshop invoice](https://westcoins1111-dot.github.io/bench-receipt/?case=workshop). Ask them to read the receipt and decide whether to mark the invoice paid. Let them answer before offering help. Record their first answer, elapsed time, and any point where they asked for help. No wallet, transaction, or personal details are needed. The receipt uses the saved provider data. This is a test protocol awaiting participant observations.

## Try the fictional service deposit

The example pairs a fictional $40 piano-service deposit with an unrelated public mainnet transfer. It does not identify a real merchant, sale or customer. The transfer delivered 0.700346219 SOL. CoinGecko observed a price of $57.416568928742294 per SOL 38 seconds before the block. The resulting estimate is $40.21.

1. Open the app. The example works from the saved Solana and CoinGecko responses.
2. Set the invoice to $42.50 and press **Check receipt**. The receipt shows **$2.29 still due**.
3. Use **Recheck with live sources** to query the providers, or paste your own mainnet transaction, enter the receiving address from your invoice and check the result. The merchant supplies the expected address independently.
4. Open the transaction and price observations to inspect the evidence. **Print receipt** includes the full signature, recipient and reminder to check prior receipts before marking an invoice paid. The same $40.21 transfer also covers an entered amount of $35. Confirm which invoice it belongs to in your shop records.

![Example invoice and receipt](docs/receipt.png)
![Invoice with a remaining balance](docs/short.png)
![Transfer and price observations](docs/evidence.png)

## Run locally

Serve this directory over HTTP using any static web server. For example, with Python 3 installed, run `python -m http.server 8000` in this directory and open `http://localhost:8000`. Run `node --test` with Node 20 or newer to reproduce the checks. There is no build step. The included `.env.example` documents the zero-key configuration.

## How Solana is used

The browser calls mainnet `getTransaction` with finalized commitment and parsed instructions. It checks the signature, success status and recipient of a single native System Program transfer. Amounts come from the instruction in lamports. The sender's transaction fee is excluded. Compute-budget and memo instructions are allowed. Failed transactions, complex transfers, token payments, self-payments and recipient-paid fees require separate review. PublicNode is the primary RPC, with the public Solana endpoint as a fallback on service failure.

## How CoinGecko API is used

The browser requests the SOL/USD market chart over the two hours ending at the transaction's block time. It takes the newest positive observation at or before that time, rejects observations more than 65 minutes old and exposes the quote timestamp and source. Dollar coverage uses the quoted rate and rounds once to the nearest cent. The rate is an estimate of market value at payment time. Network outages, plan limits and insufficient price history can prevent a live valuation.

Only the saved example uses the archived responses in [data/example.json](data/example.json). Live checks send the public signature to a Solana RPC and the time range to CoinGecko. The invoice amount and expected address stay in the page. The app has no wallet connection or transaction-signing flow. It does not maintain a merchant ledger or match a transfer to an invoice identifier. Check the signature against prior receipts before marking an invoice paid.

## Project history

Built in December 2026 as a separate Consumer Apps entry for the CoinGecko Long Tail hackathon by Westcoins Research. The goal is to answer one everyday question for a shop owner using a single receipt.

[Solana transaction](https://explorer.solana.com/tx/4WuFTJXzKSCxwfpSuADRcWHEHe2MszFEYQZwdD2Ndzhvasev3Dnqynvc4qCdvb4YD2BBfukC4XXcsWmbcfzxaTvh) · [CoinGecko API](https://www.coingecko.com/en/api)
