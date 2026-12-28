import type { IAuthModuleService, IUserModuleService } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, generateJwtToken, Modules } from "@medusajs/framework/utils"
import { medusaIntegrationTestRunner } from "@medusajs/test-utils"
import { WEEKLY_CHECK_MODULE } from "../../src/modules/weekly-check"
import type WeeklyCheckService from "../../src/modules/weekly-check/service"
import type { NewWeeklyCheck } from "../../src/modules/weekly-check/service"

const row: NewWeeklyCheck = {
  week_start: "2026-12-21",
  status: "whole_store",
  section: null,
  usual_count: 500,
  week_count: 350,
  store_change_pct: -30,
  usual_money: 10000.5,
  week_money: 7000,
  currency: "eur",
  history: [500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 500, 350],
  sections: [{ category: "Clothing", usual: 500, current: 350 }],
  engine_version: "1",
}

medusaIntegrationTestRunner({
  testSuite: ({ api, getContainer }) => {
    const save = (changes: Partial<NewWeeklyCheck> = {}) =>
      getContainer()
        .resolve<WeeklyCheckService>(WEEKLY_CHECK_MODULE)
        .saveOnce({ ...row, ...changes })

    describe("GET /admin/weekly-check", () => {
      let headers: Record<string, string>

      beforeAll(async () => {
        const userModule: IUserModuleService = getContainer().resolve(Modules.USER)
        const authModule: IAuthModuleService = getContainer().resolve(Modules.AUTH)
        const { projectConfig } = getContainer().resolve(ContainerRegistrationKeys.CONFIG_MODULE)
        const user = await userModule.createUsers({ email: "admin@example.com" })
        const identity = await authModule.createAuthIdentities({
          provider_identities: [{ provider: "emailpass", entity_id: "admin@example.com" }],
          app_metadata: { user_id: user.id },
        })
        const token = generateJwtToken(
          {
            actor_id: user.id,
            actor_type: "user",
            auth_identity_id: identity.id,
            app_metadata: { user_id: user.id },
          },
          { secret: projectConfig.http.jwtSecret as string, expiresIn: "1d" }
        )
        headers = { authorization: `Bearer ${token}` }
      })

      const get = async () => (await api.get("/admin/weekly-check", { headers })).data

      it("is only for a logged-in admin", async () => {
        const { response } = await api.get("/admin/weekly-check").catch((error: unknown) => error)

        expect(response.status).toBe(401)
      })

      it("gives null before the first check", async () => {
        expect(await get()).toEqual({ weekly_check: null })
      })

      it("gives the saved row, and nothing else", async () => {
        await save()

        expect(await get()).toEqual({
          weekly_check: { ...row, id: expect.any(String), created_at: expect.any(String) },
        })
      })

      it("gives the newest check, not the latest week", async () => {
        await save({ week_start: "2026-12-21" })
        await save({ week_start: "2026-12-20" })

        expect((await get()).weekly_check.week_start).toBe("2026-12-20")
      })
    })
  },
})
