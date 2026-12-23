/**
 * DSH host compatibility qualification lanes.
 *
 * "verified" means the real host lane was executed against this adapter
 * revision (keyless composition + real-profile boot/Web UI); "static-only"
 * means only upstream interfaces were statically compared and no runtime
 * claim is made; "candidate" is in the declared engine range but untested;
 * "unsupported"/"unknown" fail qualification loudly in diagnostics.
 */
export type DshHostQualification = 'verified' | 'static-only' | 'candidate' | 'unsupported' | 'unknown'

export interface DshHostCompatReport {
  version: string | null
  qualification: DshHostQualification
  supported: boolean
  engineRange: string
  detail: string
}

/** npm engine range declared by @dshelm/dsh for the DSH host. */
export const DSHELM_DSH_ENGINE_RANGE = '^0.3.0-rc.5 || ^0.4.0-alpha.1'

/** Host versions with real-host evidence on this adapter revision. */
export const DSHELM_VERIFIED_DSH_VERSIONS: Readonly<Record<string, string>> = {
  '0.4.0-alpha.1': 'real-host lane verified (keyless composition, real profile boot + Web UI)',
  '0.3.0-rc.5': 'compat lane verified (keyless composition, real profile boot + Web UI)',
}

/** Host versions whose upstream interfaces were only statically compared. */
export const DSHELM_STATIC_ONLY_DSH_VERSIONS: Readonly<Record<string, string>> = {
  '0.4.0': 'unreleased stable target: static interface check only; runtime qualification pending publication',
}

function inEngineRange(version: string): boolean {
  const m = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(version)
  if (!m) return false
  const major = Number(m[1])
  const minor = Number(m[2])
  const patch = Number(m[3])
  const pre = m[4]
  if (major !== 0) return false
  if (minor === 3) {
    if (patch > 0) return true
    if (patch === 0) {
      if (!pre) return true
      const rc = /^rc\.(\d+)$/.exec(pre)
      return rc !== null && Number(rc[1]) >= 5
    }
    return false
  }
  if (minor === 4) {
    if (patch > 0) return true
    if (patch === 0) {
      if (!pre) return true
      const alpha = /^alpha\.(\d+)$/.exec(pre)
      if (alpha) return Number(alpha[1]) >= 1
      return /^(beta|rc)(\.\d+)?$/.test(pre)
    }
    return false
  }
  return false
}

/** Classify an installed DSH host version against DSHelm's qualification ledger. */
export function classifyDshHostVersion(version: string | null | undefined): DshHostCompatReport {
  const normalized = version?.trim().replace(/^v/, '') || null
  if (!normalized) {
    return {
      version: null,
      qualification: 'unknown',
      supported: false,
      engineRange: DSHELM_DSH_ENGINE_RANGE,
      detail: 'DSH host version not detected',
    }
  }
  const verified = DSHELM_VERIFIED_DSH_VERSIONS[normalized]
  if (verified) {
    return { version: normalized, qualification: 'verified', supported: true, engineRange: DSHELM_DSH_ENGINE_RANGE, detail: verified }
  }
  const staticOnly = DSHELM_STATIC_ONLY_DSH_VERSIONS[normalized]
  if (staticOnly) {
    return { version: normalized, qualification: 'static-only', supported: true, engineRange: DSHELM_DSH_ENGINE_RANGE, detail: staticOnly }
  }
  if (inEngineRange(normalized)) {
    return {
      version: normalized,
      qualification: 'candidate',
      supported: true,
      engineRange: DSHELM_DSH_ENGINE_RANGE,
      detail: 'within the declared engine range but not yet qualified by real-host evidence',
    }
  }
  return {
    version: normalized,
    qualification: 'unsupported',
    supported: false,
    engineRange: DSHELM_DSH_ENGINE_RANGE,
    detail: 'outside the declared DSH host engine range',
  }
}
