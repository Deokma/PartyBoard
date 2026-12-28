import { afterEach, describe, expect, it, vi } from "vitest";
import { usageDashboard } from "./usage";
const env = {CF_ACCOUNT_ID:"a".repeat(32), CF_ANALYTICS_TOKEN:"test-token", CF_USAGE_PASSWORD:"b".repeat(32)};
const url = "https://partyboard.example/admin/usage";
const headers = {Authorization: "Basic " + btoa("owner:"+env.CF_USAGE_PASSWORD)};
afterEach(() => vi.unstubAllGlobals());
describe("private usage dashboard", () => {
  it("is disabled when unconfigured, and never fetches for anonymous or wrong auth", async () => {
    const fetch = vi.fn(); vi.stubGlobal("fetch",fetch);
    expect((await usageDashboard(new Request(url),{})).status).toBe(404);
    expect((await usageDashboard(new Request(url),env)).status).toBe(401);
    expect((await usageDashboard(new Request(url,{headers:{Authorization:"Basic !!!"}}),env)).status).toBe(401);
    expect((await usageDashboard(new Request(url,{headers:{Authorization:"Basic "+btoa("owner:wrong")}}),env)).status).toBe(401);
    expect((await usageDashboard(new Request(url,{headers:{...headers,Origin:"https://other.example"}}),env)).status).toBe(403);
    expect((await usageDashboard(new Request(url), {...env, CF_USAGE_PASSWORD: "a!@#-_=+".repeat(4)})).status).toBe(401);
    expect((await usageDashboard(new Request(url), {...env, CF_ACCOUNT_ID:"invalid"})).status).toBe(401);
    const badConfig=await usageDashboard(new Request(url,{headers}), {...env, CF_ACCOUNT_ID:"invalid"});
    expect(badConfig.status).toBe(503);
    expect(await badConfig.text()).toContain("CF_ACCOUNT_ID is invalid");
    expect((await usageDashboard(new Request(url,{headers}), {...env, CF_ANALYTICS_TOKEN:""})).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("renders real returned figures without secrets and uses UTC windows", async () => {
    const fetch = vi.fn(async (_url: string, init: RequestInit) => {
      const body = JSON.parse(String(init.body));
      expect(init.headers).toMatchObject({Authorization:"Bearer test-token"});
      const account = body.query.includes("DOUsage") ? {invocations:[{sum:{requests:23}}],storage:[{max:{storedBytes:1048576}}]} :
        {today:[{sum:{requests:1240}}],party:[{sum:{requests:930,errors:3,subrequests:7},quantiles:{cpuTimeP50:500,cpuTimeP99:9000}}],yesterday:[{sum:{requests:1000}}]};
      if (body.query.includes("Usage(") && !body.query.includes("DOUsage")) expect(body.variables.start).toBe("2026-12-28T00:00:00.000Z");
      return Response.json({data:{viewer:{accounts:[account]}},errors:null});
    });
    vi.stubGlobal("fetch",fetch);
    const result = await usageDashboard(new Request(url,{headers}),env,new Date("2026-12-28T10:00:00Z"));
    expect(result.status).toBe(200);
    expect(result.headers.get("Cache-Control")).toContain("no-store");
    expect(result.headers.get("X-Robots-Tag")).toContain("noindex");
    const html = await result.text();
    expect(html).toContain("930"); expect(html).toContain("1,24"); expect(html).toContain("23");
    expect(html).not.toContain(env.CF_ANALYTICS_TOKEN); expect(html).not.toContain(env.CF_USAGE_PASSWORD);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("does not display zero when API fails", async () => {
    vi.stubGlobal("fetch",vi.fn(async () => Response.json({errors:[{message:"forbidden"}]})));
    const result=await usageDashboard(new Request(url,{headers}),env);
    expect(result.status).toBe(503); expect(await result.text()).toContain("Статистика Workers недоступна");
  });
});
