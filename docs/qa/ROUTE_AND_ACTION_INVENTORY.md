# Filesystem route inventory — initial enumeration, action audit incomplete

Generated from `app/**/page.tsx` and `app/**/route.ts` after local changes. This lists route templates, not all prerendered instances or catch-all operations. It does **not** certify navigation, authorization, data paths, actions, loading/error states, SEO or browser coverage; those require a separate route-by-route audit.

Found 67 page files and 23 handler files.

| Route template | Source | Kind |
| --- | --- | --- |
| `/about` | `app/about/page.tsx` | Page |
| `/acceptable-use` | `app/acceptable-use/page.tsx` | Page |
| `/admin/login` | `app/admin/login/page.tsx` | Page |
| `/admin` | `app/admin/page.tsx` | Page |
| `/api/admin/[...path]` | `app/api/admin/[...path]/route.ts` | Handler |
| `/api/auth/forgot-password` | `app/api/auth/forgot-password/route.ts` | Handler |
| `/api/auth/login` | `app/api/auth/login/route.ts` | Handler |
| `/api/auth/recovery-status` | `app/api/auth/recovery-status/route.ts` | Handler |
| `/api/auth/resend-verification` | `app/api/auth/resend-verification/route.ts` | Handler |
| `/api/auth/reset-password` | `app/api/auth/reset-password/route.ts` | Handler |
| `/api/auth/signup` | `app/api/auth/signup/route.ts` | Handler |
| `/api/auth/verification-status` | `app/api/auth/verification-status/route.ts` | Handler |
| `/api/contact` | `app/api/contact/route.ts` | Handler |
| `/api/jobs/email-outbox` | `app/api/jobs/email-outbox/route.ts` | Handler |
| `/api/jobs/inventory-expiry` | `app/api/jobs/inventory-expiry/route.ts` | Handler |
| `/api/media/[id]` | `app/api/media/[id]/route.ts` | Handler |
| `/api/onboarding/draft` | `app/api/onboarding/draft/route.ts` | Handler |
| `/api/onboarding/payment/order` | `app/api/onboarding/payment/order/route.ts` | Handler |
| `/api/onboarding/payment/status` | `app/api/onboarding/payment/status/route.ts` | Handler |
| `/api/onboarding/payment/verify` | `app/api/onboarding/payment/verify/route.ts` | Handler |
| `/api/onboarding/slug` | `app/api/onboarding/slug/route.ts` | Handler |
| `/api/onboarding/submit` | `app/api/onboarding/submit/route.ts` | Handler |
| `/api/seller/[...path]` | `app/api/seller/[...path]/route.ts` | Handler |
| `/api/seller` | `app/api/seller/route.ts` | Handler |
| `/api/store/v1/[...path]` | `app/api/store/v1/[...path]/route.ts` | Handler |
| `/api/webhooks/razorpay` | `app/api/webhooks/razorpay/route.ts` | Handler |
| `/auth/callback` | `app/auth/callback/route.ts` | Handler |
| `/blog/[slug]` | `app/blog/[slug]/page.tsx` | Page |
| `/blog` | `app/blog/page.tsx` | Page |
| `/contact` | `app/contact/page.tsx` | Page |
| `/dashboard/account/notifications` | `app/dashboard/account/notifications/page.tsx` | Page |
| `/dashboard/account` | `app/dashboard/account/page.tsx` | Page |
| `/dashboard/account/profile-photo` | `app/dashboard/account/profile-photo/page.tsx` | Page |
| `/dashboard/account/security` | `app/dashboard/account/security/page.tsx` | Page |
| `/dashboard/analytics/conversion` | `app/dashboard/analytics/conversion/page.tsx` | Page |
| `/dashboard/analytics` | `app/dashboard/analytics/page.tsx` | Page |
| `/dashboard/analytics/products` | `app/dashboard/analytics/products/page.tsx` | Page |
| `/dashboard/analytics/sales` | `app/dashboard/analytics/sales/page.tsx` | Page |
| `/dashboard/analytics/traffic` | `app/dashboard/analytics/traffic/page.tsx` | Page |
| `/dashboard/categories/[id]` | `app/dashboard/categories/[id]/page.tsx` | Page |
| `/dashboard/categories/new` | `app/dashboard/categories/new/page.tsx` | Page |
| `/dashboard/categories` | `app/dashboard/categories/page.tsx` | Page |
| `/dashboard/discounts/[id]` | `app/dashboard/discounts/[id]/page.tsx` | Page |
| `/dashboard/discounts/[id]/usage` | `app/dashboard/discounts/[id]/usage/page.tsx` | Page |
| `/dashboard/discounts/new` | `app/dashboard/discounts/new/page.tsx` | Page |
| `/dashboard/discounts` | `app/dashboard/discounts/page.tsx` | Page |
| `/dashboard/orders/[id]/edit` | `app/dashboard/orders/[id]/edit/page.tsx` | Page |
| `/dashboard/orders/[id]` | `app/dashboard/orders/[id]/page.tsx` | Page |
| `/dashboard/orders` | `app/dashboard/orders/page.tsx` | Page |
| `/dashboard` | `app/dashboard/page.tsx` | Page |
| `/dashboard/products/[id]` | `app/dashboard/products/[id]/page.tsx` | Page |
| `/dashboard/products/[id]/preview` | `app/dashboard/products/[id]/preview/page.tsx` | Page |
| `/dashboard/products/new` | `app/dashboard/products/new/page.tsx` | Page |
| `/dashboard/products` | `app/dashboard/products/page.tsx` | Page |
| `/dashboard/store/branding` | `app/dashboard/store/branding/page.tsx` | Page |
| `/dashboard/store` | `app/dashboard/store/page.tsx` | Page |
| `/dashboard/store/policies` | `app/dashboard/store/policies/page.tsx` | Page |
| `/dashboard/store/preview` | `app/dashboard/store/preview/page.tsx` | Page |
| `/dashboard/store/settings` | `app/dashboard/store/settings/page.tsx` | Page |
| `/dashboard/store/shipping` | `app/dashboard/store/shipping/page.tsx` | Page |
| `/dashboard/subscription/history` | `app/dashboard/subscription/history/page.tsx` | Page |
| `/dashboard/subscription` | `app/dashboard/subscription/page.tsx` | Page |
| `/dashboard/subscription/payment` | `app/dashboard/subscription/payment/page.tsx` | Page |
| `/dashboard/subscription/plans` | `app/dashboard/subscription/plans/page.tsx` | Page |
| `/dashboard/subscription/renew` | `app/dashboard/subscription/renew/page.tsx` | Page |
| `/faq` | `app/faq/page.tsx` | Page |
| `/features` | `app/features/page.tsx` | Page |
| `/forgot-password` | `app/forgot-password/page.tsx` | Page |
| `/how-it-works` | `app/how-it-works/page.tsx` | Page |
| `/login` | `app/login/page.tsx` | Page |
| `/onboarding` | `app/onboarding/page.tsx` | Page |
| `/onboarding/payment` | `app/onboarding/payment/page.tsx` | Page |
| `/` | `app/page.tsx` | Page |
| `/pricing` | `app/pricing/page.tsx` | Page |
| `/privacy` | `app/privacy/page.tsx` | Page |
| `/refund-policy` | `app/refund-policy/page.tsx` | Page |
| `/reset-password` | `app/reset-password/page.tsx` | Page |
| `/signup` | `app/signup/page.tsx` | Page |
| `/store/[slug]/cart` | `app/store/[slug]/cart/page.tsx` | Page |
| `/store/[slug]/checkout` | `app/store/[slug]/checkout/page.tsx` | Page |
| `/store/[slug]/collection/[collection]` | `app/store/[slug]/collection/[collection]/page.tsx` | Page |
| `/store/[slug]/order/[token]` | `app/store/[slug]/order/[token]/page.tsx` | Page |
| `/store/[slug]/order` | `app/store/[slug]/order/page.tsx` | Page |
| `/store/[slug]` | `app/store/[slug]/page.tsx` | Page |
| `/store/[slug]/product/[product]` | `app/store/[slug]/product/[product]/page.tsx` | Page |
| `/store/[slug]/track` | `app/store/[slug]/track/page.tsx` | Page |
| `/terms` | `app/terms/page.tsx` | Page |
| `/use-cases/[slug]` | `app/use-cases/[slug]/page.tsx` | Page |
| `/use-cases` | `app/use-cases/page.tsx` | Page |
| `/verify-email` | `app/verify-email/page.tsx` | Page |

## Known incomplete catch-all operations

- `/api/seller/[...path]`: traffic and conversion analytics explicitly return not implemented; inventory and action authorization must be tested per operation.
- `/api/store/v1/[...path]`: inspect each public/guest operation separately; page routes do not establish data-path coverage.
- `/api/admin/[...path]`: inspect enabled and disabled admin access and mutation audit independently.

Filesystem metadata routes `app/sitemap.ts`, `app/robots.ts` and `app/icon.svg` are outside the `page.tsx`/`route.ts` enumeration above. The dynamic seller sitemap is not implemented.
