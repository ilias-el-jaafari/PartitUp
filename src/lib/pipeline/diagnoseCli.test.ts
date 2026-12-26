import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { diagnoseScore } from '../audio/diagnoseScore'
import { REGRESSION_SCORES } from '../../../tests/fixtures/regression/scores'

const file = process.env.DIAGNOSE_FILE
const invoked = process.env.npm_lifecycle_event === 'diagnose'

describe('diagnose', () => {
  it.skipIf(!file)(`reports invariants for ${file ?? 'score'}`, async () => {
    const report = await diagnoseScore(readFileSync(file!, 'utf8'))
    console.log(report.text)
    expect(report.findings.length).toBeGreaterThan(0)
    expect(report.ok, report.text).toBe(true)
  })

  it.skipIf(!invoked || Boolean(file))('reports invariants for the synthetic regression scores', async () => {
    for (const score of REGRESSION_SCORES) {
      const report = await diagnoseScore(score.xml)
      console.log(`\n${score.id}\n${report.text}`)
      expect(report.ok, `${score.id}\n${report.text}`).toBe(true)
    }
  })
})
