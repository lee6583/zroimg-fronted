export type RoseReferenceKind = "image" | "video" | "audio";
export type RoseReferenceRole = "reference" | "first_frame" | "last_frame";
export type RoseVideoOptions = Record<string, string | number | boolean>;
export type RoseReference = { mediaId: string; role: RoseReferenceRole };

export type RoseReferenceLimit = {
  count: number;
  bytes: number;
  minMs: number;
  maxMs: number;
  totalMs: number;
  mimes: string[];
};

export type RoseVideoCapabilities = {
  model: string;
  limits: Partial<Record<RoseReferenceKind, RoseReferenceLimit>>;
  roles: RoseReferenceRole[];
  fields: string[];
  requiredFields: string[];
  resolutionDurations: Record<string, number[]>;
  maxFiles: number;
  maxMediaFiles: number;
  maxTotalBytes: number;
  maxMediaMs: number;
  audioRequiresImage: boolean;
  videoSurchargeCents: number;
  unitPriceMilliYuan?: number | null;
  chargeReferenceSeconds: boolean;
  framePromptLimit: number;
};
