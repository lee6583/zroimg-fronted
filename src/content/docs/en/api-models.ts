import type { DocsPageContent } from "../types";

export const apiModels: DocsPageContent = {
  navTitle: "Models",
  title: "Model List API",
  description:
    "GET /open/v1/models lists available image and video models with modes, ratios, quality or resolution, counts, durations, reference limits, defaults and pricing.",
  body: `
## List models {#list-models}
~~~http
GET /open/v1/models
~~~
Returns all models currently available to call. Models, parameters and prices change with platform configuration, so **read this endpoint in your program to determine the available parameters** instead of hard-coding them.
::: example listModels
## Response {#response}
The response below illustrates the structure. Use the IDs, parameters and prices returned by the live endpoint.
~~~json
{
  "object": "list",
  "data": [
    {
      "id": "gm_example_image",
      "object": "model",
      "name": "GPT Image 2",
      "type": "image",
      "modes": ["text_to_image", "image_to_image", "inpaint"],
      "ratios": ["1:1", "16:9", "9:16", "4:3", "3:4"],
      "qualities": ["low", "medium", "high", "auto"],
      "counts": [1, 2, 3, 4],
      "maxReferenceImages": 1,
      "defaults": { "mode": "text_to_image", "ratio": "1:1", "quality": "low", "count": 1 },
      "pricing": {
        "currency": "CNY",
        "unit": "image",
        "items": [
          { "mode": "text_to_image", "quality": "low", "price_cent": 10, "points": 10 },
          { "mode": "text_to_image", "quality": "medium", "price_cent": 15, "points": 15 }
        ]
      },
      "description": "Default image model"
    },
    {
      "id": "YOUR_VIDEO_MODEL_ID",
      "object": "model",
      "name": "Example Video",
      "type": "video",
      "modes": ["text_to_video", "image_to_video"],
      "ratios": ["16:9", "9:16"],
      "resolutions": ["720p"],
      "durations": [4, 6, 8],
      "maxReferenceImages": 9,
      "defaults": { "mode": "text_to_video", "ratio": "16:9", "resolution": "720p", "duration": 6 },
      "pricing": {
        "currency": "CNY",
        "unit": "request",
        "items": [
          { "mode": "text_to_video", "resolution": "720p", "price_cent": 40, "points": 40, "unit": "request" },
          { "mode": "image_to_video", "resolution": "720p", "price_cent": 40, "points": 40, "unit": "request", "reference_image_price_cent": 0, "reference_image_points": 0 }
        ]
      }
    }
  ]
}
~~~
Prices in the example only illustrate the format; actual values are those returned by the endpoint.
## Model object {#model-object}
| Field | Type | Description |
| --- | --- | --- |
| \`id\` | string | Site model ID (usually starting with \`gm_\`). Use this value when submitting, rather than the display name or upstream model name. |
| \`object\` | string | Always \`model\` |
| \`name\` | string | Display name |
| \`type\` | string | \`image\` or \`video\` |
| \`modes\` | string[] | Supported generation modes; see the table below |
| \`ratios\` | string[] | Supported aspect ratios, e.g. \`16:9\` |
| \`qualities\` | string[] | Image models only: supported quality levels |
| \`counts\` | number[] | Image models only: number of images that can be generated per request |
| \`resolutions\` | string[] | Video models only: supported resolutions |
| \`durations\` | number[] | Video models only: supported durations (seconds) |
| \`maxReferenceImages\` | number | Maximum number of reference images; 0 means reference images are not supported |
| \`defaults\` | object | Default values used for parameters omitted on submission |
| \`pricing\` | object | Billing method and prices; see below |
| \`description\` | string | Optional model description |
## Generation modes {#modes}
| Mode | Type | Description |
| --- | --- | --- |
| \`text_to_image\` | Image | Generate images from a prompt only |
| \`image_to_image\` | Image | Generate from 1 reference image |
| \`inpaint\` | Image | Inpainting: 1 source image plus a \`mask_url\` mask |
| \`text_to_video\` | Video | Generate videos from a prompt only |
| \`image_to_video\` | Video | Generate videos from reference images |
Image qualities \`low\`, \`medium\` and \`high\` correspond to roughly 1K, 2K and 4K output; \`auto\` is billed as \`medium\`.
## Pricing fields {#pricing}
\`pricing.unit\` determines how charges are calculated:
- \`image\`: price per image × number of images \`n\`.
- \`second\`: price per second × video duration \`duration\`.
- \`request\`: a fixed number of price per video.
Use \`price_cent\` for the unit price in CNY cents. Image-to-video may add \`reference_image_price_cent\` per reference image. The legacy fields \`points\` and \`reference_image_points\` retain the same numeric values.
When a video price item includes \`unit_price_milli_yuan\`, use it in preference to \`price_cent\`: it is measured in thousandths of a yuan. Multiply by output seconds, then round the total to the nearest cent, with halves rounded up. For example, 75 × 3 seconds is ¥0.225, billed as ¥0.23. The legacy \`price_cent\` and \`points\` fields remain integers.
The actual charge are given by \`cost_cent\` returned from the submit endpoint, under the same rules as the web app; see [Balance and billing](/docs/billing#pricing-units).
`,
};
