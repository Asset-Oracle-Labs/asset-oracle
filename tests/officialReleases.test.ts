import { test } from "node:test";
import assert from "node:assert/strict";
import { officialReleaseOf, releaseHost } from "../src/utils/officialReleases";
import { sourcePanelLabels } from "../src/utils/dataPanelLabels";
import { regionalSceneLabel, regionalSceneOf } from "../src/utils/regionalScene";

const KNBS = { officialUrl: "https://www.knbs.or.ke/release-calendar/" };
const KENYA_Q = "Will Kenya's inflation for December 2026 be higher than the month before? (KNBS)";

test("Kenya's inflation release gets its own name, tag, source and badge instead of the initials OR", () => {
  const release = officialReleaseOf(KNBS, KENYA_Q);
  assert.equal(release?.topic, "kenya-inflation");
  assert.equal(release?.title, "Kenya Inflation");
  assert.equal(release?.tag, "INFLATION");
  assert.equal(release?.source, "KNBS");
  assert.deepEqual(release?.headline, { label: "Yes if", value: "It rises" });
  const labels = sourcePanelLabels("official-release", "market-outcome", KNBS, KENYA_Q);
  assert.equal(labels?.title, "Kenya Inflation");
  assert.equal(labels?.source, "KNBS");
});

test("Nigeria, Ghana and South Africa inflation releases get their own badges", () => {
  const ng = officialReleaseOf({ officialUrl: "https://nigerianstat.gov.ng/" }, "Will Nigeria's inflation for January 2027 be higher than the month before? (NBS)");
  assert.equal(ng?.topic, "nigeria-inflation"); assert.equal(ng?.source, "NBS"); assert.equal(ng?.title, "Nigeria Inflation");
  const gh = officialReleaseOf({ officialUrl: "https://statsghana.gov.gh/highlights/inflation-rate" }, "Will Ghana's inflation for January 2027 be higher than the month before? (GSS)");
  assert.equal(gh?.topic, "ghana-inflation"); assert.equal(gh?.source, "GSS");
  const za = officialReleaseOf({ officialUrl: "https://statssa.gov.za/?PPN=P0141&SCH=73994&page_id=2643" }, "Will South Africa's inflation for December 2026 be higher than the month before? (Stats SA)");
  assert.equal(za?.topic, "south-africa-inflation"); assert.equal(za?.title, "South Africa Inflation");
  // Stats SA's jobless figure is not inflation, so it keeps the general release badge.
  assert.equal(officialReleaseOf({ officialUrl: "https://statssa.gov.za/" }, "Will South Africa's unemployment rate be higher? (Stats SA)")?.topic, "official-release");
});

test("any other official release gets the general release badge and its site's name", () => {
  const release = officialReleaseOf({ officialUrl: "https://www.cbk.or.ke/" }, "Will the Central Bank of Kenya hold its rate?");
  assert.equal(release?.topic, "official-release");
  assert.equal(release?.subtitle, "cbk.or.ke");
  assert.deepEqual(release?.headline, { label: "Answer", value: "Yes or no" });
  assert.equal(releaseHost("not a link"), "");
});

test("Wealth and award markets keep their own cards", () => {
  assert.equal(officialReleaseOf({ person: "elon-musk", officialUrl: "https://www.forbes.com/profile/elon-musk/" }, "Will Elon Musk be worth more?"), null);
  assert.equal(officialReleaseOf({ cultureTab: "awards", officialUrl: "https://www.grammy.com/" }, "Will Tems win?"), null);
});

test("Grammy markets get the award card with the award named", () => {
  const market = { resolutionRule: { sourceId: "official-release", query: { cultureTab: "awards", officialUrl: "https://www.grammy.com/awards/categories/best-african-music-performance/" } } };
  assert.equal(regionalSceneOf(market), "award");
  assert.equal(regionalSceneLabel(market, "award"), "Awards · Grammys");
  assert.equal(regionalSceneOf({ resolutionRule: { sourceId: "official-release", query: KNBS } }), null);
});
