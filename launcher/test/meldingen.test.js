import { test } from "node:test";
import assert from "node:assert/strict";
import { isFout } from "../meldingen.js";

const SYNC =
  "[2026-12-14 11:11:39.122] [error] [t=8248] E:\\K4a\\K4a-verison\\OrbbecSDK-K4A-Wrapper\\src\\orbbec\\ob_type_helper.cpp (21): check_ob_error(). Inner Orbbec SDK error: Request failed, device response with unknown error!, function: ob_device_set_structured_data, exception: 7";

test("de bekende sync-melding van de Orbbec-SDK is geen fout", () => {
  assert.equal(isFout("fout", SYNC), false);
});

test("andere meldingen op stderr blijven een fout", () => {
  assert.equal(isFout("fout", "Traceback (most recent call last):"), true);
});

test("een gewone regel met 'error' erin blijft een fout", () => {
  assert.equal(isFout("log", "error when starting dev server:"), true);
});

test("een gewone regel is geen fout", () => {
  assert.equal(isFout("log", "Femto gestart"), false);
});
