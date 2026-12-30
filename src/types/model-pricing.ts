export type ModelRate = {
  mode: "text_to_image" | "image_to_image" | "inpaint" | "text_to_video" | "image_to_video";
  variant: string;
  unit: "image" | "second" | "request";
  unitMilliYuan: number;
  referenceImageCents: number;
  referenceVideoCents: number;
  referenceVideoCentsPerSecond: number | null;
};

export type ModelPrice = {
  modelCode: string;
  modelName: string;
  modelType: "image" | "video";
  rates: ModelRate[];
};
