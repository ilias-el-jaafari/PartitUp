import { evaluatePipeline, findingsOk, formatFindings, type InvariantFinding } from './pipelineInvariants'
import { runChoirPipeline } from '../pipeline/runChoirPipeline'

export interface DiagnoseReport {
  ok: boolean
  findings: InvariantFinding[]
  text: string
}

export async function diagnoseScore(xml: string): Promise<DiagnoseReport> {
  const snapshot = await runChoirPipeline(xml)
  const findings = evaluatePipeline(snapshot)
  return {
    ok: findingsOk(findings),
    findings,
    text: formatFindings(findings),
  }
}
