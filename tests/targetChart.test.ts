import { test } from "node:test";
import assert from "node:assert/strict";
import { leadingSide, targetChart, targetComparison, TARGET_CHART_HEIGHT } from "../src/utils/targetChart.ts";

test("leadingSide follows the market's comparison", () => {
  assert.equal(leadingSide(43210, 43000, "ABOVE"), "yes");
  assert.equal(leadingSide(42900, 43000, "ABOVE"), "no");
  assert.equal(leadingSide(43000, 43000, "ABOVE"), "no");
  assert.equal(leadingSide(43000, 43000, "AT_LEAST"), "yes");
  assert.equal(leadingSide(1.46, 1.5, "BELOW"), "yes");
  assert.equal(leadingSide(1.52, 1.5, "BELOW"), "no");
  assert.equal(leadingSide(1500, 1500, "EQUALS"), null);
});

test("targetComparison accepts only the four known codes", () => {
  assert.equal(targetComparison("ABOVE"), "ABOVE");
  assert.equal(targetComparison("above"), null);
  assert.equal(targetComparison(undefined), null);
});

test("targetChart keeps the target inside the chart even when the price is far from it", () => {
  const chart = targetChart([100, 101, 102], 200, "ABOVE");
  assert.ok(chart);
  assert.ok(chart.targetY > 0 && chart.targetY < TARGET_CHART_HEIGHT);
  assert.ok(chart.endY > chart.targetY, "price below target is drawn under the line");
  assert.equal(chart.leader, "no");
});

test("targetChart starts at the first point and ends at the price now", () => {
  const chart = targetChart([43046, 42950, 43210], 43000, "ABOVE");
  assert.ok(chart);
  assert.ok(chart.line.startsWith("M0.0 "));
  assert.ok(chart.line.includes(" L300.0 "));
  assert.ok(chart.endY < chart.targetY, "price above target is drawn over the line");
  assert.equal(chart.leader, "yes");
});

test("targetChart needs two points and a number target", () => {
  assert.equal(targetChart([1], 2, "ABOVE"), null);
  assert.equal(targetChart([1, 2], Number.NaN, "ABOVE"), null);
  assert.ok(targetChart([5, 5], 5, "ABOVE"), "a flat line on the target still draws");
});
