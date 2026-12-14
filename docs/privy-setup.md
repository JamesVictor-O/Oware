# Privy and Supabase setup for Oware

Every step below comes from Privy's docs (links inline). Where the docs say nothing, this file says **not documented** instead of guessing. Work top to bottom; each step lists the env var it fills. Put values in `.env.local` and never commit them.

## 1. Create the app

1. Sign in at https://dashboard.privy.io and create an app.
2. Copy the **App ID** to `NEXT_PUBLIC_PRIVY_APP_ID`. It is 25 characters long: the app shows a setup notice instead of the sign-in screens until it is set.
3. Copy the **App secret** to `PRIVY_APP_SECRET` (server only).
4. Under **Login methods**, turn on **Email**, **Google** and **External wallets** (Solana). Oware draws its own sign-in screens; the Privy modal only appears for "I already have a Solana wallet", for payers connecting a wallet, and for key export.
5. Under the app's allowed domains, add `http://localhost:3000` and your production domain.

The provider config in `src/components/providers.tsx` creates an embedded Solana wallet for users without one (`createOnLogin: "users-without-wallets"`) and never an EVM wallet.

## 2. Turn on TEE execution (required)

Signers used from the server and gas sponsorship both need TEE execution ([TEE migration guide](https://docs.privy.io/recipes/tee-wallet-migration-guide.md)):

1. Dashboard → **Wallets** → **Advanced** tab (https://dashboard.privy.io/apps?tab=advanced&page=wallets).
2. Click **Request access to migrate to TEE** and follow Privy's instructions.

This cannot be undone. Existing wallets migrate when their users next log in. Do this before anyone onboards, because migration resets delegated actions.

## 3. Create the signer (authorization key)

Docs: [Configure signers](https://docs.privy.io/wallets/using-wallets/signers/configure-signers.md), [Add signers](https://docs.privy.io/wallets/using-wallets/signers/add-signers.md).

1. Dashboard → **Wallet infrastructure** → **Authorization keys** → **Create new key**.
2. The modal shows a **key quorum ID** and a **private key**. Privy does not store the private key, so save it before closing the modal.
   - Key quorum ID → `NEXT_PUBLIC_PRIVY_SIGNER_ID`. This is the `signerId` the client passes to `addSigners`.
   - Private key → `PRIVY_AUTHORIZATION_PRIVATE_KEY` (server only). Paste it exactly as shown. The docs don't say whether it is base64 or whether it carries a `wallet-auth:` prefix, so don't add or remove anything.

No dashboard toggle for "enabling signers" is documented.

## 4. Create the policy

Docs: [Policies overview](https://docs.privy.io/controls/policies/overview.md), [Solana examples](https://docs.privy.io/controls/policies/example-policies/solana.md).

**Why the allowlist is by program ID only:** Jupiter swaps load accounts through address lookup tables, and Privy does not resolve lookup-table addresses. A rule that checks a destination or account address would reject every Jupiter swap. Program ID and instruction-name conditions do work with lookup-table transactions.

**How Privy evaluates policies:**
- Every instruction must match an ALLOW rule.
- Any DENY that matches wins.
- Anything that matches no rule is denied.

1. Dashboard → **Wallet infrastructure** → **Policies** → create a policy with the JSON below. Once the Oware program is deployed, add its ID (`NEXT_PUBLIC_OWARE_PROGRAM_ID`) to the `programId` list of both ALLOW rules. A placeholder string would not be a valid address.
2. Copy the policy ID to `NEXT_PUBLIC_PRIVY_POLICY_ID`. Onboarding passes it as the signer's override policy (`policyIds` in `addSigners`). Each signer can have only one override policy.

```json
{
  "version": "1.0",
  "name": "Oware fair-price buying",
  "chain_type": "solana",
  "rules": [
    {
      "name": "Allow Oware's buy programs (signTransaction)",
      "method": "signTransaction",
      "conditions": [
        {
          "field_source": "solana_program_instruction",
          "field": "programId",
          "operator": "in",
          "value": [
            "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
            "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
            "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
            "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
            "ComputeBudget111111111111111111111111111111",
            "11111111111111111111111111111111"
          ]
        }
      ],
      "action": "ALLOW"
    },
    {
      "name": "Allow Oware's buy programs (signAndSendTransaction)",
      "method": "signAndSendTransaction",
      "conditions": [
        {
          "field_source": "solana_program_instruction",
          "field": "programId",
          "operator": "in",
          "value": [
            "JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4",
            "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
            "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb",
            "ATokenGPvbdGVxr1b2hvZbsiqW5xWH25efTNsLJA8knL",
            "ComputeBudget111111111111111111111111111111",
            "11111111111111111111111111111111"
          ]
        }
      ],
      "action": "ALLOW"
    },
    {
      "name": "Never send SOL",
      "method": "*",
      "conditions": [
        {
          "field_source": "solana_system_program_instruction",
          "field": "instructionName",
          "operator": "in",
          "value": ["Transfer"]
        }
      ],
      "action": "DENY"
    },
    {
      "name": "Never move, burn or close tokens directly",
      "method": "*",
      "conditions": [
        {
          "field_source": "solana_token_program_instruction",
          "field": "instructionName",
          "operator": "in",
          "value": ["Transfer", "TransferChecked", "Burn", "CloseAccount"]
        }
      ],
      "action": "DENY"
    }
  ]
}
```

### Known limits (read before going live)

The two DENY rules matter because allowing the Token program by ID alone would also allow a plain token transfer to any address. Jupiter moves your tokens inside its own program, so a swap has no top-level token Transfer to block. Some cases the docs leave open:

- **Token-2022:** the docs don't say whether `solana_token_program_instruction` conditions also apply to Token-2022 instructions. If they don't, a top-level Token-2022 `TransferChecked` would pass. Most tokenized stocks are Token-2022, so treat this as open until Privy confirms it.
- **Approve, ApproveChecked, SetAuthority:** not in the documented instruction list, so they can't be denied by name.
- **Inner instructions (CPIs):** the docs say "every instruction" is evaluated and don't say whether that includes CPIs. If it does, the "Never send SOL" rule could block account creation inside the ATA program. `npm run test:signer` shows this right away.
- **DENY by `instructionName`:** the docs only show this field in ALLOW rules. The DENY form above has the same shape. The test script checks that a System transfer is actually refused.

The residual risk is bounded because the private key never leaves the server, and the server only builds Jupiter buys from the user's own USDC into their chosen stock and gold mints. Ask Privy support to confirm the Token-2022 behaviour before launch.

## 5. Gas sponsorship

Docs: [Gas setup](https://docs.privy.io/wallets/gas-and-asset-management/gas/setup.md), [Solana](https://docs.privy.io/wallets/gas-and-asset-management/gas/solana.md).

1. Dashboard → **Fee sponsorship** (https://dashboard.privy.io/apps?page=fee-sponsorship).
2. Use **Add credits** to fund prepaid billing.
3. Turn on **Sponsor gas fees** (App pays), then select **Solana** under **Supported chains**.
4. Turn on **Allow transactions from the client**. Cash-out to a wallet is signed by the receiver in the browser (`signAndSendTransaction` with `options: { sponsor: true }` in `src/components/dashboard/pages/cash-out.tsx`), because Oware's server signer is not allowed to move tokens. Oware asks for sponsorship only when the receiver's wallet has too little SOL for the fee itself. The trade-off: with this on, any signed-in user's embedded wallet can request sponsored transactions, so keep prepaid credits low and watch usage. Server buys still go through `sendSponsored` in `src/lib/privy/sponsor.ts`, with the daily cap.

Privy warns that sponsorship can be drained by repeatedly opening and closing token accounts. Oware guards against this in two ways:
- `withoutCloseAccount()` strips every Token or Token-2022 `CloseAccount` (discriminator 9) before compiling, and the policy denies `CloseAccount` too.
- Each user gets at most **20 sponsored transactions per UTC day**, counted atomically in Postgres (`claim_sponsored_tx`).

## 6. Supabase

1. Create a project and copy the **Project URL** to `SUPABASE_URL` and the **service_role** key to `SUPABASE_SERVICE_ROLE_KEY` (server only).
2. Run `supabase/migrations/20261209000000_profiles.sql`, either in the SQL editor or with `supabase db push`. It creates:
   - `profiles`, with the handle rules, the split total and the 10% Spend minimum enforced in SQL.
   - `sponsor_usage` and the `claim_sponsored_tx` function.
   - Row-level security switched on with no policies, so only the server can read or write.

## 7. Check it end to end

1. Run `npm run dev` and open `/start`. Sign in with Google, claim a link, set a split, then choose **Allow fair-price buying**.
2. In Supabase, the `profiles` row should have `auto_invest = true` and an `auto_invest_granted_at` time. The API sets these only after Privy reports the signer on the wallet (`additional_signers`).
3. Copy the user's Privy ID (Dashboard → **Users**) and run:
   ```
   npm run test:signer -- did:privy:…          # sign only
   npm run test:signer -- did:privy:… --send   # also broadcast, sponsored (spends 0.01 USDC)
   ```
   You should see "Buy signed" and "System transfer refused". If the transfer is signed, the policy is wrong: fix it before launch.
4. Sign out and open `/app`: you should land on `/start`. Open `/pay/<your-handle>` in a private window: it should load without sign-in and offer **Connect a wallet to pay**.
