"""Verify an exported WickCheck CSV using the compiled Anchor program in LiteSVM."""
import argparse
import hashlib
import subprocess
from pathlib import Path

from solders.instruction import AccountMeta, Instruction
from solders.keypair import Keypair
from solders.litesvm import LiteSVM
from solders.message import Message
from solders.pubkey import Pubkey
from solders.transaction import VersionedTransaction
from solders.transaction_metadata import FailedTransactionMetadata, TransactionMetadata

ROOT = Path(__file__).resolve().parent
PROGRAM = Pubkey.from_string("5DA2SvWFpwfpUrtCsQRsgh5FJthLJKeUg4dmRW8WzBM2")


def discriminator(name):
    return hashlib.sha256(name.encode()).digest()[:8]


def register(svm, issuer, digest):
    receipt, _ = Pubkey.find_program_address([b"wickcheck:csv:v1", bytes(issuer.pubkey()), digest], PROGRAM)
    instruction = Instruction(PROGRAM, discriminator("global:register_report") + digest, [
        AccountMeta(issuer.pubkey(), True, True), AccountMeta(receipt, False, True),
        AccountMeta(Pubkey.default(), False, False),
    ])
    creation = send(svm, issuer, instruction)
    if not isinstance(creation, TransactionMetadata):
        raise RuntimeError(creation)
    state = svm.get_account(receipt)
    assert state.owner == PROGRAM and state.data[:8] == discriminator("account:Receipt")
    assert state.data[8:40] == bytes(issuer.pubkey()) and state.data[40:72] == digest
    return receipt, state


def send(svm, signer, instruction):
    message = Message.new_with_blockhash([instruction], signer.pubkey(), svm.latest_blockhash())
    return svm.send_transaction(VersionedTransaction(message, [signer]))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--program", type=Path, default=ROOT / "target/deploy/wickcheck_receipt.so")
    parser.add_argument("--csv", type=Path, help="Defaults to the exact browser exporter for the recorded WINSTON case")
    args = parser.parse_args()
    contents = args.csv.read_bytes() if args.csv else subprocess.check_output(["node", str(ROOT / "export-example.mjs")])
    digest = hashlib.sha256(contents).digest()
    svm = LiteSVM()
    svm.add_program_from_file(PROGRAM, args.program)
    issuer, reader = Keypair(), Keypair()
    for signer in (issuer, reader):
        svm.airdrop(signer.pubkey(), 1_000_000_000)
    receipt, state = register(svm, issuer, digest)

    def verify(expected_publisher, file_digest):
        data = discriminator("global:verify_report") + bytes(expected_publisher) + file_digest
        return send(svm, reader, Instruction(PROGRAM, data, [AccountMeta(receipt, False, False)]))

    assert isinstance(verify(issuer.pubkey(), digest), TransactionMetadata)
    # A single-byte modification to the file must fail against the original receipt.
    changed = bytearray(contents)
    changed[len(changed) // 2] ^= 1
    for publisher, candidate, error_name in [
        (issuer.pubkey(), hashlib.sha256(changed).digest(), "DigestMismatch"),
        (reader.pubkey(), digest, "PublisherMismatch"),
    ]:
        rejected = verify(publisher, candidate)
        assert isinstance(rejected, FailedTransactionMetadata) and any(error_name in log for log in rejected.meta().logs()), rejected
    assert svm.get_account(receipt).data == state.data
    print("SHA-256", digest.hex())
    print("Local SVM receipt", receipt)
    print("Original verified by an independent reader. Changed file and wrong publisher rejected.")


if __name__ == "__main__":
    main()
