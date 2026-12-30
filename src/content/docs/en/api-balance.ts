import type { DocsPageContent } from "../types";

export const apiBalance: DocsPageContent = {
  navTitle: "Account Balance",
  title: "Account Balance API",
  description:
    "GET /open/v1/balance returns the account balance of the account that owns the API key. The API and web app share one balance; use it for pre-checks or alerts.",
  body: `
## Get balance {#get-balance}
~~~http
GET /open/v1/balance
~~~
Returns the available balance of the account that owns the API key. The API and the web app share the same account balance.
::: example balance
## Response {#response}
~~~json
{
  "currency": "CNY",
  "balance_cent": 1280,
  "points": 1280
}
~~~
| Field | Type | Description |
| --- | --- | --- |
| \`currency\` | string | Currency, always \`CNY\` |
| \`balance_cent\` | integer | Available balance in CNY cents |
| \`points\` | integer | Legacy alias for \`balance_cent\` |
For example, \`balance_cent: 1280\` means ¥12.80.
## Usage tips {#tips}
- Check your balance before batch submissions to avoid running into \`402 insufficient_points\` midway.
- Check your balance on a schedule and remind yourself to [top up](/credits) when it drops below a threshold.
- The balance endpoint is also the simplest way to verify that an API key is valid: an invalid key returns \`401 invalid_api_key\`.
`,
};
