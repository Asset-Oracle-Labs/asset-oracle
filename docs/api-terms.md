# API Terms of Use

**Version 1 · Effective 2 December 2026**

These terms cover the Asset Oracle developer API: the Markets endpoints, Asset Oracle Data (`/v1/data`) and the Asset
Oracle Verify pilot (`/v1/verify`). You accept them when you create an API key on the
[Developers page](https://assetoracleapp.xyz/developers) and tick the box that says so. Using a key means you agree to
the following. The [Terms of Service](https://assetoracleapp.xyz/terms) and the
[Privacy Notice](https://assetoracleapp.xyz/privacy) also apply.

{% hint style="info" %}
This is the development-phase version of the API terms. It will be reviewed by a lawyer before mainnet, and the version
number will change when it is.
{% endhint %}

## 1. Data, not advice

- Market results, evidence and data feeds are provided **as is**. They come from public sources and data providers and
  can be late, incomplete or wrong.
- A market result is only final once it is final on-chain. Until then a proposed result can still be disputed and
  changed.
- Asset Oracle Data is a pilot. Feeds refresh every 1 to 24 hours. **Do not use them to secure funds, trigger
  liquidations or trade live.**
- Nothing in the API is financial, legal or tax advice.

## 2. Your key is yours

- Keep your key secret and call the API from your server, not from code your users can read.
- You are responsible for every request made with your key. If it leaks, revoke it and create a new one on the
  Developers page.
- Keys belong to the wallet that created them. Do not sell, share or lend them.

## 3. Fair use

- Stay within your plan's limits. Do not get around them with extra keys or wallets.
- Do not overload, attack, probe or try to break the API, and do not scrape the website to avoid the API's limits.
- Cache responses where you can. The `RateLimit-*` and `X-RateLimit-Daily-*` headers tell you how much you have left.

## 4. What you may build

Apps, bots, wallets, dashboards, research and other prediction markets are welcome. You may not:

- resell or redistribute the raw data as a data feed of your own;
- present a result as final, or as Asset Oracle's decision, before it is final on-chain;
- use the API for anything unlawful, or to mislead people.

Where it fits, show **"Data: Asset Oracle"** with a link to [assetoracleapp.xyz](https://assetoracleapp.xyz).

## 5. Third-party data

Much of the data comes from third-party providers (for example CoinGecko, CoinMarketCap, DefiLlama, FRED, the World
Bank, the IMF, football-data.org, API-Sports, RWA Pipe and AssetClaw). Their own terms can limit what you may do with
their data. If you republish data from the API, you are responsible for following those terms. Each response names its
provider and source link.

## 6. Plans and payments

- Testnet access is free while Asset Oracle is on testnet. Testnet data, markets and keys may be reset.
- Paid plans (mainnet) are paid on-chain in the network's stablecoin, for the period shown when you pay. Payments are
  not refunded, including when a key is turned off under section 8, except where the law requires it.
- Plan prices and limits can change; a change never shortens a period you have already paid for.

## 7. Changes to the API

Endpoints, fields and limits can change. On mainnet, breaking changes are announced on our channels and `/v1` keeps
working for at least 30 days after its replacement is released. On testnet, changes can happen at any time.

## 8. Turning keys off

We may lower a key's limits or turn it off if it breaks these terms, puts the service or other users at risk, or is
used unlawfully. Where we can, we tell you first.

## 9. Privacy

We record, per key, how many requests it makes each day, to apply limits and keep the service safe. Key secrets are stored only as hashes and cannot be shown again. Details are in the
[Privacy Notice](https://assetoracleapp.xyz/privacy).

## 10. No warranty

The API is provided as is, without any promise of uptime, accuracy or fitness for a purpose. To the extent the law
allows, Asset Oracle Labs is not liable for losses that come from using it or from not being able to use it.

## 11. Changes to these terms

We may update these terms. A new version is published on this page with its version number and date. Keys created
before a change keep working; continuing to use a key after a change means you accept the new version.

## Contact

Questions about these terms: [support@assetoracleapp.xyz](mailto:support@assetoracleapp.xyz?subject=API%20terms).
