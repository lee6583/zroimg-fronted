"use client";

import { centsToYuan } from "@/utils/money";
import clsx from "clsx";
import { SlidersHorizontal, Sparkles } from "lucide-react";
import type { ClipboardEvent, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { uploadMediaFile, uploadReferenceMedia } from "@/api/media/uploads";
import { AppSelect } from "@/components/ui/app-select";
import { Sheet, useIsMobile } from "@/components/ui/sheet";
import { PolishButton } from "@/features/polish/polish-button";
import { usePromptPolish } from "@/features/polish/use-prompt-polish";
import { getPastedImages } from "@/utils/clipboard-images";
import { isSupportedImageType, maxImageBytes } from "@/utils/media";
import { isContinuousDurations, trimReferences } from "@/utils/video-task";
import type { VideoGenerationMode, VideoModel, VideoPriceEstimate } from "@/types/video";
import type { RoseReferenceKind, RoseReferenceRole, RoseVideoOptions } from "@/types/rose-video";
import { RoseVideoOptionsFields } from "./rose-video-options";
import { VideoReferences } from "./video-references";
import type { PendingReference } from "./video-references";
import type { VideoReference } from "./video-references";
import { estimateVideoTask, isVideoMode, submitVideoTask } from "./video-submit";
import type { VideoTaskInput } from "./video-submit";
import { useVideoText } from "./video-text";
import styles from "./video.module.css";

const estimateDelayMs = 300;

type VideoForm = {
  model: string;
  prompt: string;
  mode: VideoGenerationMode | "";
  duration: number | null;
  ratio: string;
  resolution: string;
  references: VideoReference[];
  roseOptions?: RoseVideoOptions;
  frameMode?: boolean;
};

type SettingGroupProps = {
  title: string;
  children: ReactNode;
  hint?: string;
};

type OptionProps = {
  active: boolean;
  children: ReactNode;
  onClick: () => void;
};

type VideoSettingsProps = {
  models: VideoModel[];
  onCreated: () => Promise<void>;
};

function firstText(values: string[], defaultValue: string | null) {
  if (defaultValue && values.includes(defaultValue)) {
    return defaultValue;
  }
  return values[0] || "";
}

function firstNumber(values: number[], defaultValue: number | null) {
  if (defaultValue !== null && values.includes(defaultValue)) {
    return defaultValue;
  }
  return values[0] ?? null;
}

function getModel(models: VideoModel[], modelCode: string) {
  return models.find((model) => model.modelCode === modelCode) || null;
}

/** 图生视频最多参考图数量；旧接口不返回时按 1 张。 */
function videoModelLabel(model: VideoModel) {
  return model.provider === "rose"
    ? model.modelName.replace(/^Rose\s*·\s*/i, "") || model.modelCode
    : model.modelName;
}

function getMaxReferences(model: VideoModel | null) {
  const value = model?.supportParams.maxReferenceImages;
  if (value === undefined || value === null) {
    return 1;
  }
  return Math.max(value, 0);
}

function getMinReferences(model: VideoModel | null) {
  const value = model?.supportParams.minReferenceImages;
  if (!value || value < 1) {
    return 1;
  }
  return value;
}

function createForm(model: VideoModel | null, prompt = ""): VideoForm {
  if (!model) {
    return {
      model: "",
      prompt,
      mode: "",
      duration: null,
      ratio: "",
      resolution: "",
      references: [],
    };
  }

  const params = model.supportParams;
  const modes = model.supportModes.filter(isVideoMode);
  const defaultMode = params.defaults.mode;
  let mode: VideoGenerationMode | "" = modes[0] ?? "";
  if (defaultMode && isVideoMode(defaultMode) && modes.includes(defaultMode)) {
    mode = defaultMode;
  }
  const resolutions = params.resolutionsByMode[mode] ?? params.resolutions;
  const resolution = firstText(resolutions, params.defaults.resolution);

  return {
    model: model.modelCode,
    prompt,
    mode,
    duration: firstNumber(modelDurations(model, resolution), params.defaults.duration),
    ratio: firstText(params.ratios, params.defaults.ratio),
    resolution,
    references: [],
  };
}

function modelDurations(model: VideoModel | null, resolution: string) {
  const params = model?.supportParams;
  const allowed = params?.roseVideoCapabilities?.resolutionDurations[resolution];
  return (params?.durations ?? []).filter((duration) => !allowed || allowed.includes(duration));
}

export function VideoSettings(props: VideoSettingsProps) {
  const text = useVideoText();
  const t = text.t;
  const isMobile = useIsMobile();
  const [isSheetOpen, setSheetOpen] = useState(false);
  const firstModel = props.models[0] || null;
  const VIDEO_DRAFT_KEY = "video:draft";
  const videoDraft = (() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem(VIDEO_DRAFT_KEY);
      return raw ? (JSON.parse(raw) as VideoForm) : null;
    } catch {
      return null;
    }
  })();
  const [form, setForm] = useState<VideoForm>(() => {
    if (videoDraft) return videoDraft;
    return createForm(firstModel);
  });
  const [message, setMessage] = useState("");
  const [isSubmitting, setSubmitting] = useState(false);
  const [isUploading, setUploading] = useState(false);
  const [pendingKind, setPendingKind] = useState<RoseReferenceKind>("image");
  const [pendingRole, setPendingRole] = useState<RoseReferenceRole>("reference");
  const [pendingReferences, setPendingReferences] = useState<PendingReference[]>([]);
  const [referenceError, setReferenceError] = useState("");
  const [quote, setQuote] = useState<{ key: string; price: VideoPriceEstimate } | null>(null);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const polish = usePromptPolish({
    scene: "video",
    prompt: form.prompt,
    referenceMediaIds:
      form.mode === "image_to_video"
        ? form.references
            .filter((reference) => !reference.kind || reference.kind === "image")
            .map((reference) => reference.id)
        : [],
    textareaRef: promptRef,
    onApply: (prompt) => updateForm({ prompt }),
    onNotice: setMessage,
  });

  const model = getModel(props.models, form.model);
  const params = model?.supportParams || null;
  const rose = params?.roseVideoCapabilities;
  const modes = model?.supportModes.filter(isVideoMode) ?? [];
  const canUseReferenceImage = form.mode === "image_to_video";
  const resolutions = params?.resolutionsByMode[form.mode] ?? params?.resolutions ?? [];
  const maxReferences = rose
    ? Math.min(getMaxReferences(model), rose.limits.image?.count ?? 0)
    : getMaxReferences(model);
  const minReferences = getMinReferences(model);
  const imageReferences = form.references.filter((ref) => !ref.kind || ref.kind === "image");
  const referenceIds = imageReferences.map((reference) => reference.id);
  const hasAv = imageReferences.length !== form.references.length;
  const requiresFiveSeconds = rose?.model === "sd2.5-g" && (hasAv || imageReferences.length > 9);
  const durations = modelDurations(model, form.resolution).filter(
    (duration) => !requiresFiveSeconds || duration >= 5,
  );
  const isDurationSlider =
    durations.length > 8 &&
    isContinuousDurations(durations) &&
    form.duration !== null &&
    durations.includes(form.duration);
  const estimateKey = [
    form.model,
    form.mode,
    form.ratio,
    form.resolution,
    form.duration,
    rose
      ? JSON.stringify([form.references.map(({ id, role }) => [id, role]), form.roseOptions])
      : canUseReferenceImage
        ? referenceIds.length
        : 0,
  ].join("|");

  const estimate = quote?.key === estimateKey ? quote.price : null;

  function buildInput(): VideoTaskInput | null {
    if (!form.model || !form.mode || !form.ratio || !form.resolution || form.duration === null) {
      return null;
    }
    return {
      model: form.model,
      mode: form.mode,
      prompt: form.prompt.trim(),
      ratio: form.ratio,
      resolution: form.resolution,
      duration: form.duration,
      referenceMediaId: !rose && canUseReferenceImage ? referenceIds[0] : undefined,
      referenceMediaIds: !rose && canUseReferenceImage ? referenceIds : undefined,
      references: rose
        ? form.references.map((ref) => ({ mediaId: ref.id, role: ref.role ?? "reference" }))
        : undefined,
      roseOptions: rose ? form.roseOptions : undefined,
    };
  }

  // 参数变化后向后端试算价格（前端不维护计价公式），失败时不显示价格
  useEffect(() => {
    const input = buildInput();
    if (!input) {
      return;
    }

    let isActive = true;
    const timer = window.setTimeout(async () => {
      try {
        const price = await estimateVideoTask(input);
        if (isActive) {
          setQuote({ key: estimateKey, price });
        }
      } catch {
        if (isActive) {
          setQuote(null);
        }
      }
    }, estimateDelayMs);

    return () => {
      isActive = false;
      window.clearTimeout(timer);
    };
    // estimateKey 已包含 buildInput 用到的全部参数
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estimateKey]);

  function updateForm(nextForm: Partial<VideoForm>) {
    setForm((currentForm) => ({
      ...currentForm,
      ...nextForm,
    }));
  }

  // 切换模型：沿用提示词；新模型支持图生视频时保留参考图，超出上限的按上传顺序裁掉并提示
  function selectModel(modelCode: string) {
    if (isUploading) return;
    const nextModel = getModel(props.models, modelCode);
    const nextForm = createForm(nextModel, form.prompt);
    const nextModes = nextModel?.supportModes.filter(isVideoMode) ?? [];
    const canKeepReferences =
      !rose &&
      !nextModel?.supportParams.roseVideoCapabilities &&
      imageReferences.length > 0 &&
      nextModes.includes("image_to_video");
    let notice = "";

    if (canKeepReferences && nextModel) {
      const nextMax = getMaxReferences(nextModel);
      const nextResolutions =
        nextModel.supportParams.resolutionsByMode.image_to_video ??
        nextModel.supportParams.resolutions;
      nextForm.mode = "image_to_video";
      nextForm.resolution = firstText(nextResolutions, nextForm.resolution);
      const trimmed = trimReferences(form.references, nextMax);
      nextForm.references = trimmed.kept;
      const removed = trimmed.removed;
      if (removed > 0) {
        notice = t("settings.referenceTrimmed", { removed, max: nextMax });
      }
    }

    nextForm.duration = firstNumber(
      modelDurations(nextModel, nextForm.resolution),
      nextForm.duration,
    );
    if (!canKeepReferences && form.references.length > 0) notice = t("rose.referencesCleared");
    setReferenceError("");
    setForm(nextForm);
    setMessage(notice);
  }

  function selectMode(mode: VideoGenerationMode) {
    if (isUploading) return;
    const shouldClearReference = mode !== "image_to_video";
    const nextResolutions = params?.resolutionsByMode[mode] ?? params?.resolutions ?? [];
    const resolution = firstText(nextResolutions, form.resolution);
    updateForm({
      mode,
      resolution,
      duration: firstNumber(modelDurations(model, resolution), form.duration),
      frameMode: shouldClearReference ? false : form.frameMode,
      references: shouldClearReference
        ? form.references.filter((r) => r.kind && r.kind !== "image")
        : form.references,
    });
  }

  // 按选择顺序逐张上传，只上传剩余名额内的图片；上传中显示本地预览，失败原因显示在参考图区域内
  async function uploadReferences(
    files: File[],
    kind: RoseReferenceKind = "image",
    role: RoseReferenceRole = "reference",
  ) {
    if (isUploading) return;
    const limit = rose?.limits[kind];
    if (rose && !limit) return;
    const used = form.references.filter((r) => (r.kind ?? "image") === kind);
    const maxCount =
      role !== "reference" ? 1 : kind === "image" ? maxReferences : (limit?.count ?? 0);
    let slots = Math.max(maxCount - used.filter((r) => (r.role ?? "reference") === role).length, 0);
    if (rose?.maxFiles)
      slots = Math.max(0, Math.min(slots, rose.maxFiles - form.references.length));
    if (kind !== "image" && rose?.maxMediaFiles) {
      slots = Math.max(
        0,
        Math.min(slots, rose.maxMediaFiles - (form.references.length - imageReferences.length)),
      );
    }
    const accepted = files.slice(0, slots);
    const errors: string[] = [];
    if (files.length > accepted.length) {
      errors.push(t("rose.countLimit", { max: slots }));
    }

    const maxBytes = limit?.bytes ?? maxImageBytes;
    const maxMb = String(Math.floor((maxBytes / 1048576) * 10) / 10);
    let runningDuration = used.reduce((sum, ref) => sum + (ref.durationMs ?? 0), 0);
    const valid: File[] = [];
    for (const file of accepted) {
      if (kind === "image" && !isSupportedImageType(file.type)) {
        errors.push(t("settings.fileTypeInvalid", { name: file.name }));
      } else if (file.size <= 0 || file.size > maxBytes) {
        errors.push(t("settings.fileTooLarge", { name: file.name, max: maxMb }));
      } else {
        valid.push(file);
      }
    }

    setReferenceError(errors.join("\n"));
    setMessage("");
    if (valid.length === 0) {
      return;
    }

    const pending = valid.map((file) => ({
      key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
      name: file.name,
      previewUrl: kind === "image" ? URL.createObjectURL(file) : undefined,
    }));
    setPendingKind(kind);
    setPendingRole(role);
    setPendingReferences(pending);
    setUploading(true);
    try {
      for (const [index, file] of valid.entries()) {
        try {
          const asset =
            kind === "image" ? await uploadMediaFile(file) : await uploadReferenceMedia(file, kind);
          const duration = asset.durationMs ?? 0;
          if (
            limit &&
            (!limit.mimes.includes(asset.mimeType) ||
              (kind !== "image" &&
                (!duration ||
                  duration < limit.minMs ||
                  (limit.maxMs > 0 && duration > limit.maxMs) ||
                  (limit.totalMs > 0 && runningDuration + duration > limit.totalMs))))
          ) {
            throw new Error(t("rose.invalidReference"));
          }
          runningDuration += duration;
          const reference = {
            id: asset.id,
            name: asset.originalName || file.name,
            kind,
            role,
            durationMs: asset.durationMs,
          };
          setForm((currentForm) => {
            const nextReferences = [...currentForm.references, reference];
            return { ...currentForm, references: nextReferences };
          });
        } catch (error) {
          errors.push(
            t("settings.uploadFailed", { name: file.name, reason: text.errorText(error) }),
          );
          setReferenceError(errors.join("\n"));
        }
        setPendingReferences((current) =>
          current.filter((item) => item.key !== pending[index]?.key),
        );
      }
    } finally {
      for (const item of pending) {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      }
      setPendingReferences([]);
      setUploading(false);
    }
  }

  // 在提示词框里粘贴图片：模型支持图生视频时，等同于上传参考图（必要时自动切到图生视频）
  function pasteReferences(event: ClipboardEvent<HTMLTextAreaElement>) {
    const images = getPastedImages(event.clipboardData);
    if (images.length === 0) return;

    event.preventDefault();
    if (isUploading || form.frameMode) return;
    const supportsImage = model?.supportModes.includes("image_to_video") ?? false;
    if (!supportsImage) {
      setReferenceError(t("settings.pasteUnsupported"));
      return;
    }
    if (form.mode !== "image_to_video") {
      selectMode("image_to_video");
    }
    void uploadReferences(images);
  }

  function removeReference(id: string) {
    setForm((currentForm) => {
      const nextReferences = currentForm.references.filter((reference) => reference.id !== id);
      return { ...currentForm, references: nextReferences };
    });
  }

  // Persist form draft so navigating away and back restores it.
  useEffect(() => {
    try {
      sessionStorage.setItem(VIDEO_DRAFT_KEY, JSON.stringify(form));
    } catch {
      /* ignore */
    }
  }, [form]);

  async function submit() {
    if (!model || !params) {
      setMessage(t("errors.notConfigured"));
      return;
    }
    if (!form.prompt.trim()) {
      setMessage(t("errors.promptRequired"));
      return;
    }
    if (!form.mode || !form.ratio || !form.resolution || form.duration === null) {
      setMessage(t("errors.paramsIncomplete"));
      return;
    }
    if (requiresFiveSeconds && form.duration < 5) {
      setMessage(t("rose.minimumOutput"));
      if (isMobile) setSheetOpen(true);
      return;
    }
    if (canUseReferenceImage && imageReferences.length < minReferences) {
      let requiredMessage = t("errors.referenceRequired");
      if (minReferences > 1) {
        requiredMessage = t("errors.referenceMin", { min: minReferences });
      }
      setMessage(requiredMessage);
      if (isMobile) {
        setSheetOpen(true);
      }
      return;
    }
    const input = buildInput();
    if (!input) {
      setMessage(t("errors.paramsIncomplete"));
      return;
    }

    setSubmitting(true);
    setMessage("");

    try {
      await submitVideoTask(input);
      await props.onCreated();
      // Clear draft after successful submission.
      try {
        sessionStorage.removeItem(VIDEO_DRAFT_KEY);
      } catch {
        /* ignore */
      }
      setMessage(t("settings.submitted"));
    } catch (error) {
      setMessage(text.errorText(error));
    } finally {
      setSubmitting(false);
    }
  }

  const modelGroup = (
    <SettingGroup title={t("settings.model")} hint={model?.remark?.trim()}>
      <AppSelect
        value={form.model}
        onChange={selectModel}
        options={props.models.map((item) => ({
          value: item.modelCode,
          label: videoModelLabel(item),
        }))}
      />
    </SettingGroup>
  );

  const durationValue = form.duration ?? durations[0] ?? 1;
  let durationControl = (
    <div className={styles.videoPage__optionGridThree}>
      {durations.map((duration) => (
        <Option
          key={duration}
          active={form.duration === duration}
          onClick={() => updateForm({ duration })}
        >
          {t("seconds", { seconds: duration })}
        </Option>
      ))}
    </div>
  );
  if (isDurationSlider) {
    durationControl = (
      <div className={styles.videoPage__durationControl}>
        <input
          type="range"
          min={durations[0] ?? 1}
          max={durations.at(-1) ?? 15}
          step={1}
          value={durationValue}
          onChange={(event) => updateForm({ duration: Number(event.target.value) })}
          aria-label={t("settings.durationLabel")}
        />
        <output>{t("seconds", { seconds: durationValue })}</output>
      </div>
    );
  }

  let referenceTitle = t("settings.reference");
  if (maxReferences > 1) {
    referenceTitle = t("settings.referenceCount", {
      count: imageReferences.length,
      max: maxReferences,
    });
  }

  let priceText = "";
  if (estimate) {
    priceText = t("settings.priceDetail", {
      total: centsToYuan(estimate.requiredPoints),
      billing: estimate.billingUnit === "request" ? "request" : "second",
      unit:
        estimate.unitPriceMilliYuan == null
          ? centsToYuan(estimate.unitPoints)
          : estimate.unitPriceMilliYuan / 1000,
      seconds: estimate.durationSeconds ?? form.duration ?? 0,
      refs: estimate.referencePoints ? (estimate.referenceCount ?? 0) : 0,
      refPoints: centsToYuan(estimate.unitReferencePoints ?? 0),
    });
  }
  if (estimate?.referenceVideoPoints) {
    priceText += t("rose.videoSurcharge", { price: centsToYuan(estimate.referenceVideoPoints) });
  }
  const priceLine = priceText ? (
    <p className={styles.videoPage__price} title={priceText}>
      {priceText}
    </p>
  ) : null;

  const optionGroups = (
    <>
      <SettingGroup title={t("settings.mode")}>
        <div className={styles.videoPage__optionGridThree}>
          {modes.map((mode) => (
            <Option key={mode} active={form.mode === mode} onClick={() => selectMode(mode)}>
              {mode === "text_to_video" && hasAv ? t("rose.mediaMode") : text.modeLabel(mode)}
            </Option>
          ))}
        </div>
      </SettingGroup>

      <SettingGroup title={t("settings.duration")}>
        {durationControl}
        {requiresFiveSeconds && form.duration !== null && form.duration < 5 ? (
          <p className={styles.videoPage__referenceError}>{t("rose.minimumOutput")}</p>
        ) : null}
      </SettingGroup>

      {rose && canUseReferenceImage && rose.roles.includes("first_frame") ? (
        <SettingGroup title={t("rose.referenceMode")}>
          <div className={styles.videoPage__optionGridTwo}>
            {[false, true].map((frameMode) => (
              <Option
                key={String(frameMode)}
                active={Boolean(form.frameMode) === frameMode}
                onClick={() => {
                  if (isUploading || Boolean(form.frameMode) === frameMode) return;
                  updateForm({ frameMode, references: [] });
                  setReferenceError("");
                  if (form.references.length) setMessage(t("rose.referencesCleared"));
                }}
              >
                {t(frameMode ? "rose.frames" : "rose.standard")}
              </Option>
            ))}
          </div>
        </SettingGroup>
      ) : null}

      {canUseReferenceImage && !form.frameMode ? (
        <SettingGroup title={referenceTitle} hint={t("settings.referenceHint")}>
          <VideoReferences
            references={imageReferences}
            maxCount={maxReferences}
            pending={
              pendingKind === "image" && pendingRole === "reference" ? pendingReferences : []
            }
            isUploading={isUploading}
            onUpload={uploadReferences}
            onRemove={removeReference}
          />
        </SettingGroup>
      ) : null}

      {rose && canUseReferenceImage && form.frameMode ? (
        <div className={styles.videoPage__optionGridTwo}>
          {(["first_frame", "last_frame"] as const)
            .filter((role) => rose.roles.includes(role))
            .map((role) => (
              <SettingGroup key={role} title={t(`rose.${role}`)}>
                <VideoReferences
                  references={imageReferences.filter((ref) => ref.role === role)}
                  pending={pendingRole === role ? pendingReferences : []}
                  maxCount={1}
                  isUploading={isUploading}
                  onUpload={(files) => void uploadReferences(files, "image", role)}
                  onRemove={removeReference}
                />
              </SettingGroup>
            ))}
        </div>
      ) : null}

      {rose && !form.frameMode
        ? (["video", "audio"] as const).map((kind) => {
            const limit = rose.limits[kind];
            if (!limit) return null;
            const refs = form.references.filter((ref) => ref.kind === kind);
            return (
              <SettingGroup key={kind} title={t(`rose.${kind}`)}>
                <VideoReferences
                  kind={kind}
                  references={refs}
                  pending={pendingKind === kind ? pendingReferences : []}
                  maxCount={limit.count}
                  accept={limit.mimes.join(",")}
                  isUploading={isUploading}
                  onUpload={(files) => void uploadReferences(files, kind)}
                  onRemove={removeReference}
                />
                <p className={styles.videoPage__referenceSpec}>
                  {t("rose.fileLimit", {
                    count: limit.count,
                    size: Math.floor((limit.bytes / 1048576) * 10) / 10,
                  })}
                  {limit.totalMs ? t("rose.totalDuration", { seconds: limit.totalMs / 1000 }) : ""}
                </p>
              </SettingGroup>
            );
          })
        : null}

      {referenceError ? (
        <p className={styles.videoPage__referenceError} role="alert">
          {referenceError}
        </p>
      ) : null}

      {rose &&
      rose.fields.some(
        (field) =>
          !["model", "prompt", "duration", "resolution", "aspect_ratio", "references"].includes(
            field,
          ),
      ) ? (
        <SettingGroup title={t("rose.options")}>
          <RoseVideoOptionsFields
            capabilities={rose}
            options={form.roseOptions ?? {}}
            onChange={(key, value) => {
              const options = { ...form.roseOptions };
              if (value === undefined) delete options[key];
              else options[key] = value;
              updateForm({ roseOptions: options });
            }}
          />
        </SettingGroup>
      ) : null}

      <SettingGroup title={t("settings.ratio")}>
        <div className={styles.videoPage__optionGridThree}>
          {params?.ratios.map((ratio) => (
            <Option key={ratio} active={form.ratio === ratio} onClick={() => updateForm({ ratio })}>
              {ratio}
            </Option>
          ))}
        </div>
      </SettingGroup>

      <SettingGroup title={t("settings.resolution")}>
        <div className={styles.videoPage__optionGridTwo}>
          {resolutions.map((resolution) => (
            <Option
              key={resolution}
              active={form.resolution === resolution}
              onClick={() =>
                updateForm({
                  resolution,
                  duration: firstNumber(modelDurations(model, resolution), form.duration),
                })
              }
            >
              {text.resolutionLabel(resolution)}
            </Option>
          ))}
        </div>
      </SettingGroup>
    </>
  );

  const submitButton = (
    <button
      type="button"
      className={styles.videoPage__submitButton}
      disabled={isSubmitting || isUploading}
      onClick={submit}
    >
      <Sparkles size={16} />
      {isSubmitting ? t("settings.submitting") : t("settings.submit")}
    </button>
  );

  if (isMobile) {
    const summary = [
      model ? videoModelLabel(model) : "",
      form.mode === "image_to_video" ? text.modeLabel(form.mode) : hasAv ? t("rose.mediaMode") : "",
      form.ratio,
      form.resolution ? text.resolutionLabel(form.resolution) : "",
      form.duration === null ? "" : t("durationShort", { seconds: form.duration }),
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <section className={styles.videoPage__composer} aria-label={t("settings.label")}>
        <textarea
          ref={promptRef}
          className={clsx(styles.videoPage__textarea, styles.videoPage__composerPrompt)}
          rows={2}
          value={form.prompt}
          onChange={(event) => updateForm({ prompt: event.target.value })}
          onPaste={pasteReferences}
          placeholder={t("settings.promptPlaceholder")}
          aria-label={t("settings.prompt")}
        />
        <div className={styles.videoPage__composerBar}>
          <button
            type="button"
            className={styles.videoPage__composerSettings}
            onClick={() => setSheetOpen(true)}
            aria-haspopup="dialog"
            title={summary}
          >
            <SlidersHorizontal size={16} />
            <span className={styles.videoPage__composerSummary}>
              <span className={styles.videoPage__composerLabel}>{t("settings.open")}</span>
              <span className={styles.videoPage__composerValue}>{summary}</span>
            </span>
          </button>
          <PolishButton polish={polish} tooltipAlign="end" disabled={isSubmitting} />
          {submitButton}
        </div>
        {message ? <p className={styles.videoPage__composerMessage}>{message}</p> : priceLine}

        <Sheet
          open={isSheetOpen}
          onClose={() => setSheetOpen(false)}
          title={t("settings.title")}
          className={styles.videoPage__sheet}
          footer={
            <button
              type="button"
              className={clsx("btn-primary", styles.videoPage__sheetDone)}
              onClick={() => setSheetOpen(false)}
            >
              {t("settings.done")}
            </button>
          }
        >
          <div className={styles.videoPage__sheetBody}>
            {modelGroup}
            {optionGroups}
          </div>
        </Sheet>
      </section>
    );
  }

  return (
    <aside className={styles.videoPage__settings} aria-label={t("settings.label")}>
      {modelGroup}

      <SettingGroup title={t("settings.prompt")}>
        <div className={styles.videoPage__promptField}>
          <textarea
            ref={promptRef}
            className={clsx(
              styles.videoPage__textarea,
              polish.isEnabled && styles.videoPage__textareaWithPolish,
            )}
            rows={5}
            value={form.prompt}
            onChange={(event) => updateForm({ prompt: event.target.value })}
            onPaste={pasteReferences}
            placeholder={t("settings.promptPlaceholder")}
          />
          <PolishButton
            polish={polish}
            size="compact"
            tooltipAlign="end"
            disabled={isSubmitting}
            className={styles.videoPage__promptPolish}
          />
        </div>
      </SettingGroup>

      {optionGroups}

      <section className={styles.videoPage__submitBlock}>
        {submitButton}
        {priceLine}
        {message ? <p className={styles.videoPage__settingHint}>{message}</p> : null}
      </section>
    </aside>
  );
}

function SettingGroup(props: SettingGroupProps) {
  const title = props.title;
  const children = props.children;
  const hint = props.hint;

  return (
    <section className={styles.videoPage__settingBlock}>
      <div className={styles.videoPage__settingHeader}>
        <h2 className={styles.videoPage__settingTitle}>{title}</h2>
      </div>
      <div className={styles.videoPage__settingContent}>{children}</div>
      {hint ? <p className={styles.videoPage__settingHint}>{hint}</p> : null}
    </section>
  );
}

function Option(props: OptionProps) {
  const active = props.active;
  const children = props.children;
  const onClick = props.onClick;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={clsx(styles.videoPage__option, active && styles.videoPage__optionActive)}
    >
      {children}
    </button>
  );
}
