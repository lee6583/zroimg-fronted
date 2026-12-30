"use client";

import { centsToYuan, parseYuanInput } from "@/utils/money";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminSettingsApi } from "@/api/admin/settings";
import type { RegistrationSettingsConfig } from "@/types/admin";
import { getErrorMessage } from "@/utils/error";
import { registerRewardPointsRange } from "@/utils/registration";
import { Affix, Field, FormCard, SwitchRow } from "./admin-form";
import workspace from "./admin-workspace.module.css";

type RegistrationSettingsFormProps = {
  initialSettings: RegistrationSettingsConfig;
};

function readForm(settings: RegistrationSettingsConfig) {
  return {
    isEnabled: settings.registrationEnabled,
    rewardPoints: String(centsToYuan(settings.registerRewardPoints)),
  };
}

export function RegistrationSettingsForm(props: RegistrationSettingsFormProps) {
  const initialSettings = props.initialSettings;

  const router = useRouter();
  const [form, setForm] = useState(() => readForm(initialSettings));
  const [message, setMessage] = useState("");
  const [isSaving, setSaving] = useState(false);

  const rewardPoints = parseYuanInput(form.rewardPoints);

  async function saveSettings() {
    if (rewardPoints === null || rewardPoints > registerRewardPointsRange.max) {
      setMessage(
        `新用户奖励必须在 0 到 ${centsToYuan(registerRewardPointsRange.max)} 元之间，最多两位小数`,
      );
      return;
    }

    setSaving(true);
    setMessage("");
    try {
      const nextSettings = await adminSettingsApi.saveRegistration({
        registrationEnabled: form.isEnabled,
        registerRewardPoints: rewardPoints,
      });
      setForm(readForm(nextSettings));
      setMessage("已保存");
      router.refresh();
    } catch (error) {
      setMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <FormCard
      title="用户"
      message={message}
      saveLabel="保存"
      isSaving={isSaving}
      canSave={Boolean(form.rewardPoints.trim())}
      onSubmit={saveSettings}
    >
      <div className={workspace.switchList}>
        <SwitchRow
          label="开放注册"
          hint="关闭后新用户无法注册，已有用户登录和找回密码不受影响"
          checked={form.isEnabled}
          onChange={(nextEnabled) => setForm((current) => ({ ...current, isEnabled: nextEnabled }))}
        />
      </div>

      <div className={workspace.formGrid}>
        <Field
          label="新用户奖励"
          hint={`0 – ${centsToYuan(registerRewardPointsRange.max)} 元，0 表示不赠送，注册页会隐藏赠送提示`}
        >
          <Affix suffix="元">
            <input
              type="number"
              inputMode="decimal"
              min={registerRewardPointsRange.min}
              max={centsToYuan(registerRewardPointsRange.max)}
              step="0.01"
              required
              value={form.rewardPoints}
              onChange={(event) =>
                setForm((current) => ({ ...current, rewardPoints: event.target.value }))
              }
            />
          </Affix>
        </Field>
      </div>
    </FormCard>
  );
}
