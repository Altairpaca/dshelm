import { describe, expect, it } from 'vitest'
import { classifyDshHostVersion, DSHELM_DSH_ENGINE_RANGE } from '../src/compat.ts'

describe('DSH host qualification detection', () => {
  it('classifies real-host verified versions as verified and supported', () => {
    expect(classifyDshHostVersion('0.4.0-alpha.1')).toMatchObject({ qualification: 'verified', supported: true })
    expect(classifyDshHostVersion('0.3.0-rc.5')).toMatchObject({ qualification: 'verified', supported: true })
    expect(classifyDshHostVersion('v0.4.0-alpha.1')).toMatchObject({ version: '0.4.0-alpha.1', qualification: 'verified' })
  })
  it('never claims runtime verification for the unreleased 0.4.0 stable target', () => {
    expect(classifyDshHostVersion('0.4.0')).toMatchObject({ qualification: 'static-only', supported: true })
  })
  it('reports unknown/unqualified states instead of silently accepting them', () => {
    expect(classifyDshHostVersion(undefined)).toMatchObject({ qualification: 'unknown', supported: false })
    expect(classifyDshHostVersion('0.3.0-rc.4')).toMatchObject({ qualification: 'unsupported', supported: false })
    expect(classifyDshHostVersion('0.5.0-alpha.1')).toMatchObject({ qualification: 'unsupported', supported: false })
    expect(classifyDshHostVersion('not-a-version')).toMatchObject({ qualification: 'unsupported', supported: false })
  })
  it('marks in-range future hosts as unverified candidates', () => {
    expect(classifyDshHostVersion('0.4.0-alpha.2')).toMatchObject({ qualification: 'candidate', supported: true })
    expect(classifyDshHostVersion('0.3.0-rc.6')).toMatchObject({ qualification: 'candidate', supported: true })
    expect(DSHELM_DSH_ENGINE_RANGE).toBe('^0.3.0-rc.5 || ^0.4.0-alpha.1')
  })
})
