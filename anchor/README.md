# WickCheck report receipts

A researcher exports an evidence CSV and signs a receipt for its SHA-256 digest. A reader hashes their copy and verifies it against the receipt and the publisher they trust. Editing one byte, including a line ending, produces a different digest. This check authenticates the publisher’s exact file. CoinGecko market observations and sampling decisions can be examined separately using the CSV’s source URLs.

## Run the local demonstration

The demo loads the compiled Rust program into LiteSVM, creates two temporary identities in memory, and uses the same WINSTON CSV exporter as the browser. Tested with Anchor 1.2.2, Solana CLI 4.1.2, Node.js 24 and Python 3.13. From this directory:

```sh
anchor build
python3 -m venv .venv
.venv/bin/python -m pip install solders==0.29.0
.venv/bin/python demo.py
```

To try a downloaded report, add `--csv /path/to/report.csv`. The output includes the digest, local receipt address and verification results. All transactions run inside the local VM. Wallet setup, a public RPC and SOL are unnecessary for this demo.

## Instructions

- `register_report(digest)` creates a receipt at the PDA derived from `["wickcheck:csv:v1", publisher_public_key, digest]`. The publisher must sign. The receipt stores their key, the 32-byte digest and the registration slot. The program exposes no update or close instruction.
- `verify_report(expected_publisher, file_digest)` checks the program-owned receipt and its PDA, then compares the expected signer identity and SHA-256 digest. Readers obtain the publisher’s public key independently. The report bytes stay off-chain.

The included program ID identifies the local fixture. No public deployment is configured.
