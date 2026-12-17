import assert from "node:assert/strict";
import test from "node:test";
import type { Edge } from "@xyflow/react";
import {
  buildTaskRequest,
  createEdge,
  createGeneratorNode,
  createImageNode,
  createNoteNode,
  findMaskImage,
  flowFromScene,
  getMode,
  getPendingTasks,
  getUpstreamImage,
  imageNodeWidth,
  isSameRetry,
  isValidConnection,
  pickCover,
  placeResults,
  readRetry,
  resolveOptions,
  resultGap,
  sceneFromFlow,
  type CanvasNode,
} from "../src/features/canvas/canvas-model.ts";
import { createTextDraft, syncTextDraft } from "../src/features/canvas/text-draft.ts";
import type { GenerationModel } from "../src/types/generation.ts";

const options = { modelCode: "m1", ratio: "1:1", quality: "low", count: 1 };

function makeModel(code: string, modes: string[]): GenerationModel {
  return {
    modelCode: code,
    modelName: code,
    provider: "test",
    modelType: "image",
    supportModes: modes,
    supportParams: {
      ratios: ["1:1", "16:9"],
      qualities: ["low", "high"],
      counts: [1, 2, 4],
      defaults: { mode: null, ratio: "16:9", quality: "high", count: 2 },
    },
    priceVersion: "v1",
    defaultFlag: 0,
    sortOrder: 0,
    remark: null,
  };
}

function setup() {
  const image = createImageNode({ x: 0, y: 0 }, { mediaAssetId: "a1", width: 1024, height: 768 });
  const other = createImageNode({ x: 0, y: 400 }, { mediaAssetId: "a2" });
  const generator = createGeneratorNode({ x: 400, y: 0 }, options);
  const note = createNoteNode({ x: 0, y: 800 });
  const nodes: CanvasNode[] = [image, other, generator, note];
  return { image, other, generator, note, nodes };
}

test("只允许图片连到生成节点，且生成节点只接收一张参考图", () => {
  const { image, other, generator, note, nodes } = setup();
  const empty: Edge[] = [];

  assert.equal(isValidConnection({ source: image.id, target: generator.id }, nodes, empty), true);
  assert.equal(isValidConnection({ source: generator.id, target: image.id }, nodes, empty), false);
  assert.equal(isValidConnection({ source: note.id, target: generator.id }, nodes, empty), false);
  assert.equal(isValidConnection({ source: image.id, target: other.id }, nodes, empty), false);
  assert.equal(isValidConnection({ source: image.id, target: image.id }, nodes, empty), false);

  const edges = [createEdge(image.id, generator.id)];
  assert.equal(isValidConnection({ source: other.id, target: generator.id }, nodes, edges), false);
});

test("读取生成节点上游图片，忽略生成结果连线", () => {
  const { image, generator, nodes } = setup();
  assert.equal(getUpstreamImage(generator.id, nodes, []), null);

  const result = createImageNode({ x: 800, y: 0 }, { mediaAssetId: "r1" });
  const edges = [createEdge(generator.id, result.id), createEdge(image.id, generator.id)];
  const upstream = getUpstreamImage(generator.id, [...nodes, result], edges);
  assert.equal(upstream?.id, image.id);
});

test("按蒙版和上游图片推导生成模式", () => {
  const { image, generator } = setup();
  const uploading = createImageNode({ x: 0, y: 0 }, { isUploading: true });

  assert.equal(getMode(generator.data, null), "text_to_image");
  assert.equal(getMode(generator.data, uploading), "image_to_image");
  assert.equal(getMode(generator.data, image), "image_to_image");
  assert.equal(getMode({ ...generator.data, referenceMediaId: "a1" }, null), "image_to_image");
  assert.equal(getMode({ ...generator.data, maskMediaId: "m" }, image), "inpaint");
});

test("浏览器结果连到生成节点后，刷新也不会降为文生图", () => {
  const { generator } = setup();
  const result = createImageNode(
    { x: 0, y: 0 },
    {
      resultId: "browser-result",
      url: "/api/generation/user/results/browser-result/content",
    },
  );
  const edge = createEdge(result.id, generator.id);
  const scene = sceneFromFlow([result, generator], [edge], { x: 0, y: 0, zoom: 1 });
  const restored = flowFromScene(JSON.parse(JSON.stringify(scene)));
  const upstream = getUpstreamImage(generator.id, restored.nodes, restored.edges);

  assert.equal(upstream?.data.resultId, "browser-result");
  assert.equal(buildTaskRequest("c1", generator.data, upstream).mode, "image_to_image");
  const withUpload = { ...generator.data, referenceMediaId: "uploaded-result" };
  assert.equal(buildTaskRequest("c1", withUpload, upstream).referenceMediaId, "uploaded-result");
});

test("构造画布生成请求", () => {
  const { image, generator } = setup();
  const data = { ...generator.data, prompt: "  cat  " };

  const textRequest = buildTaskRequest("c1", data, null);
  assert.deepEqual(textRequest, {
    canvasId: "c1",
    modelCode: "m1",
    prompt: "cat",
    mode: "text_to_image",
    ratio: "1:1",
    quality: "low",
    count: 1,
  });

  const editRequest = buildTaskRequest("c1", data, image);
  assert.equal(editRequest.mode, "image_to_image");
  assert.equal(editRequest.referenceMediaId, "a1");
  assert.equal(editRequest.maskMediaId, undefined);

  const explicitReferenceData = { ...data, referenceMediaId: "a2" };
  const explicitReferenceRequest = buildTaskRequest("c1", explicitReferenceData, null);
  assert.equal(explicitReferenceRequest.mode, "image_to_image");
  assert.equal(explicitReferenceRequest.referenceMediaId, "a2");

  const inpaintData = { ...data, referenceMediaId: "a9", maskMediaId: "mask" };
  const inpaintRequest = buildTaskRequest("c1", inpaintData, image);
  assert.equal(inpaintRequest.mode, "inpaint");
  assert.equal(inpaintRequest.referenceMediaId, "a9");
  assert.equal(inpaintRequest.maskMediaId, "mask");
});

test("按模式过滤模型并校正参数", () => {
  const models = [makeModel("t", ["text_to_image"]), makeModel("e", ["image_to_image"])];

  assert.deepEqual(resolveOptions({ ...options, modelCode: "t" }, models, "text_to_image"), {
    modelCode: "t",
    ratio: "1:1",
    quality: "low",
    count: 1,
  });
  assert.deepEqual(
    resolveOptions({ ...options, modelCode: "t", count: 3 }, models, "image_to_image"),
    {
      modelCode: "e",
      ratio: "1:1",
      quality: "low",
      count: 2,
    },
  );
  assert.equal(resolveOptions(options, models, "inpaint"), null);
});

test("结果图在生成节点右侧按两列网格排布", () => {
  const { generator } = setup();
  const results = [1, 2, 3].map((index) => ({
    mediaAssetId: `r${index}`,
    resultId: `id${index}`,
    url: null,
    width: null,
    height: null,
  }));

  const placed = placeResults(generator, results, "16:9");
  const startX = generator.position.x + 320 + resultGap * 3;
  const height = Math.round((imageNodeWidth * 9) / 16);

  assert.equal(placed.length, 3);
  assert.deepEqual(placed[0].position, { x: startX, y: 0 });
  assert.deepEqual(placed[1].position, { x: startX + imageNodeWidth + resultGap, y: 0 });
  assert.deepEqual(placed[2].position, { x: startX, y: height + resultGap });
  assert.equal(placed[1].data.resultId, "id2");

  const square = placeResults(generator, results, null);
  assert.equal(square[2].position.y, imageNodeWidth + resultGap);

  const sized = placeResults(generator, [{ ...results[0], width: 100, height: 200 }], null);
  assert.equal(sized[0].data.height, 200);
});

test("封面取第一张已上传图片", () => {
  const { generator, note } = setup();
  const uploading = createImageNode({ x: 0, y: 0 }, { isUploading: true });
  const image = createImageNode({ x: 0, y: 0 }, { mediaAssetId: "cover" });

  assert.equal(pickCover([generator, uploading, note, image]), "cover");
  assert.equal(pickCover([generator, note]), null);
});

test("场景保存剔除运行时字段并可还原", () => {
  const { image, generator, note } = setup();
  const uploading = createImageNode({ x: 9, y: 9 }, { isUploading: true });
  const nodes: CanvasNode[] = [
    { ...image, selected: true, dragging: true, measured: { width: 280, height: 210 } },
    generator,
    note,
    uploading,
  ];
  const edges: Edge[] = [
    { ...createEdge(image.id, generator.id), selected: true, animated: true },
    createEdge(generator.id, uploading.id),
  ];

  const scene = sceneFromFlow(nodes, edges, { x: 10, y: 20, zoom: 0.5 });
  assert.equal(scene.nodes.length, 3);
  assert.equal(scene.edges.length, 1);
  assert.deepEqual(Object.keys(scene.nodes[0]).sort(), ["data", "id", "position", "type"]);
  assert.equal("isUploading" in scene.nodes[0].data, false);
  assert.deepEqual(Object.keys(scene.edges[0]).sort(), ["id", "source", "target"]);
  assert.deepEqual(scene.viewport, { x: 10, y: 20, zoom: 0.5 });

  const json = JSON.parse(JSON.stringify(scene));
  const flow = flowFromScene(json);
  assert.deepEqual(sceneFromFlow(flow.nodes, flow.edges, flow.viewport), scene);

  const empty = flowFromScene(null);
  assert.deepEqual(empty.nodes, []);
  assert.deepEqual(empty.viewport, { x: 0, y: 0, zoom: 1 });
});

test("场景保存和恢复仅存于浏览器的生成结果", () => {
  const browserResult = createImageNode(
    { x: 840, y: 0 },
    { resultId: "result-1", url: "https://cdn.example/result.png" },
  );
  const scene = sceneFromFlow([browserResult], [], { x: 0, y: 0, zoom: 1 });

  assert.equal(scene.nodes.length, 1);
  assert.equal(scene.nodes[0].type, "image");
  if (scene.nodes[0].type !== "image") return;
  assert.equal(scene.nodes[0].data.resultId, "result-1");
  assert.equal(scene.nodes[0].data.url, "https://cdn.example/result.png");

  const restored = flowFromScene(JSON.parse(JSON.stringify(scene)));
  assert.equal(restored.nodes[0].type, "image");
  if (restored.nodes[0].type !== "image") return;
  assert.equal(restored.nodes[0].data.resultId, "result-1");
});

test("只轮询未落图的进行中任务", () => {
  const base = { x: 0, y: 0 };
  const waiting = createGeneratorNode(base, options, { taskNo: "t1", status: "processing" });
  const done = createGeneratorNode(base, options, {
    taskNo: "t2",
    status: "succeeded",
    resultsApplied: true,
  });
  const fresh = createGeneratorNode(base, options);

  assert.deepEqual(getPendingTasks([waiting, done, fresh]), [{ nodeId: waiting.id, taskNo: "t1" }]);
});

test("重试中的任务继续轮询，重试进度不进入场景", () => {
  const retry = readRetry({
    attemptCount: 1,
    maxAttempts: 4,
    retrying: true,
    nextAttemptTime: null,
  });
  const node = createGeneratorNode({ x: 0, y: 0 }, options, {
    taskNo: "t1",
    status: "pending",
    retry,
  });

  assert.deepEqual(getPendingTasks([node]), [{ nodeId: node.id, taskNo: "t1" }]);
  assert.equal(readRetry({ attemptCount: 1, retrying: false }), undefined);
  assert.equal(isSameRetry(retry, { ...retry }), true);
  assert.equal(isSameRetry(retry, undefined), false);
  assert.equal(isSameRetry(undefined, undefined), true);

  const scene = sceneFromFlow([node], [], { x: 0, y: 0, zoom: 1 });
  assert.equal("retry" in scene.nodes[0].data, false);
});

test("输入法组字期间画布数据变化不覆盖输入框草稿", () => {
  const typing = { ...createTextDraft("你好"), draft: "你好wen", isComposing: true };
  const synced = syncTextDraft(typing, "你好!");
  assert.equal(synced.draft, "你好wen");
  assert.equal(synced.source, "你好!");

  const same = createTextDraft("a");
  assert.equal(syncTextDraft(same, "a"), same);

  const committed = { ...createTextDraft("a"), draft: "ab" };
  assert.deepEqual(syncTextDraft(committed, "ab"), {
    draft: "ab",
    source: "ab",
    isComposing: false,
  });

  // 撤销等外部修改在非组字状态下同步到输入框
  assert.equal(syncTextDraft(committed, "").draft, "");
});

test("重新编辑蒙版时找回局部重绘的原图节点", () => {
  const { image, other, generator, nodes } = setup();
  const edges = [createEdge(image.id, generator.id)];
  assert.equal(findMaskImage(generator.id, nodes, edges)?.id, image.id);

  const masked = {
    ...generator,
    data: { ...generator.data, referenceMediaId: "a2", maskMediaId: "m" },
  };
  const maskedNodes = nodes.map((node) => (node.id === generator.id ? masked : node));
  assert.equal(findMaskImage(generator.id, maskedNodes, edges)?.id, other.id);
  assert.equal(findMaskImage(generator.id, nodes, []), null);
  assert.equal(findMaskImage(image.id, nodes, edges), null);
});
