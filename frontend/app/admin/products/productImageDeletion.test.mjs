import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const pageSource = await readFile(new URL("./page.tsx", import.meta.url), "utf8");
const handlerStart = pageSource.indexOf("const handleDeleteSingleImage");
const handlerEnd = pageSource.indexOf("// 送出維護異動表單", handlerStart);
const handlerSource = pageSource.slice(handlerStart, handlerEnd);
const submitStart = pageSource.indexOf("const handleUpdateSubmit");
const submitEnd = pageSource.indexOf("return (", submitStart);
const submitSource = pageSource.slice(submitStart, submitEnd);

test("failed image deletion stops before the success alert and state update", () => {
  assert.ok(handlerStart >= 0, "image deletion handler must exist");
  assert.ok(handlerEnd > handlerStart, "image deletion handler must be readable");
  assert.doesNotMatch(handlerSource, /res\.ok\s*\|\|\s*true/);

  const failureGuardIndex = handlerSource.indexOf("if (!res.ok)");
  const failureReturnIndex = handlerSource.indexOf("return;", failureGuardIndex);
  const successAlertIndex = handlerSource.indexOf("alert(", failureReturnIndex);

  assert.ok(failureGuardIndex >= 0, "HTTP failure must have an explicit guard");
  assert.ok(
    failureReturnIndex > failureGuardIndex && failureReturnIndex < successAlertIndex,
    "HTTP failure must return before the success path mutates image state",
  );
});

test("successful deletion message does not overstate legacy physical-file cleanup", () => {
  assert.doesNotMatch(handlerSource, /伺服器硬碟與 SQL Server 中徹底銷毀/);
  assert.match(handlerSource, /圖片已從商品資料中刪除/);
});

test("network errors show a deletion failure message", () => {
  const catchIndex = handlerSource.indexOf("catch (error)");
  const catchSource = handlerSource.slice(catchIndex);

  assert.ok(catchIndex >= 0, "image deletion handler must catch request errors");
  assert.match(catchSource, /alert\([^)]*圖片刪除失敗/);
});

test("image deletion sends the complete image reference for backend normalization", () => {
  assert.match(handlerSource, /encodeURIComponent\(targetUrl\)/);
});

test("image ordering is submitted as a JSON array of complete image references", () => {
  assert.match(
    pageSource,
    /formData\.append\("SortedImages", JSON\.stringify\(editingProduct\.imageUrls\)\)/,
  );
});

test("product save failures keep the editor open and show an error", () => {
  const failureGuardIndex = submitSource.indexOf("if (!res.ok)");
  const failureReturnIndex = submitSource.indexOf("return;", failureGuardIndex);
  const closeEditorIndex = submitSource.indexOf("setEditingProduct(null)");

  assert.ok(failureGuardIndex >= 0, "product save must guard failed responses");
  assert.match(submitSource.slice(failureGuardIndex, failureReturnIndex), /alert\(/);
  assert.ok(
    failureReturnIndex > failureGuardIndex && failureReturnIndex < closeEditorIndex,
    "failed product save must return before closing the editor",
  );
});
