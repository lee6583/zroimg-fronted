import type { DocsPageContent } from "../types";

export const billing: DocsPageContent = {
  navTitle: "Balance and Billing",
  title: "Balance and Billing",
  description: "Learn how CNY top-ups, generation charges, rewards and automatic refunds work.",
  body: `
## Account balance {#points}
ZroImg bills in Chinese yuan. Web generation, the infinite canvas, AI polish and the open API use the same account balance. Check it on the [Dashboard](/dashboard) or in the account menu.
## Pricing units {#pricing-units}
The unit price of each model is configured by the platform and may change as models are adjusted. The estimated cost shown in the generation interface and on the [Pricing page](/pricing) is authoritative; this page only explains the calculation rules.
| Type | Billing unit | Calculation |
| --- | --- | --- |
| Image generation | Per image (image) | Price per image × number of images; rates may vary by mode and quality |
| Video generation (per second) | Per second (second) | Price per second × output duration, rounded to cents for the whole video; some models charge extra for references |
| Video generation (per request) | Per request (request) | A fixed price per video regardless of duration; some models charge extra for references |
| AI prompt polish | Per request (request) | A fixed number of price per polish, shown on the button |
> [!NOTE]
> The same model may have different unit prices for different quality levels and resolutions. Before you submit, the interface shows "Estimated cost: an amount in CNY", which is calculated by the server.
## When you are charged {#when-charged}
1. Before you submit a task, the interface shows the estimated cost based on the selected model and parameters.
2. When you click generate, the server calculates the final cost at the current price; the task is created and charged immediately only if your balance is sufficient. If your balance is insufficient, no task is created and nothing is charged.
3. The price is locked once the task is created; later model price changes do not affect it.
4. Task succeeds: the charge is final and does not change.
## Automatic refunds on failure {#refunds}
If a generation fails (for example, due to an upstream model error or a generation timeout), the amount charged for that task are **automatically refunded in full** to your balance; no manual request is needed. Failed AI polish requests are refunded automatically as well.
Each refund happens only once, and you can see failed tasks and their failure reasons in your [Creation history](/history). If you believe a charge is incorrect, contact us via [Feedback](/tickets) and include the task ID.
> [!TIP]
> Tasks submitted through the open API follow the same rules: failed tasks are refunded automatically. Combined with the \`Idempotency-Key\` request header, network retries won't result in duplicate charges either. See the [API overview](/docs/api/overview#idempotency).
## Top-ups and rewards {#get-points}
### Sign-up bonus {#signup-bonus}
New users may receive sign-up funds to get familiar with the generation workflow. Whether a bonus is offered, and how much, is shown on the sign-up page.
### Daily check-in {#check-in}
You can check in once a day on the [Dashboard](/dashboard) to claim a reward; the page shows how much you can claim each day and your check-ins for the week. The check-in feature and reward amounts are configured by the platform and may change.
### Top up {#packages}
On the [Top up page](/credits), choose a package or enter a custom amount. The full amount paid is added to your balance without a separate top-up fee: pay ¥10.29 and receive ¥10.29. Funds are added automatically after payment. View your order in [My orders](/billing). Older orders follow the terms recorded when they were created.
## FAQ {#faq}
### Can the estimated cost differ from the actual charge? {#faq-estimate}
The estimated cost uses the same calculation rules as submission. The final charge differs only if a price change happens to occur after you view the estimate and before you submit; once a task is created, the price at creation time applies.
### If I close the page mid-generation, am I still charged? {#faq-close}
Tasks run on the server, so closing the page doesn't affect generation and doesn't trigger a refund. You can view the result in your creation history when it's done; if the task ultimately fails, charges are refunded automatically.
### Do the API and web app share a balance? {#faq-api}
No. API keys belong to your account and consume the same account balance. You can check it with the [balance endpoint](/docs/api/balance).
`,
};
