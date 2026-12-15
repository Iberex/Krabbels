import { test } from "node:test";
import assert from "node:assert/strict";
import { maakAfwezig, AFWEZIG } from "../src/beweging/afwezig.js";

test("de tijden: 5 s stil, dan de vraag, na 15 s terug naar het begin", () => {
  assert.deepEqual(AFWEZIG, { vraag: 5000, terug: 15000, aankomst: 30000 });
});

test("niemand gezien: eerst stil tellen, dan 'Ben je er nog?', dan terug", () => {
  const a = maakAfwezig();
  assert.equal(a.stap(true, 0), "er");
  assert.equal(a.stap(false, 1000), "stil");
  assert.equal(a.stap(false, 5999), "stil");
  assert.equal(a.stap(false, 6000), "vraag");
  assert.equal(a.stap(false, 15999), "vraag");
  assert.equal(a.stap(false, 16000), "terug");
});

test("iemand komt terug: teller op 0 en de vraag is weg", () => {
  const a = maakAfwezig();
  a.stap(true, 0);
  a.stap(false, 0);
  assert.equal(a.stap(false, 5000), "vraag");
  assert.equal(a.stap(true, 8100), "er");
  assert.equal(a.stap(false, 9000), "stil");
  assert.equal(a.stap(false, 13999), "stil");
  assert.equal(a.stap(false, 14000), "vraag");
});

test("in het begin (kinderen lopen nog van de iPad naar de TV) telt het pas als iemand gezien is", () => {
  const a = maakAfwezig();
  assert.equal(a.stap(false, 0), "stil");
  assert.equal(a.stap(false, 20000), "stil");
  assert.equal(a.stap(true, 21000), "er");
  assert.equal(a.stap(false, 22000), "stil");
  assert.equal(a.stap(false, 27000), "vraag");
});

test("komt er nooit iemand, dan begint het tellen na 30 s toch", () => {
  const a = maakAfwezig();
  a.stap(false, 0);
  assert.equal(a.stap(false, 29999), "stil");
  assert.equal(a.stap(false, 35000), "vraag");
  assert.equal(a.stap(false, 45000), "terug");
});
