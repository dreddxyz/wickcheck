use anchor_lang::prelude::*;

declare_id!("5DA2SvWFpwfpUrtCsQRsgh5FJthLJKeUg4dmRW8WzBM2");

const SEED: &[u8] = b"wickcheck:csv:v1";

#[program]
pub mod wickcheck_receipt {
    use super::*;

    pub fn register_report(ctx: Context<RegisterReport>, digest: [u8; 32]) -> Result<()> {
        ctx.accounts.receipt.set_inner(Receipt {
            publisher: ctx.accounts.publisher.key(),
            digest,
            slot: Clock::get()?.slot,
        });
        Ok(())
    }

    pub fn verify_report(
        ctx: Context<VerifyReport>,
        expected_publisher: Pubkey,
        file_digest: [u8; 32],
    ) -> Result<()> {
        let receipt = &ctx.accounts.receipt;
        require_keys_eq!(
            receipt.publisher,
            expected_publisher,
            ReceiptError::PublisherMismatch
        );
        require!(receipt.digest == file_digest, ReceiptError::DigestMismatch);
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(digest: [u8; 32])]
pub struct RegisterReport<'info> {
    #[account(mut)]
    pub publisher: Signer<'info>,
    #[account(
        init, payer = publisher, space = Receipt::DISCRIMINATOR.len() + Receipt::INIT_SPACE,
        seeds = [SEED, publisher.key().as_ref(), digest.as_ref()], bump
    )]
    pub receipt: Account<'info, Receipt>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct VerifyReport<'info> {
    #[account(seeds = [SEED, receipt.publisher.as_ref(), receipt.digest.as_ref()], bump)]
    pub receipt: Account<'info, Receipt>,
}

#[account]
#[derive(InitSpace)]
pub struct Receipt {
    pub publisher: Pubkey,
    pub digest: [u8; 32],
    pub slot: u64,
}

#[error_code]
pub enum ReceiptError {
    #[msg("This receipt belongs to a different publisher.")]
    PublisherMismatch,
    #[msg("The file digest differs from the published receipt.")]
    DigestMismatch,
}
