import type { RoseVideoCapabilities, RoseVideoOptions } from "@/types/rose-video";
import { useVideoText } from "./video-text";
import styles from "./video.module.css";

const toggles = [
  "generate_audio",
  "watermark",
  "interpolate",
  "face_privacy",
  "face_split",
] as const;
const numbers = ["seed", "fps", "width", "height", "sampler_steps", "prompt_extend"] as const;
const textFields = ["negative_prompt", "preset", "task_type"] as const;

export function RoseVideoOptionsFields({
  capabilities,
  options,
  onChange,
}: {
  capabilities: RoseVideoCapabilities;
  options: RoseVideoOptions;
  onChange: (key: string, value: string | number | boolean | undefined) => void;
}) {
  const { t } = useVideoText();
  return (
    <div className={styles.videoPage__roseFields}>
      {toggles
        .filter((key) => capabilities.fields.includes(key))
        .map((key) => (
          <label key={key}>
            {t(`rose.fields.${key}`)}
            <select
              value={String(options[key] ?? "")}
              onChange={(e) =>
                onChange(key, e.target.value === "" ? undefined : e.target.value === "true")
              }
              required={capabilities.requiredFields.includes(key)}
            >
              <option value="">{t("rose.default")}</option>
              <option value="true">{t("rose.enabled")}</option>
              <option value="false">{t("rose.disabled")}</option>
            </select>
          </label>
        ))}
      {numbers
        .filter((key) => capabilities.fields.includes(key))
        .map((key) => (
          <label key={key}>
            {t(`rose.fields.${key}`)}
            <input
              type="number"
              step={1}
              min={key === "seed" ? undefined : key === "prompt_extend" ? -1 : 1}
              max={key === "prompt_extend" ? 1 : Number.MAX_SAFE_INTEGER}
              value={String(options[key] ?? "")}
              onChange={(e) =>
                onChange(key, e.target.value === "" ? undefined : e.target.valueAsNumber)
              }
              required={capabilities.requiredFields.includes(key)}
            />
          </label>
        ))}
      {textFields
        .filter((key) => capabilities.fields.includes(key))
        .map((key) => (
          <label key={key}>
            {t(`rose.fields.${key}`)}
            <input
              maxLength={5000}
              value={String(options[key] ?? "")}
              onChange={(e) => onChange(key, e.target.value || undefined)}
              required={capabilities.requiredFields.includes(key)}
            />
          </label>
        ))}
    </div>
  );
}
