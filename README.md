# Custom Online Store - Generation Blueprint

**Prepared:** 2026-12-28  
**Status:** Blueprint plus a runnable local demo. The production website has not been generated.

## Run the sample

The owner authorized a self-contained, dependency-free demo inside this directory. See `demo\README.md` for the implementation scope and detailed instructions.

```powershell
Set-Location .\website-blueprint\demo
npm start
```

Open **http://127.0.0.1:4173**. Node.js 22.13+ is required; no package installation or external account is needed. The local store now includes SQLite-backed carts, inventory and orders, simulated checkout, and protected admin access. Run `npm run admin:setup` in the demo directory to provision the administrator privately. No real payments or messages are sent. See `demo\BACKEND.md` for the implemented APIs and operational details.

The package registry was unavailable, so the owner approved native HTML/CSS/JavaScript for this sample and later approved a working local backend. The backend uses Node's built-in SQLite support to remain dependency-free. The Next.js/PostgreSQL production blueprint below is unchanged.

This package describes a complete, custom-coded online store inspired by the presentation of [AK by Amna Khan](https://www.akbyamnakhan.com/). It is intended for a business owner who wants to operate the store without editing code.

The chosen direction is a custom storefront and backend with a payment provider's hosted checkout, not Shopify. Recreate the general design approach using original branding and owned or licensed content. Do not copy the reference site's theme files, photographs, logo, text, or product catalogue.

## Files

| File | Purpose |
|---|---|
| [IMPLEMENTATION_PLAN.md](IMPLEMENTATION_PLAN.md) | Scope, visual direction, architecture, data model, commerce workflows, implementation phases, and deployment requirements. |
| [ACCEPTANCE_CRITERIA.md](ACCEPTANCE_CRITERIA.md) | Observable completion gates, failure scenarios, accessibility and performance targets, and launch evidence. |
| [website-builder.agent.md](website-builder.agent.md) | Reusable coding-agent instructions for implementing the plan in a separate website repository. |

Read this file first, then the implementation plan and acceptance criteria. The builder agent must use all three documents, not its own recollection of the reference website.

## Important repository boundary

These documents are stored in `mp-ffp-seller-api`. That Java API is unrelated to the website.

**Authorized demo exception:** the owner explicitly requested the local sample under `website-blueprint\demo`. Keep all demo files there. This does not authorize changes to Maven modules, Java application code, existing API agents, API contracts, or database schemas.

For the full production implementation, the owner must select a separate folder or repository unless they explicitly approve a different destination. Copy the entire `website-blueprint` directory into that new project's root. Keep that directory name so the agent's instructions resolve correctly.

## Business inputs

Complete this table in the copied package before the relevant implementation gate. Never put passwords, API secrets, payment credentials, or customer data in these documents or in chat.

| Input | Current decision | Needed before |
|---|---|---|
| Business type | Online store selling physical products | Decided |
| Build approach | Custom code with hosted payment checkout | Decided |
| Brand name | Dastoor by TK; Dastoor is the primary wordmark, by TK the secondary signature | Decided |
| Logo artwork, final tone, support contact | Text wordmark and reference-inspired palette implemented in the demo; remaining business content not supplied | Final branding and public release |
| Product categories, descriptions, sizes/options, prices, stock, photographs | Not supplied | Real catalogue and public release |
| Business registration/operating country and legal entity | Not supplied | Payment-provider selection |
| Store currency and selling countries | Not supplied | Real pricing, shipping, and checkout |
| Payment provider and supported payment methods | Not selected | Sandbox checkout integration |
| Shipping zones, rates, free-delivery threshold, dispatch/return address | Not supplied | Real checkout |
| Tax treatment and rounding policy | Owner/accountant approval required | Real checkout |
| Shipping, returns, privacy, and terms content | Owner/legal approval required | Public release |
| Initial administrator's approved identity | Not supplied | Real administrator access |
| Hosting, database, storage, email, and identity-provider accounts | Not selected | Connected staging environment |
| Domain and production deployment approval | Not supplied | Public launch |

Use the technical defaults in the implementation plan unless the owner changes them. Ask about genuinely blocking business decisions one at a time. Do not require every launch decision before building the local storefront.

## Safe local defaults

Use the owner-supplied name **Dastoor by TK**, with **Dastoor** dominant and **by TK** secondary. Keep the demo clearly labelled and create 12 synthetic products with original placeholder graphics. Include multiple variants, a sold-out variant, a related accessory, and several collections.

Use `USD` only as an explicitly labelled demonstration currency until the owner supplies the real currency. This is not a recommendation about the business's market or payment eligibility.

Demonstration mode must be visible to visitors and must not collect real payments, send real marketing messages, or imply that sample policies are approved. Production configuration must reject demonstration authentication, payment simulation, sample contact details, and missing required credentials.

## How to use the package

1. Create or choose a separate website repository and copy `website-blueprint` into its root.
2. Update the business inputs above with non-secret information available so far.
3. Open that new repository in your coding assistant.
4. Either attach the package as context, or copy `website-builder.agent.md` into the new repository's `.github\agents` directory and select **Custom Storefront Builder** in a compatible Copilot client.
5. Give the assistant the implementation prompt below. The Markdown files alone do not execute code or deploy a website.

If the client does not support custom agents, use `website-builder.agent.md` as ordinary prompt context. No particular AI model or multi-agent workflow is required.

### Implementation prompt

```text
Implement the custom online store described in:
- website-blueprint\README.md
- website-blueprint\IMPLEMENTATION_PLAN.md
- website-blueprint\ACCEPTANCE_CRITERIA.md

Follow website-blueprint\website-builder.agent.md.

First verify that this workspace is the approved, separate website project,
not mp-ffp-seller-api or a directory inside it. If the destination is unclear,
ask me before creating application files.

Start at Phase 0 and implement the phases in dependency order. Build a real
database-backed storefront and admin, not only a landing page or static mockup.
Use clearly labelled demo fixtures where business content is missing.
Ask one focused question at a time for decisions that block an integration.

Connect the chosen provider's sandbox checkout when the required business
decisions and privately configured credentials are available. Do not invent
credentials, process live payments, deploy publicly, or purchase services.

Work through the acceptance criteria and record actual evidence. If something
is blocked, complete independent work and report the blocker accurately.
Do not call the store production-ready while integrations or launch gates
remain incomplete. Do not stage, commit, or push unless I explicitly ask.
```

## Completion labels

| Label | Meaning |
|---|---|
| UI prototype | Responsive screens and sample content exist; business integrations are not complete. |
| Functional local store | Catalogue, cart, database, and applicable local admin flows work; external services may remain blocked. |
| Sandbox-complete store | All v1 features work with the selected services in test mode and pre-launch acceptance gates pass. |
| Production launch | Owner-approved content and live integrations are configured, deployment is explicitly approved, and launch gates pass. |

A prototype is useful progress, but it is not a complete commerce system. The implementation goal is **sandbox-complete v1**, followed by an explicitly approved production launch. Provider onboarding, merchant eligibility, domain ownership, legal decisions, and account access require the owner's participation.
