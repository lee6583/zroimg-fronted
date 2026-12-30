import clsx from "clsx";
import { getFormatter, getTranslations } from "next-intl/server";
import table from "@/components/ui/data-table.module.css";
import { requestJava } from "@/server/java-api";
import type { ModelPrice } from "@/types/model-pricing";
import { getImageResolutionLabel } from "@/utils/generation-quality";
import { centsToYuan } from "@/utils/money";
import styles from "./pricing.module.css";

const modelTypes = ["image", "video"] as const;

export async function ModelPricing() {
  const [catalog, t, task, imageMode, videoMode, format] = await Promise.all([
    requestJava<ModelPrice[]>("/generation/public/model-prices").catch(() => null),
    getTranslations("pricing.models"),
    getTranslations("task"),
    getTranslations("generate.modes"),
    getTranslations("video.mode"),
    getFormatter(),
  ]);
  const yuan = (cents: number) => format.number(centsToYuan(cents), "currency");
  return (
    <section className={styles.pricing__models} aria-labelledby="model-pricing">
      <h2 id="model-pricing" className={styles.pricing__modelsTitle}>
        {t("title")}
      </h2>
      {catalog === null ? <p>{t("unavailable")}</p> : null}
      {catalog?.length === 0 ? <p>{t("empty")}</p> : null}
      {modelTypes.map((type) => {
        const models = catalog?.filter((model) => model.modelType === type);
        if (!models?.length) return null;
        const groupId = `model-pricing-${type}`;

        return (
          <section key={type} className={styles.pricing__modelGroup} aria-labelledby={groupId}>
            <h3 id={groupId}>{t(type)}</h3>
            <div
              className={table.dataTable__card}
              role="region"
              aria-labelledby={groupId}
              tabIndex={0}
            >
              <table className={clsx(table.dataTable, styles.pricing__modelTable)}>
                <colgroup>
                  <col className={styles.pricing__modelCol} />
                  <col />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col" className={table.dataTable__start}>
                      {t("model")}
                    </th>
                    <th scope="col" className={table.dataTable__start}>
                      {t("rates")}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {models.map((model) => (
                    <tr key={model.modelCode}>
                      <th scope="row" className={table.dataTable__start}>
                        <span className={table.dataTable__ellipsis} title={model.modelName}>
                          {model.modelName}
                        </span>
                      </th>
                      <td className={table.dataTable__start}>
                        <ul className={styles.pricing__rates}>
                          {model.rates.map((rate) => {
                            const mode =
                              rate.mode === "text_to_video" || rate.mode === "image_to_video"
                                ? videoMode(rate.mode)
                                : imageMode(rate.mode);
                            let variant = rate.variant;
                            if (type === "image") variant = getImageResolutionLabel(variant, task);
                            if (variant === "adaptive") variant = t("adaptive");
                            const price = format.number(rate.unitMilliYuan / 1_000, "currencyRate");

                            return (
                              <li key={`${rate.mode}:${rate.variant}:${rate.unit}`}>
                                <div className={styles.pricing__rateLine}>
                                  <span>{t("variant", { mode, variant })}</span>
                                  <span className={table.dataTable__num}>
                                    {t(`units.${rate.unit}`, { price })}
                                  </span>
                                </div>
                                {rate.referenceImageCents > 0 ? (
                                  <p>
                                    {t("referenceImage", { price: yuan(rate.referenceImageCents) })}
                                  </p>
                                ) : null}
                                {rate.referenceVideoCents > 0 ? (
                                  <p>
                                    {t("referenceVideo", { price: yuan(rate.referenceVideoCents) })}
                                  </p>
                                ) : null}
                                {rate.referenceVideoCentsPerSecond &&
                                rate.referenceVideoCentsPerSecond > 0 ? (
                                  <p>
                                    {t("referenceVideoSecond", {
                                      price: yuan(rate.referenceVideoCentsPerSecond),
                                    })}
                                  </p>
                                ) : null}
                              </li>
                            );
                          })}
                        </ul>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </section>
  );
}
